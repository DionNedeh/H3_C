'use strict';
// Phase 4 of PLAN-FAR-SIDE.md (section 7): the Hollow Village. Seven houses stand round a
// green and a cobbled lane, with a chapel and its bell tower at the south end of the green
// and a well in the middle of it. Every window is lit and nobody is home. Two houses stand
// open: the long cottage on the north side of the entry lane, two full storeys with a
// kitchen below and two bedrooms above, and the timber-framed hall house west of the green,
// with its open hearth still burning and an attic under the roof. A walled churchyard lies
// round the chapel, and every house keeps a yard behind it: woodpiles, washing frozen on the
// line, gardens gone to frost, carts, a bread oven. Everything here draws
// from seeds of its own names, never at load, so other phases do not move a single stone.

// ---- The plan, in world metres. The village path from the ruin (farPaths.village) ends at
// [60, -73]; the entry lane carries on from there to the green.
const villageLanes={
  ring:[[73.5,-80.2],[72.2,-85],[72.6,-90],[75,-93.8],[80,-95],[85.5,-93],[88.5,-88],[88,-82.5],[85,-78.2],[79,-77.2],[73.5,-80.2]],
  entry:[[60,-73],[64.5,-75.8],[69.5,-78.8],[73.5,-80.2]],
  chapel:[[77,-94.5],[75.6,-98.5],[75.2,-102.5]],
  east:[[88.5,-85],[94,-80.5],[101.5,-79.6]]
};
const villageLaneWidth=3.4;
const villageGreen=[80,-86];
// The chapel: a nave of 14 x 7.2 m running east and west, its tower at the west end.
const villageChapel={x:89.4,z:-102.5};
// The houses. x, z is the middle of each house's footprint and turn faces its front (local
// +z) round toward the lane; w runs along the front, d front to back.
const villageHouses=[
  {name:'cottage',x:64.5,z:-68.6,turn:PI,w:8.2,d:6.2,open:true},
  {name:'weaver',x:60.2,z:-81.8,turn:-.3,w:7,d:5.6},
  {name:'baker',x:80.6,z:-70.4,turn:PI+.06,w:7.6,d:5.8},
  {name:'hall',x:65.2,z:-92.4,turn:-PI/2,w:9.6,d:6.4,open:true},
  {name:'carter',x:97.2,z:-72.6,turn:PI-.1,w:6.4,d:5.2},
  {name:'mill',x:98.6,z:-88.2,turn:.12,w:7.4,d:5.8},
  {name:'widow',x:69.5,z:-105,turn:-PI/2+.1,w:6.6,d:5.4}
];
// What later phases may want: where the bell hangs, the lanes, each house's door. Filled in
// when the far side is built.
const farVillage={bell:null,lanes:villageLanes,green:villageGreen,doors:[],houses:villageHouses};

// ---- Frames. A house is built in its own metres: y up from its plot's level ground, the
// front toward +z, the ridge along x. A frame turns those into world metres the same way
// farPlace turns a kit.
function villageFrame(x,z,y,turn){
  const c=cos(turn),s=sin(turn);
  const f={x,z,y,turn,c,s,
    p:(lx,ly,lz)=>[x+c*lx-s*lz,y+ly,z+s*lx+c*lz],
    d:(v)=>[c*v[0]-s*v[2],v[1],s*v[0]+c*v[2]],
    local:(wx,wz)=>{const dx=wx-x,dz=wz-z;return [c*dx+s*dz,-s*dx+c*dz]},
    square:abs(s)<1e-9||abs(c)<1e-9
  };
  // Walls, boxes, floors, rooms and lamps given in the frame's metres.
  f.wall=(ax,az,bx,bz,t,y0,y1)=>{const a=f.p(ax,0,az),b=f.p(bx,0,bz);farWall(a[0],a[2],b[0],b[2],t,y+y0,y+y1)};
  f.box=(x0,x1,z0,z1,y0,y1)=>{
    if(f.square){
      const a=f.p(x0,0,z0),b=f.p(x1,0,z1);
      farBox(min(a[0],b[0]),max(a[0],b[0]),min(a[2],b[2]),max(a[2],b[2]),y+y0,y+y1);
    }else if(x1-x0>=z1-z0){const m=(z0+z1)/2,r=(z1-z0)/2;f.wall(x0+r,m,x1-r,m,z1-z0,y0,y1)}
    else{const m=(x0+x1)/2,r=(x1-x0)/2;f.wall(m,z0+r,m,z1-r,x1-x0,y0,y1)}
  };
  f.floor=(x0,x1,z0,z1,fn)=>{
    const corners=[f.p(x0,0,z0),f.p(x1,0,z0),f.p(x0,0,z1),f.p(x1,0,z1)];
    const bounds=[min(...corners.map(q=>q[0])),max(...corners.map(q=>q[0])),min(...corners.map(q=>q[2])),max(...corners.map(q=>q[2]))];
    farFloor((wx,wz)=>{
      const [lx,lz]=f.local(wx,wz);
      if(lx<x0||lx>x1||lz<z0||lz>z1)return null;
      const h=fn(lx,lz);
      return h===null?null:y+h;
    },bounds);
  };
  f.room=(x0,x1,y0,y1,z0,z1,slope)=>{
    const a=f.p(x0,y0,z0),b=f.p(x1,y1,z1);
    const plane=slope&&f.d([slope[0],0,slope[1]]);
    farRoom([min(a[0],b[0]),a[1],min(a[2],b[2])],[max(a[0],b[0]),b[1],max(a[2],b[2])],plane&&[plane[0],plane[2]]);
  };
  f.light=(lx,ly,lz,color,r)=>farLight(f.p(lx,ly,lz),color,r);
  return f;
}
// A stream that carries geometry built in a frame's metres into world metres.
class VillageMoved {
  constructor(to,f){this.to=to;this.f=f}
  vertex(p,n,u,v,c,m){this.to.vertex(this.f.p(p[0],p[1],p[2]),this.f.d(n),u,v,c,m)}
}
function villageIn(f,build){const saved=batch;batch=new VillageMoved(saved,f);build();batch=saved}

// ---- Shapes the shared helpers do not have. A wall frame W is {o, u, n}: a point on the
// wall's middle plane, the level direction along it and the level direction out of it.
// Positions in it are [along, up, out].
const villageAt=(W,a,y,k)=>[W.o[0]+W.u[0]*a+W.n[0]*k,W.o[1]+y,W.o[2]+W.u[2]*a+W.n[2]*k];
// A flat plate: poly lists [along, up] points, filled as a fan from the first, between k0
// (its outer face) and k1 along n.
function villagePlate(W,poly,k0,k1,col,m,uvScale=1,edges=poly.length){
  let area=0;
  for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];area+=a[0]*b[1]-b[0]*a[1]}
  const sign=area>=0?1:-1,out=k0>=k1?W.n:mul(W.n,-1),back=mul(out,-1);
  // Frames may face either way and the outline may run clockwise.
  // Wind both skins to their actual normals, as face() does for edges.
  for(const [k,n] of [[k0,out],[k1,back]]){
    const forward=sign*dot(cross(W.u,Y),n)>0;
    for(let i=1;i<poly.length-1;i++){
      const a=forward?i:i+1,b=forward?i+1:i;
      for(const q of [poly[0],poly[a],poly[b]])V(villageAt(W,q[0],q[1],k),n,q[0]*uvScale,q[1]*uvScale,col,m);
    }
  }
  for(let i=0;i<edges;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],l=hypot(dx,dy);
    if(l<1e-5)continue;
    const nx=sign*dy/l,ny=-sign*dx/l,n=[W.u[0]*nx,ny,W.u[2]*nx];
    face(villageAt(W,a[0],a[1],k0),villageAt(W,b[0],b[1],k0),villageAt(W,b[0],b[1],k1),villageAt(W,a[0],a[1],k1),n,col,m,l*uvScale,abs(k1-k0)*uvScale,a[0]+a[1],0);
  }
}
// A block in a wall frame: centre [along, up, out], sizes along, up and out.
// A block's grain runs along its first side, so timber is given its longest side first.
function villageBlock(W,a,y,k,la,ly,lk,col,m=WOOD){
  const u=[W.u[0]*la,0,W.u[2]*la],v=[0,ly,0],n=[W.n[0]*lk,0,W.n[2]*lk],p=villageAt(W,a,y,k);
  if(m===WOOD&&ly>la&&ly>lk)block(p,v,u,n,col,m);
  else if(m===WOOD&&lk>la)block(p,n,v,u,col,m);
  else block(p,u,v,n,col,m);
}
// A timber or bar laid on a wall face from [a0, y0] to [a1, y1], width across it in the
// wall's plane and depth out of it, its back at k.
function villageMember(W,a0,y0,a1,y1,width,depth,k,col,m=WOOD){
  const d=[W.u[0]*(a1-a0),y1-y0,W.u[2]*(a1-a0)],l=hypot(...d);
  if(l<1e-4)return;
  const side=norm(cross(W.n,d));
  block(villageAt(W,(a0+a1)/2,(y0+y1)/2,k+depth/2),d,mul(side,width),mul(W.n,depth),col,m);
}
// A flat rectangle standing k out of a wall's middle: all that is worth keeping, from a street
// away, of a thing fixed to its face.
function villageFlat(W,a0,a1,y0,y1,k,col,m=WOOD){
  face(villageAt(W,a0,y0,k),villageAt(W,a1,y0,k),villageAt(W,a1,y1,k),villageAt(W,a0,y1,k),W.n,col,m,abs(a1-a0),y1-y0,a0,y0);
}
// A quad given by four corners, one-sided, with its normal worked out.
function villageQuad(a,b,c,d,col,m,u=1,v=1,s=0,t=0){
  const n=norm(cross(sub(b,a),sub(d,a)));
  face(a,b,c,d,n,col,m,u,v,s,t);
}
// A board of thickness t lying on the quad a b c d, its top on the quad.
function villageSlab(a,b,c,d,t,col,m,u=1,v=1){
  const n=norm(cross(sub(b,a),sub(d,a))),o=mul(n,-t);
  face(a,b,c,d,n,col,m,u,v);
  face(add(d,o),add(c,o),add(b,o),add(a,o),mul(n,-1),col,m,u,v);
  for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]]){
    const e=norm(cross(sub(q,p),n));
    face(p,add(p,o),add(q,o),q,e,col,m,hypot(...sub(q,p)),t);
  }
}
// A turned or coopered shape on its side, along local x: profile [[radius, x], ...].
function villageLatheX(o,profile,k,col,m){
  for(let j=1;j<profile.length;j++){
    const [r0,x0]=profile[j-1],[r1,x1]=profile[j];
    for(let i=0;i<k;i++){
      const a0=i/k*TAU,a1=(i+1)/k*TAU,ring=(r,x,a)=>[o[0]+x,o[1]+r*cos(a),o[2]+r*sin(a)];
      const am=(a0+a1)/2,n=norm([r0-r1,(x1-x0)*cos(am),(x1-x0)*sin(am)]);
      // A pole closes a cap with one triangle per sector. Project the
      // grain onto the end face so it doesn't pinch along the axle.
      const vertex=(r,x,a)=>V(ring(r,x,a),n,x0===x1?r*cos(a):x,x0===x1?r*sin(a):a*max(r0,r1),col,m);
      if(r0){vertex(r0,x0,a0);vertex(r0,x0,a1);vertex(r1,x1,a1)}
      if(r1){vertex(r0,x0,a0);vertex(r1,x1,a1);vertex(r1,x1,a0)}
    }
  }
}
// A flat disc facing n.
// A lathe for stone: its surface coordinates are metres round and along the profile, so the
// grain is not drawn out into rings.
function villageTurned(o,profile,k,col,m){
  const R=max(...profile.map(p=>p[0])),run=[0];
  for(let j=1;j<profile.length;j++)run.push(run[j-1]+hypot(profile[j][0]-profile[j-1][0],profile[j][1]-profile[j-1][1]));
  const saved=batch;
  batch={vertex(p,n,u,v,...rest){const t=v-1,i=min(floor(t),profile.length-2);saved.vertex(p,n,u*TAU*R,mix(run[max(0,i)],run[max(0,i)+1],t-max(0,i)),...rest)}};
  try{lathe(o,profile,k,col,m)}finally{batch=saved}
}
function villageDisc(o,r,k,col,m,n=Y){
  const u=abs(n[1])>.9?X:norm(cross(Y,n)),v=cross(n,u);
  const q=a=>[o[0]+r*(u[0]*cos(a)+v[0]*sin(a)),o[1]+r*(u[1]*cos(a)+v[1]*sin(a)),o[2]+r*(u[2]*cos(a)+v[2]*sin(a))];
  for(let i=0;i<k;i++){
    const a0=i/k*TAU,a1=(i+1)/k*TAU;
    V(o,n,0,0,col,m);V(q(a0),n,r*cos(a0),r*sin(a0),col,m);V(q(a1),n,r*cos(a1),r*sin(a1),col,m);
  }
}

// ---- Snow. It lies as one soft sheet over a grid of points. Where its depth falls to nothing
// the sheet dips under whatever it lies on, so its edges thin out and wander with the noise
// and none is cut straight.
// What shows through where it thins out: a wet, dark tile or stone.
const villageUnder=[.07,.076,.088];
// The sheet through P[i][j], D[i][j] deep there. round joins the last column to the first.
// Cells where no corner shows are left out, and so is any that gone(i, j) names. Around mid,
// if given, the sheet faces outward instead of up. paint(i, j) may give another colour and
// finish, or for SNOW the colour under it and its depth from 0 to 1.
// ground is 1 where the sheet lies on open ground.
function villageSheet(P,D,{round=false,gone=null,mid=null,paint=null,ground=0}={}){
  const I=P.length,J=P[0].length,N=[];
  let up=0;
  for(let i=0;i<I;i++){
    const next=P[round?(i+1)%I:min(I-1,i+1)],last=P[round?(i+I-1)%I:max(0,i-1)];
    N.push(P[i].map((_,j)=>{
      let n=norm(cross(sub(P[i][min(J-1,j+1)],P[i][max(0,j-1)]),sub(next[j],last[j])));
      if(!(dot(n,n)>.5))n=Y; // Where the rows of a lip run together.
      up+=mid?dot(n,sub(P[i][j],mid)):n[1];return n;
    }));
  }
  const s=up<0?-1:1;
  const put=(i,j)=>{
    const p=P[i][j],n=s>0?N[i][j]:mul(N[i][j],-1),painted=paint&&paint(i,j);
    if(painted&&painted[1]!==SNOW)V(p,n,p[0]*.1+p[1]*.07,p[2]*.3+p[1]*.21,...painted);
    else V(p,n,painted?painted[2]:smooth(-.012,ground?.08:.05,D[i][j]),ground,painted?painted[0]:villageUnder,SNOW);
  };
  const tri=(i,j,bi,bj,ci,cj)=>{
    if(max(D[i][j],D[bi][bj],D[ci][cj])<=0)return;
    const a=P[i][j];
    if(hypot(...cross(sub(P[bi][bj],a),sub(P[ci][cj],a)))<1e-6)return;
    put(i,j);
    if(s>0){put(ci,cj);put(bi,bj)}
    else{put(bi,bj);put(ci,cj)}
  };
  for(let i=0;i<(round?I:I-1);i++)for(let j=0;j<J-1;j++){
    if(gone&&gone(i,j))continue;
    const k=(i+1)%I;
    tri(i,j,k,j,k,j+1);tri(i,j,k,j+1,i,j+1);
  }
}
// Sample positions along a length l: close together at the ends, where the snow rounds off.
function villageSteps(l,step,end=.05){
  const e=min(end,l*.3),n=max(1,Math.round((l-2*e)/step)),out=[0];
  for(let i=0;i<=n;i++)out.push(mix(e,l-e,i/n));
  return [...out,l];
}
// Snow on a plain slope or ledge: a b is its lower edge, d c its upper, h how deep it lies.
// lip is how far it hangs over the lower edge; seat keeps it full against a wall above.
function villageSnowOn(a,b,c,d,h=.08,{step=.34,lip=.045,seat=false,bare=.2}={}){
  const la=hypot(...sub(b,a)),lb=(hypot(...sub(d,a))+hypot(...sub(c,b)))/2;
  let n=norm(cross(sub(b,a),sub(d,a)));if(n[1]<0)n=mul(n,-1);
  const down=norm(sub(a,d)),k=a[0]*3.7+a[1]*5.3+a[2]*2.9,edge=e=>sqrt(max(0,1-(1-min(1,e/.07))**2));
  const us=villageSteps(la,step),vs=villageSteps(lb,step),P=[],D=[];
  for(const u of us){
    const A=lerp(a,b,u/la),B=lerp(d,c,u/la),p=[],q=[];
    const deep=v=>(h*(1.45*farFbm(u*.8+k,v*.8-k,3)+.42)-h*bare*3.4*smooth(.52,.72,farNoise(u*1.3+k,v*1.6+9)))*edge(min(u,la-u));
    const put=(v,l,t)=>{p.push(add(add(lerp(A,B,max(0,v)/lb),mul(down,max(0,-v))),mul(n,t)));q.push(l)};
    const e=deep(0),hang=lip*smooth(.0,h*.7,e);
    if(lip){put(-hang*.4,-.01,-.012);put(-hang,e*.4,e*.3-.012*(hang>0));put(-hang*.55,e*.8,e*.78)}
    else put(0,-.01,-.012);
    for(const v of vs.slice(1,seat?undefined:-1)){const t=max(-.03,deep(v)*(lip?1:edge(v))*(seat?1:edge(lb-v)));put(v,t,t)}
    if(!seat)put(lb,-.01,-.012);
    P.push(p);D.push(q);
  }
  villageSheet(P,D);
}
// A low drift on open ground, rx by rz about (x, z), lopsided like anything the wind piles up.
// ground(x, z) is the height it lies on, and its rim runs a little below that. open is 0 if
// that is the top of something and not the earth.
function villageMound(x,z,rx,rz,h,turn,ground,n=11,open=1){
  const k=x*1.7+z*2.3,c=cos(turn),s=sin(turn),P=[],D=[],rings=[[1,0],[.74,.3],[.43,.8],[.15,1]];
  for(let i=0;i<n;i++){
    const a=i/n*TAU,w=.66+.68*farNoise(cos(a)*1.4+k,sin(a)*1.4-k),p=[],d=[];
    for(const [q,f] of rings){
      const u=rx*(cos(a)*w*q+.16*(1-q)),v=rz*sin(a)*w*q,X=x+c*u-s*v,Z=z+s*u+c*v;
      const t=f?h*f*(.8+.4*farNoise(u*3+k,v*3)):-.022;
      p.push([X,ground(X,Z)+t,Z]);d.push(t);
    }
    P.push(p);D.push(d);
  }
  villageSheet(P,D,{round:true,ground:open});
  const o=mul(P.reduce((m,p)=>add(m,p[3]),[0,0,0]),1/n);o[1]+=h*.03;
  for(let i=0;i<n;i++)for(const p of [o,P[(i+1)%n][3],P[i][3]])V(p,Y,smooth(-.012,open?.08:.05,h),open,villageUnder,SNOW);
}
// Snow left on a round ledge between radii r0 and r1 at height y. Where there is less of it
// it draws back against the wall behind, so each bank tapers to a point round the ring.
function villageRingSnow(r0,r1,y,h,{k=26,bare=.3,id=0,lip=.015}={}){
  const P=[],D=[],w=r1-r0;
  for(let i=0;i<k;i++){
    const a=i/k*TAU,c=cos(a),s=sin(a),f=min(1,(farFbm(c*1.3+id,s*1.3-id,2)*1.33-bare)*3.2+.12*(farNoise(c*5+id,s*5)-.5));
    const full=smooth(0,.5,f),reach=mix(.03,w+lip*(f>.5),full),t=h*max(0,f)**.6,p=[],d=[];
    for(const [q,v] of [[0,f<0?-.03:t*.7],[.18,f<0?-.03:t],[.55,f<0?-.03:t*.95],[.88,f<0?-.03:t*.62],[1,-.008+t*.12*full],[.97,-.02]]){
      const r=r0+reach*q;
      p.push([r*c,y+v,r*s]);d.push(v);
    }
    P.push(p);D.push(d);
  }
  villageSheet(P,D,{round:true});
}
// Snow along the top of something narrow. line runs along its middle, out points across it, w
// is half its width. It sits fat where the top is level and thins away down the steep parts.
function villageCapSnow(line,out,w,h,{lip=.015,bare=0}={}){
  const P=[],D=[],n=line.length;
  line.forEach((p,i)=>{
    const d=norm(sub(line[min(n-1,i+1)],line[max(0,i-1)])),up=abs(cross(d,out)[1]),k=p[0]*1.9+p[2]*1.9+p[1]*.7;
    const t=i===0||i===n-1?-.02:max(-.03,h*(smooth(.42,.95,up)*(1.6*farFbm(k,p[1]*3,2)+.4)-bare-.12)),r=[],e=[];
    for(const [q,v] of [[-w-lip*.5,-.015],[-w-lip,t*.42],[-w*.5,t*.94],[0,t],[w*.5,t*.94],[w+lip,t*.42],[w+lip*.5,-.015]]){
      const y=t<0?-.03:v;
      r.push(add(add(p,mul(out,q)),[0,y,0]));e.push(y);
    }
    P.push(r);D.push(e);
  });
  villageSheet(P,D);
}
// A cushion of snow on something small and flat. draws spends that many random numbers, which sets what is laid after it.
function villageTuft(p,r,draws=0){
  villageMound(p[0],p[2],r[0],r[2],r[1]*1.2,0,()=>p[1]-.012,9,0);skip(draws);
}
// Icicles along the edge a b, bunched as the drips fell, the longest near len.
function villageIcicles(a,b,n,len){
  const l=hypot(...sub(b,a)),k=a[0]*2.3+a[2]*3.1;
  for(let i=0;i<n;i++){
    const t=(i+rnd(.1,.9))/n,bunch=smooth(.3,.72,farNoise(t*l*.9+k,a[1]));
    const h=len*bunch*(.25+.75*rnd()**2),p=lerp(a,b,t);
    if(h>.035)tube(p,[p[0]+rnd(-.008,.008),p[1]-h,p[2]+rnd(-.008,.008)],.008+h*.045,0,tint(0x9fb0bd,.85),ICE,4);
  }
}

// ---- What walls are made of, and what age does to them.
// A wall of coursed stones or bricks over its own dark mortar: every one a plain face with a
// tone of its own, laid breaking joint and cut to fit round the openings. holes are
// {a, w, y0, y1}, with f, the sharpness of its arch, for a pointed one; top(a) is the wall's
// height there. brick is [course, least length, more].
const villageStoneSize=[.3,.34,.42];
function villageCourses(W,a0,a1,y0,y1,holes,col,{brick=villageStoneSize,up=.012,gap=.007,tone=.5,mat=ROCK,top=null}={}){
  const [course,least,more]=brick,id=W.n[0]*3+W.n[2]*7+a0*1.7+y0,k=W.face0+up;
  const cut=holes.map(p=>({a:p.a,h:p.w/2,y0:p.y0,y1:p.y1,A:p.f&&villageArch(p.a,p.w,p.y1,p.f)}));
  for(let j=0,y=y0;y<y1-.05;j++){
    const e=min(y1,y+course*(more?.86+.28*farHash(j*7+3,floor(id*9)):1));
    // What the openings leave of this course.
    let spans=[[a0,a1]];
    for(const c of cut){
      if(c.y1<=y+.02||c.y0>=e-.02)continue;
      const h=!c.A||y<c.A.ys?c.h:c.h-c.A.r+sqrt(max(0,c.A.r**2-(y-c.A.ys)**2));
      spans=spans.flatMap(([p,q])=>[[p,min(q,c.a-h)],[max(p,c.a+h),q]]).filter(([p,q])=>q-p>.05);
    }
    for(const [p,q] of spans)for(let a=p-(more?least*farHash(j*3+7,floor(id*5)):j%2*least/2),i=0;a<q-.03;i++){
      const l=least+more*farHash(i*5+j,floor(id*3)+j*11),b=q-a-l<.09?q:min(q,a+l),s=max(p,a);a=max(b,a+.05);
      if(b-s<.04)continue;
      const g=y+gap+(more?.008*(farHash(i,j+5)-.5):0),t=e-gap,Y0=top?min(t,top(s)):t,Y1=top?min(t,top(b)):t;
      if(min(Y0,Y1)<g+.03)continue;
      const f=farHash(i*7+3+floor(id*13),j*5+1),c=mul(col,1-tone*.5+tone*f),u=8*f,q0=[[s+gap,g],[b-gap,g],[b-gap,Y1],[s+gap,Y0]];
      face(...q0.map(([u,v])=>villageAt(W,u,v,k)),W.n,c,mat,b-s,e-y,u+s,y+3*f);
    }
    y=e;
  }
}
// Builds something with its outer face, the one along W's normal, in a darker colour: the
// mortar the stones are bedded in.
function villageBedded(W,dark,build){
  const to=batch;
  batch={vertex(p,n,u,v,c,m){to.vertex(p,n,u,v,dot(n,W.n)>.9?mul(c,dark):c,m)}};
  try{build()}finally{batch=to}
}
// Dressed stones up the outside corner [x, z] of a building from y0 to y1, long and short by
// turns. sx, sz are the signs of its corner; p is how far they stand out. flat leaves out
// their thin sides.
function villageCornerStones(x,z,sx,sz,y0,y1,col,{long=.42,short=.24,course=.3,p=.022,flat=false}={}){
  const n=max(1,Math.round((y1-y0)/course)),h=(y1-y0)/n,id=floor(x*7+z*11);
  for(let i=0;i<n;i++){
    const a=i%2?long:short,b=i%2?short:long,y=y0+i*h+.006,t=y+h-.012,c=mul(col,.78+.4*farHash(i*3+1,id)),v=8*farHash(i,id+3);
    const X=x+sx*p,Z=z+sz*p,q=(u,w,Y)=>[u,Y,w];
    face(q(X,Z,y),q(x-sx*a,Z,y),q(x-sx*a,Z,t),q(X,Z,t),[0,0,sz],c,ROCK,a,h,v,y);
    face(q(X,Z,y),q(X,z-sz*b,y),q(X,z-sz*b,t),q(X,Z,t),[sx,0,0],c,ROCK,b,h,v+1,y);
    if(flat)continue;
    face(q(x-sx*a,Z,y),q(x-sx*a,z-sz*.01,y),q(x-sx*a,z-sz*.01,t),q(x-sx*a,Z,t),[-sx,0,0],c,ROCK,p,h,v,y);
    face(q(X,z-sz*b,y),q(x-sx*.01,z-sz*b,y),q(x-sx*.01,z-sz*b,t),q(X,z-sz*b,t),[0,0,-sz],c,ROCK,p,h,v,y);
  }
}
// Where limewash has come away: it lifts to a broken lip round the gap, with a ledge of the
// brown undercoat left inside it here and there, and shows the rubble or, on a timbered house,
// the split laths behind. rx by ry about (a, y) on the wall.
function villageBareWall(W,a,y,rx,ry,col,laths=false,lod=0){
  const k0=W.face0,id=a*7.3+y*3.1+W.n[0],N=laths?30:46,foot=laths?0:.752;
  // The outline is a lopsided blob, chewed at the edge the way plaster crumbles. It stops at
  // foot, the top of the tarred band.
  const rim=t=>{
    const c=cos(t),q=sin(t);
    const r=.58+.62*farNoise(c*.9+id,q*.9-id)+.3*(farNoise(c*2.6-id,q*2.6+3)-.5)+.13*(farNoise(c*8+id,q*8)-.5)+.09*(farNoise(c*21,q*21-id)-.5);
    return q<-.05?min(r,(y-foot)/ry/-q):r;
  };
  const back=cross(W.u,Y)[0]*W.n[0]+cross(W.u,Y)[2]*W.n[2]<0;
  if(lod){
    const pts=[];
    for(let i=0;i<12;i++){const t=(back?-i:i)/12*TAU,r=rim((t+TAU)%TAU);pts.push([a+rx*r*cos(t),y+ry*r*sin(t)])}
    villageFan(W,pts,k0+.03,W.n,laths?tint(0x4b3f32):tint(0x565046),laths?WOOD:ROCK);
    return;
  }
  // How wide the ledge of undercoat is at t.
  const coat=t=>.012+.1*max(0,farNoise(cos(t)*2.3+id*2,sin(t)*2.3)-.36)+.02*farNoise(cos(t)*13,sin(t)*13+id);
  const at=(t,d,q)=>{const r=rim(t);return [a+(rx*r+d)*cos(t),y+(ry*r+d)*sin(t),q]};
  const line=[],raw=mul(col,1.25),brown=lerp(mul(col,.62),tint(0x6b5238),.55);
  for(let i=0;i<N;i++){
    const t0=i/N*TAU,t1=(i+1)/N*TAU,ring=t=>[at(t,.09+.06*farNoise(cos(t)*3,sin(t)*3-id),.0006),at(t,.004,.017),at(t,-.007,.0085),at(t,-.007-coat(t),.0075),at(t,-.012-coat(t),.002)];
    const A=ring(t0),B=ring(t1),p=q=>villageAt(W,q[0],q[1],k0+q[2]),r=t=>add(mul(W.u,cos(t)),mul(Y,sin(t))),r0=r(t0),r1=r(t1);
    line.push([A[4][0],A[4][1]]);
    // The bulge, the broken edge of the lime, the undercoat and its own edge.
    [[.12,col],[-1.4,raw],[0,brown],[-1.4,mul(brown,.8)]].forEach(([lean,c],j)=>{
      const n0=norm(add(W.n,mul(r0,lean))),n1=norm(add(W.n,mul(r1,lean))),q=[[p(A[j]),n0],[p(B[j]),n1],[p(B[j+1]),n1],[p(A[j+1]),n0]];
      const flip=dot(cross(sub(q[1][0],q[0][0]),sub(q[2][0],q[0][0])),n0)<0;
      for(const t of flip?[0,2,1,0,3,2]:[0,1,2,0,2,3])V(q[t][0],j||t>1?q[t][1]:W.n,a+q[t][0][0]+q[t][0][2],q[t][0][1],c,PLASTER);
    });
  }
  const mid=[a,y],dark=laths?tint(0x3a3129):tint(0x4d463c);
  for(let i=0;i<N;i++){
    const t=[mid,line[i],line[(i+1)%N]];if(back)t.reverse();
    for(const q of t)V(villageAt(W,q[0],q[1],k0+.003),W.n,q[0],q[1],mul(dark,.6),laths?WOOD:ROCK);
  }
  // Keep a corner of the stonework inside the lip.
  const hold=([u,v])=>{
    const dx=(u-a)/rx,dy=(v-y)/ry,r=hypot(dx,dy),t=atan2(dy,dx),m=rim(t<0?t+TAU:t)-(.004+coat(t))/((rx+ry)/2);
    return r>m?[a+dx/r*m*rx,y+dy/r*m*ry]:[u,v];
  };
  if(laths){
    for(let v=y-ry*1.2;v<y+ry*1.2;v+=.052){
      const xs=[];for(let u=a-rx*1.3;u<=a+rx*1.3;u+=.04)if(hypot((u-a)/rx,(v-y)/ry)<rim((atan2((v-y)/ry,(u-a)/rx)+TAU)%TAU)*.94)xs.push(u);
      if(xs.length<3||farHash(floor(v*50),7)<.1)continue;
      const l=xs[0],r=xs[xs.length-1],w=.013,z=k0+.011;
      villageQuad(villageAt(W,l,v-w,z),villageAt(W,r,v-w+.008*(farHash(floor(v*90),3)-.5),z),villageAt(W,r,v+w,z),villageAt(W,l,v+w,z),mul(tint(0x6d5a45),.7+.6*farHash(floor(v*70),5)),WOOD,r-l,.026,v*3,l);
    }
    return;
  }
  // Rubble, no two alike: six-sided, fattest in the middle, bedded in rough courses.
  const greys=[0x7a7264,0x6a6356,0x857a68,0x5f594f,0x746552];
  for(let v=y-ry*1.4,j=0;v<y+ry*1.4;j++){
    const h=.1+.09*farHash(j,floor(id*9));
    for(let u=a-rx*1.4-.2*farHash(j,4),i=0;u<a+rx*1.4;i++){
      const l=.14+.26*farHash(i*3+j,floor(id*5))**1.5,g=.007,z=.01+.028*farHash(i,j*3+2),w=(x,q)=>q*(farHash(i*7+x,j*13+x)-.5);
      const y0=v+g+w(9,.03),y1=v+h-g+w(8,.03);
      const o=[[u+g+w(1,.03),y0+w(2,.04)],[u+l*(.5+w(3,.3)),y0-.012],[u+l-g+w(4,.03),y0+w(5,.04)],[u+l-g+w(6,.03),y1+w(7,.04)],[u+l*(.5+w(10,.3)),y1+.012],[u+g+w(11,.03),y1+w(12,.04)]].map(hold);
      const c=mul(o.reduce((q,r)=>add(q,[...r,0]),[0,0,0]),1/6);
      u+=l;
      if(o.some((q,m)=>hypot(q[0]-o[(m+1)%6][0],q[1]-o[(m+1)%6][1])<.012)||abs(o[2][0]-o[0][0])<.07||abs(o[4][1]-o[1][1])<.05)continue;
      const n=o.map(q=>[mix(q[0],c[0],.3),mix(q[1],c[1],.3)]),t=mul(tint(greys[floor(farHash(i+3,j)*5)]),.62+.4*farHash(i,j+11)),s=8*farHash(i,j);
      const slant=q=>z*(1+1.6*w(13,1)*(q[0]-c[0])/l+w(14,1)*(q[1]-c[1])/h);
      for(let m=0;m<6;m++){
        const b=(m+1)%6,e=norm(add(W.n,norm(add(mul(W.u,(n[m][0]+n[b][0])/2-c[0]),mul(Y,(n[m][1]+n[b][1])/2-c[1])))));
        face(villageAt(W,...o[m],k0+.002),villageAt(W,...o[b],k0+.002),villageAt(W,...n[b],k0+slant(n[b])),villageAt(W,...n[m],k0+slant(n[m])),e,mul(t,.75),ROCK,.15,.04,s+m,i);
      }
      const A=n.map(q=>villageAt(W,...q,k0+slant(q)));
      face(A[0],A[1],A[4],A[5],W.n,t,ROCK,l/2,h,s,j);face(A[1],A[2],A[3],A[4],W.n,t,ROCK,l/2,h,s+l/2,j);
    }
    v+=h;
  }
}

// ---- The houses' shells, in each house's own metres. Openings are
// {wall, a, y0, y1, w, door, dormer}: a runs along the wall (x on the front and back, z on
// the gable ends), y up from the plot.
function villageWalls(o){
  const hw=o.w/2,hd=o.d/2,T=o.T;
  return {
    front:{o:[0,0,hd-T/2],u:X,n:Z,a0:-hw,a1:hw,face:hw,face0:T/2},
    back:{o:[0,0,-hd+T/2],u:X,n:[0,0,-1],a0:-hw,a1:hw,face:hw,face0:T/2},
    left:{o:[-hw+T/2,0,0],u:Z,n:[-1,0,0],a0:-hd+T,a1:hd-T,face:hd,face0:T/2},
    right:{o:[hw-T/2,0,0],u:Z,n:X,a0:-hd+T,a1:hd-T,face:hd,face0:T/2}
  };
}
// Fills a[a0..a1], y[yb..top(a)] of a wall frame, less the holes [a0, a1, y0, y1]; top is
// straight between the kinks.
function villagePanel(W,a0,a1,yb,top,kinks,holes,k0,k1,col,m){
  const cuts=[a0,a1];
  for(const k of kinks)if(k>a0&&k<a1)cuts.push(k);
  for(const h of holes)for(const e of [h[0],h[1]])if(e>a0&&e<a1)cuts.push(e);
  cuts.sort((p,q)=>p-q);
  for(let i=1;i<cuts.length;i++){
    const s=cuts[i-1],e=cuts[i];
    if(e-s<1e-4)continue;
    const mid=(s+e)/2,hole=holes.find(h=>mid>h[0]&&mid<h[1]),ts=top(s),te=top(e);
    if(!hole){villagePlate(W,[[s,yb],[e,yb],[e,te],[s,ts]],k0,k1,col,m);continue}
    if(hole[2]>yb+1e-4)villagePlate(W,[[s,yb],[e,yb],[e,hole[2]],[s,hole[2]]],k0,k1,col,m);
    if(hole[3]<min(ts,te)-1e-4)villagePlate(W,[[s,hole[3]],[e,hole[3]],[e,te],[s,ts]],k0,k1,col,m);
  }
}
// The roof's measures: pitch, overhangs, the ridge and the height of the roof's underside
// at a distance z from the ridge.
function villageRoofShape(o){
  const hd=o.d/2,tp=Math.tan(o.pitch*PI/180),ov=o.ov??.34,vx=o.vx??.3;
  const R=o.E+hd*tp;
  const r={tp,ov,vx,R,eaveY:o.E-ov*tp,eaveZ:hd+ov,at:z=>R-abs(z)*tp,dormers:[]};
  for(const xd of o.dormers||[]){
    const dw=o.dormerW??.72,Ed=o.E+(o.dormerH??1.15),Ea=Ed+dw;
    r.dormers.push({xd,dw,Ed,Ea,ze:(R-Ed)/tp,zr:max(.2,(R-Ea)/tp)});
  }
  return r;
}
// The most that can lie d in from the verge: it rounds over quickly, so a white line shows
// along the bargeboards from the gable end.
const villageVerge=d=>sqrt(max(0,d))*.3-.02;
// How deep the snow lies on side s of a roof, x along it and t up the slope from the eaves.
// It has slid off the eaves in places, and the stacks keep a warm ring clear about them.
function villageRoofDepth(o,r,s){
  const hw=o.w/2,cp=cos(Math.atan(r.tp)),k=farSeed(o.name)%89+s*13,bare=o.bare??.29;
  const hot=(o.chimneys||[]).map(c=>c.side?[c.side*(hw+c.out/2),c.z,c.out/2,c.w*.35]:[clamp(c.x,-hw+c.w/2,hw-c.w/2),c.z,c.w/2,c.d/2]);
  return (x,t)=>{
    const z=s*(r.eaveZ-t*cp);
    if(s>0)for(const dm of r.dormers)
      if(abs(x-dm.xd)<dm.dw+.1&&z>dm.ze+(dm.zr-dm.ze)*(1-min(1,abs(x-dm.xd)/dm.dw))-.16)return -.035;
    let d=(farFbm(x*.47+k,t*.6-k,3)-bare)*.5;
    d=min(d,.075+d*.22);
    // The deepest slip at the eaves reaches 2.2 metres up the slope.
    if(t<2.2)d-=.32*smooth(.55,.66,farNoise(x*.45+k,3.1))*(1-smooth(.35,1.1+1.1*farNoise(x*1.9,k),t));
    for(const [cx,cz,a,b] of hot)d-=.3*exp(-((max(0,abs(x-cx)-a)**2+(max(0,abs(z-cz)-b)*1.1)**2)/.09));
    return max(-.035,min(d,villageVerge(hw+r.vx-abs(x))));
  };
}
// The snow on a roof: a sheet up each side, thick and rolled over at the eaves where it still
// hangs on, and a cap along the ridge.
function villageRoofSnow(o,r,lod){
  const hw=o.w/2,{tp,vx,R}=r,cp=cos(Math.atan(tp)),L=r.eaveZ/cp,k=farSeed(o.name)%89,step=lod?.8:.42;
  for(const s of [1,-1]){
    const deep=villageRoofDepth(o,r,s),n=norm([0,1,s*tp]),dms=s>0?r.dormers:[];
    const pt=(x,t,l)=>{const z=r.eaveZ-t*cp;return add([x,R-z*tp,s*z],mul(n,l))};
    const xs=villageSteps(o.w+2*vx,step,.09).map(x=>x-hw-vx+(x===0?.012:x===o.w+2*vx?-.012:0))
      .filter(x=>!dms.some(d=>abs(abs(x-d.xd)-d.dw-.1)<.16));
    for(const d of dms)for(const e of [-1,1])xs.push(d.xd+e*(d.dw+.05),d.xd+e*(d.dw+.16));
    xs.sort((a,b)=>a-b);
    const ts=villageSteps(L-.17,step,.12).slice(1),P=[],D=[];
    for(const x of xs){
      const e=deep(x,.03),hang=e>0?.045+e*(.5+.7*farNoise(x*1.3+k,s*5)):0,p=[],d=[];
      p.push(pt(x,-hang*.45,-.01),pt(x,-hang,e>0?e*.34:-.01),pt(x,-hang*.72,e>0?.066+e*.72:-.01));
      d.push(-.01,e*.5,e);
      for(const t of ts){const q=deep(x,t);p.push(pt(x,t,.066+q));d.push(q)}
      const c=(farFbm(x*.5+k,7.7,3)-(o.bare??.29)-.05)*.3,crest=min(c,o.crest??.09,villageVerge(hw+vx-abs(x)));
      p.push([x,R+.205+max(-.12,crest),0]);d.push(crest);
      P.push(p);D.push(d);
    }
    villageSheet(P,D,{gone:(i,j)=>{
      const x=(xs[i]+xs[i+1])/2,m=j<3?0:j-3<ts.length-1?(ts[j-3]+ts[j-2])/2:L,z=r.eaveZ-m*cp;
      return dms.some(d=>abs(x-d.xd)<d.dw&&z>d.ze+(d.zr-d.ze)*(1-abs(x-d.xd)/d.dw)-.02);
    }});
    for(const d of dms)for(const e of [-1,1]){
      const x=d.xd+e*(d.dw+.12),y=d.Ed-.1,Y1=d.Ea+.09,f=hw&&o.d/2+.2;
      villageSnowOn([x,y+.012,f],[x,y+.012,d.ze+.02],[d.xd+e*.05,Y1-.03,d.zr],[d.xd+e*.05,Y1-.03,f],.085,{step:lod?.9:.3,bare:.05});
    }
    if(lod)continue;
    aside(farSeed('village/ice/'+o.name+s),()=>{
      const pieces=[[-hw-vx+.1,hw+vx-.1]].flatMap(q=>dms.reduce((l,d)=>l.flatMap(([a,b])=>[[a,min(b,d.xd-d.dw)],[max(a,d.xd+d.dw),b]]),[q])).filter(([a,b])=>b-a>.2);
      for(const [a,b] of pieces)villageIcicles([a,r.eaveY-.155,s*(r.eaveZ+.075)],[b,r.eaveY-.155,s*(r.eaveZ+.075)],Math.round((b-a)*3.4),o.ice??.42);
    });
  }
}
const villageColours={
  lime:()=>mul(tint(pick([0xbdb6a6,0xb3ad9e,0xc2b9a6,0xaaa595])),rnd(.85,1)),
  frame:()=>mul(tint(pick([0xa99d86,0x9f957f,0xb0a48a])),rnd(.85,1)),
  stone:()=>mul(tint(pick([0x6d6960,0x666259,0x74706a])),rnd(.85,1.05)),
  board:()=>mul(tint(pick([0x4d4741,0x55504a,0x48443f])),rnd(.85,1.05)),
  timber:()=>mul(tint(0x2a2420),rnd(.8,1.1)),
  paint:()=>tint(pick([0x3d4a44,0x4a3b36,0x3b4250,0x505046,0x2f3a36])),
  slate:()=>mul(tint(pick([0x3c4046,0x383b40,0x42454a])),rnd(.85,1.1)),
  shingle:()=>mul(tint(pick([0x4b4239,0x453d35])),rnd(.85,1.1)),
  cloth:()=>tint(pick([0x6b2e2a,0x5d5a3c,0x3e4a5a,0x7a6a50,0x5a3a4a,0x8a8270]))
};
// Builds something without the triangles hidden(q) picks out; q is [point, normal, ...] thrice.
class VillageSieve {
  constructor(to,hidden){this.to=to;this.hidden=hidden;this.q=[[],[],[]];this.held=0}
  vertex(p,n,u,v,c,m){
    const q=this.q,e=q[this.held++];
    e[0]=p;e[1]=n;e[2]=u;e[3]=v;e[4]=c;e[5]=m;
    if(this.held<3)return;
    this.held=0;
    if(!this.hidden(q))for(const e of q)this.to.vertex(e[0],e[1],e[2],e[3],e[4],e[5]);
  }
}
function villageWithout(hidden,build){
  const saved=batch;
  batch=new VillageSieve(saved,hidden);
  try{build()}finally{batch=saved}
}
// Nobody can ever see what is buried in a house's walls, or the backs of the things fixed flat
// against them, inside and out. Nor, in a house that is shut, anything that faces its rooms.
function villageSpared(o,lod,build){
  if(lod)return build();
  const r=villageRoofShape(o),W=villageWalls(o),T=o.T,shut=!o.open&&o.name!=='chapel';
  const walls=Object.keys(W).filter(k=>!(o.name==='chapel'&&k==='left')).map(k=>{
    const w=W[k],side=k==='left'||k==='right';
    return {n:w.n,u:w.u,k:dot(w.o,w.n)+T/2,o:dot(w.o,w.u),reach:w.face-.01,top:side?a=>max(o.E,r.at(a))-.12:()=>o.E-.12,
      cuts:o.openings.filter(p=>p.wall===k).map(p=>[p.a-p.w/2-.03,p.a+p.w/2+.03,p.y0-.03,p.y1+.04+(p.rise||0)+(o.name==='chapel'?p.w*1.3:0)])};
  });
  // While the house is still axis-aligned, dismiss triangles whose
  // first corner misses every wall. Allow 1 cm beyond the test below.
  const hw=o.w/2,hd=o.d/2;
  villageWithout(q=>{
    const x=abs(q[0][0][0]),z=abs(q[0][0][2]);
    if((x<hw-T-.06||x>hw+.06)&&(z<hd-T-.06||z>hd+.06))return false;
    for(const w of walls){
      let d0=9,d1=-9,a0=99,a1=-99,y0=99,y1=-99;
      // Most triangles lie nowhere near this wall, and their first corner tells.
      for(let i=0;i<3;i++){
        const p=q[i][0],d=dot(p,w.n)-w.k;
        d0=min(d0,d);d1=max(d1,d);
        if(d1>.05||d0<-T-.05)break;
        const a=dot(p,w.u)-w.o;
        if(abs(a)>w.reach||p[1]<-.2||p[1]>w.top(a)){d1=99;break}
        a0=min(a0,a);a1=max(a1,a);y0=min(y0,p[1]);y1=max(y1,p[1]);
      }
      if(d1>.05||d0<-T-.05)continue;
      const f=dot(q[0][1],w.n),flat=min(abs(f),abs(dot(q[1][1],w.n)),abs(dot(q[2][1],w.n)));
      const gone=flat>.97?(f<0?d0>-T+.004:d1<-.004):d1<=.002&&d0>=-T-.002;
      if(shut&&flat>.97&&f<0)return true;
      if(gone&&!w.cuts.some(c=>a0<c[1]&&a1>c[0]&&y0<c[3]&&y1>c[2]))return true;
    }
    return false;
  },build);
}
function villageShell(o,lod){
  const hw=o.w/2,hd=o.d/2,T=o.T,E=o.E,W=villageWalls(o),roof=villageRoofShape(o);
  const style=o.style,col=o.wallColour;
  const mat={lime:PLASTER,frame:PLASTER,stone:ROCK,board:WOOD}[style];
  const ground=villageGroundAt(o.x,o.z,o.ground,o.turn);
  let yb=-.45;
  // The mill plot falls away by nearly a metre behind its west
  // corner. Carry the stonework below the land at every corner.
  for(const sx of [-1,1])for(const sz of [-1,1])
    yb=min(yb,ground(sx*(hw+.05),sz*(hd+.05))-.12);
  // The walls up to the eaves, with their openings.
  for(const [name,w] of Object.entries(W)){
    const ops=o.openings.filter(p=>p.wall===name),mid=(w.a0+w.a1)/2;
    const cuts=[];
    for(const p of ops){
      const y0=max(p.y0,yb),y1=min(p.y1,E);
      if(y1>y0)cuts.push([p.a-mid,(y0+y1)/2-(yb+E)/2,p.w,y1-y0]);
    }
    villageBedded(w,style==='stone'&&!lod?.5:1,()=>{
      wallWithOpening(villageAt(w,mid,(yb+E)/2,0),w.u,w.n,w.a1-w.a0,E-yb,T,cuts,col,mat);
      if(name==='left'||name==='right'){
        // The gable, from the eaves to the ridge, with any window cut from it.
        const holes=ops.filter(p=>p.y1>E).map(p=>[p.a-p.w/2,p.a+p.w/2,max(E,p.y0),p.y1]);
        villagePanel(w,-hd,hd,E,a=>roof.at(a)+.007,[0],holes,T/2,-T/2,col,mat);
      }
    });
  }
  // Dormers carry the front wall up through the eaves.
  for(const dm of roof.dormers){
    const w=W.front,tpd=1,holes=o.openings.filter(p=>p.dormer&&abs(p.a-dm.xd)<.01).map(p=>[p.a-p.w/2,p.a+p.w/2,max(E,p.y0),p.y1]);
    villagePanel(w,dm.xd-dm.dw,dm.xd+dm.dw,E,a=>dm.Ed+(dm.dw-abs(a-dm.xd))*tpd,[dm.xd],holes,T/2,-T/2,col,mat);
    const cheek=style==='stone'?mul(col,.9):villageColours.board(),cm=style==='stone'?ROCK:WOOD;
    for(const s of [-1,1]){
      // Start the cheek at the back of the front masonry. Extending it
      // to the street face put two materials on the same outer plane.
      const Wc={o:[dm.xd+s*(dm.dw-.06),0,0],u:Z,n:[s,0,0]},z=hd-T;
      villagePlate(Wc,[[z,roof.at(z)-.048],[z,dm.Ed],[dm.ze,dm.Ed]],.06,-.06,cheek,cm);
    }
  }
  // The plinth: rough stone a little proud of the wall, and on lime walls a tarred band.
  const plinth=mul(tint(0x55524c),rnd(.8,1.1)),ph=style==='stone'?.25:.36;
  for(const [name,w] of Object.entries(W)){
    const ext=name==='front'||name==='back'?hw+.03:hd+.03;
    const ops=o.openings.filter(p=>p.wall===name&&p.door);
    const holes=ops.map(p=>[(p.a-p.w/2+ext)/(2*ext),(p.a+p.w/2+ext)/(2*ext)]);
    board(villageAt(w,-ext,(yb+ph)/2,T/2+.015),villageAt(w,ext,(yb+ph)/2,T/2+.015),[0,ph-yb,0],mul(w.n,.05),plinth,holes,ROCK);
    if(style==='lime')board(villageAt(w,-ext+.02,ph+.18,T/2+.004),villageAt(w,ext-.02,ph+.18,T/2+.004),[0,.36,0],mul(w.n,lod?.06:.012),tint(0x1c1a19),holes,CHAR);
  }
  // Quoins at the corners of the stone and some lime houses. Far off each shows two flat faces.
  if(style==='stone'||o.quoins){
    const qc=style==='stone'?mul(tint(0x8a857a),rnd(.9,1.05)):mul(tint(0x77736a),rnd(.9,1.05));
    for(const sx of [-1,1])for(const sz of [-1,1])for(let y=ph,i=0;y<E-.25;y+=.3,i++){
      const long=(i%2)?.24:.46,short=(i%2)?.46:.24;
      if(lod){
        villageFlat(sz>0?W.front:W.back,sx*(hw-long),sx*(hw+.045),y+.005,y+.275,T/2+.045,mul(qc,rnd(.9,1.1)),ROCK);skip(2);
        villageFlat(sx>0?W.right:W.left,sz*(hd-short),sz*(hd+.045),y+.005,y+.275,T/2+.045,mul(qc,rnd(.9,1.1)),ROCK);skip(2);
        continue;
      }
      box(sx*(hw-long/2+.02),y+.14,sz*(hd+.015),long+.04,.27,.06,mul(qc,rnd(.9,1.1)),ROCK);
      box(sx*(hw+.015),y+.14,sz*(hd-short/2-.008),.06,.27,short-.016,mul(qc,rnd(.9,1.1)),ROCK);
    }
  }
  for(const [side,a,y,rx,ry,laths] of villageBare[o.name]||[])villageBareWall(W[side],a,y,rx,ry,col,laths,lod);
  if(lod===0){
    if(style==='stone')for(const [name,w] of Object.entries(W)){
      // The tower stands against the nave's west wall.
      if(o.name==='chapel'&&name==='left')continue;
      const side=name==='left'||name==='right',ops=o.openings.filter(p=>p.wall===name).map(p=>o.name==='chapel'?{...p,f:p.door?.78:1}:p);
      villageCourses(w,-w.face+.2,w.face-.2,.26,side?roof.R-.2:E,ops,col,{top:side?a=>roof.at(a)-.12:null});
    }
  }
  if(style==='frame')villageFraming(o,W,roof,lod);
  if(lod===0&&style==='board')villageBoarding(o,W,roof);
}
// Close studding and braces on a timber-framed house, laid on its plaster.
function villageFraming(o,W,roof,lod){
  const T=o.T,E=o.E,hd=o.d/2,tc=villageColours.timber(),k=T/2-.004,dep=.045;
  const levels=[.36,o.F1?o.F1-.05:null,E-.08].filter(v=>v!==null);
  // Far off only the face of a timber shows. The same draws keep every post where it was.
  const member=(w,a0,y0,a1,y1,width,depth,k,col)=>{
    if(!lod)return villageMember(w,a0,y0,a1,y1,width,depth,k,col);
    const l=hypot(a1-a0,y1-y0),p=width/2*(y1-y0)/l,q=width/2*(a1-a0)/l,at=(a,y)=>villageAt(w,a,y,k+depth);
    skip(2);face(at(a0-p,y0+q),at(a0+p,y0-q),at(a1+p,y1-q),at(a1-p,y1+q),w.n,col,WOOD,width,l);
  };
  for(const [name,w] of Object.entries(W)){
    const side=name==='left'||name==='right',ext=side?hd:o.w/2,ops=o.openings.filter(p=>p.wall===name);
    // Rails across the wall, broken by doors. The lowest overlaps the plinth and stands clear of it.
    for(const y of levels){
      const holes=ops.filter(p=>p.y0<y+.1&&p.y1>y-.1).map(p=>[(p.a-p.w/2-.07+ext)/(2*ext),(p.a+p.w/2+.07+ext)/(2*ext)]);
      board(villageAt(w,-ext,y,k+.004+dep/2),villageAt(w,ext,y,k+.004+dep/2),[0,.17,0],mul(w.n,dep),mul(tc,rnd(.85,1.15)),holes,WOOD);
    }
    if(side&&!lod)for(const y of levels.slice(1)){
      const cuts=ops.filter(p=>p.y0<y+.15&&p.y1>y).flatMap(p=>[p.a-p.w/2-.08,p.a+p.w/2+.08]),edges=[-ext,...cuts.sort((p,q)=>p-q),ext];
      for(let i=0;i<edges.length;i+=2)if(edges[i+1]-edges[i]>.5)
        villageSnowOn(...[[0,.05],[1,.05],[1,0],[0,0]].map(([t,d])=>villageAt(w,edges[i+t],y+.083,T/2+d-.004)),.05,{step:.45,lip:.018,seat:true,bare:.4});
    }
    // Posts: at the corners, beside each opening and every metre or so between.
    const posts=[-ext+.1,ext-.1];
    for(const p of ops)posts.push(p.a-p.w/2-.07,p.a+p.w/2+.07);
    for(let a=-ext+1.05;a<ext-.6;a+=rnd(.95,1.25))if(!ops.some(p=>abs(a-p.a)<p.w/2+.35))posts.push(a);
    posts.sort((p,q)=>p-q);
    for(let i=0;i<levels.length-1;i++){
      const y0=levels[i]+.085,y1=levels[i+1]-.085;
      // Windows on successive storeys are not the same width. Prefer the
      // jambs of this storey, and keep a single timber where they coincide.
      const windows=ops.filter(p=>p.y1>y0&&p.y0<y1);
      const jambs=windows.flatMap(p=>[p.a-p.w/2-.07,p.a+p.w/2+.07]),placed=[];
      for(const a of posts){
        // Only a post outside openings on both storeys draws from the
        // shared seed. Preserve the later roofing and shutter variations.
        const shared=ops.every(p=>abs(a-p.a)>=p.w/2);
        if((placed.length&&a-placed.at(-1)<.14)||(!jambs.includes(a)&&windows.some(p=>abs(a-p.a)<p.w/2+.21))){
          if(shared)skip(3);
          continue;
        }
        const post=()=>member(w,a,y0,a,y1,.14,dep,k,mul(tc,rnd(.85,1.15)));
        if(shared)post();else aside(seed,post);
        placed.push(a);
      }
      // A brace in each bay with no opening, and short studs under and over windows.
      for(let j=1;j<posts.length;j++){
        const a0=posts[j-1],a1=posts[j];
        if(a1-a0<.5)continue;
        const inBay=ops.filter(p=>p.a>a0&&p.a<a1&&p.y1>y0&&p.y0<y1);
        if(!inBay.length){
          if(rnd()<.6){
            const f=rnd()<.5;
            // An upstairs jamb can fall through a downstairs light.
            // Never span the glass with a brace to an absent post.
            if(!placed.includes(a0)||!placed.includes(a1)){skip(3);continue}
            const from=f?a0:a1,to=from+(f?1:-1)*min(a1-a0,(y1-y0)*.8);
            member(w,from,y0,to,y1,.14,dep*.9,k+.002,mul(tc,rnd(.85,1.15)));
          }
        }else for(const p of inBay){
          if(p.y0-.05>y0+.2)member(w,p.a-p.w/2,p.y0-.071,p.a+p.w/2,p.y0-.071,.13,dep,k,tc);
          if(p.y1+.05<y1-.2)member(w,p.a-p.w/2,p.y1+.071,p.a+p.w/2,p.y1+.071,.13,dep,k,tc);
        }
      }
    }
    // The gable: a collar and a king post under the verge.
    if(side){
      const yc=E+(hd*.45)*roof.tp;
      member(w,-hd*.55,yc,hd*.55,yc,.16,dep+.009,k,tc);
      if(!ops.some(p=>p.y1>E&&abs(p.a)<p.w/2+.2))member(w,0,E,0,roof.R-.25,.16,dep,k,tc);
      for(const s of [-1,1])member(w,s*hd*.85,E+.05,s*hd*.35,yc-.05,.13,dep,k,tc);
    }
  }
}
// Weatherboards, each lapped over the one below.
function villageBoarding(o,W,roof){
  const T=o.T,E=o.E,hd=o.d/2;
  for(const [name,w] of Object.entries(W)){
    const side=name==='left'||name==='right',ext=(side?hd:o.w/2)+.02,ops=o.openings.filter(p=>p.wall===name);
    const top=side?roof.R-.15:E;
    for(let y=.42;y<top;y+=.19){
      const reach=side&&y>E?min(ext,(roof.R-y)/roof.tp-.04):ext;
      if(reach<.12)break;
      const holes=ops.filter(p=>p.y0<y+.18&&p.y1>y).map(p=>[(p.a-p.w/2+reach)/(2*reach),(p.a+p.w/2+reach)/(2*reach)]);
      const c=mul(o.wallColour,rnd(.82,1.12)),tilt=.04;
      board(villageAt(w,-reach,y+.1,T/2+.018),villageAt(w,reach,y+.1,T/2+.018),[-w.n[0]*tilt,.21,-w.n[2]*tilt],mul(w.n,.022),c,holes,WOOD);
    }
    for(const s of [-1,1])villageMember(w,s*(ext-.05),.4,s*(ext-.05),side?E:E-.05,.1,.035,T/2+.03,mul(o.wallColour,.8));
  }
}

// ---- Roofs: a boarded deck, slates (or shingles) laid in courses with a few slipped or
// gone, a ridge, verges, fascias and gutters; inside the open houses, the rafters.
function villageRoof(o,lod,same=()=>{}){
  same();
  const hw=o.w/2,hd=o.d/2,r=villageRoofShape(o),{tp,vx,R}=r,cp=cos(Math.atan(tp));
  const x0=-hw-vx,x1=hw+vx,zE=r.eaveZ,yE=r.eaveY,deck=.05,L=zE/cp;
  const shingle=o.roof==='shingle',mat=shingle?SHINGLE:SLATE,colOf=shingle?villageColours.shingle:villageColours.slate;
  const roofCol=colOf(),deckCol=lod?roofCol:tint(0x2a2520),deckMat=lod?mat:WOOD;
  const valley=(dm,x)=>dm.ze+(dm.zr-dm.ze)*(1-min(1,abs(x-dm.xd)/dm.dw));
  villageRoofSnow(o,r,lod);
  for(const s of [1,-1]){
    const n=norm([0,1,s*tp]),deep=villageRoofDepth(o,r,s);
    const pt=(x,z,l)=>add([x,R-abs(z)*tp,z],mul(n,l));
    let pieces=[[x0,x1]];
    if(s>0)for(const dm of r.dormers)pieces=pieces.flatMap(([a,b])=>[[a,min(b,dm.xd-dm.dw)],[max(a,dm.xd+dm.dw),b]]).filter(([a,b])=>b-a>.01);
    for(const [a,b] of pieces){
      const [p,q]=s>0?[a,b]:[b,a];
      villageSlab(pt(p,s*zE,deck),pt(q,s*zE,deck),pt(q,0,deck),pt(p,0,deck),deck,deckCol,deckMat,abs(b-a),L);
    }
    if(s>0)for(const dm of r.dormers){
      villageSlab(pt(dm.xd-dm.dw,dm.ze,deck),pt(dm.xd,dm.zr,deck),pt(dm.xd,0,deck),pt(dm.xd-dm.dw,0,deck),deck,deckCol,deckMat);
      villageSlab(pt(dm.xd,dm.zr,deck),pt(dm.xd+dm.dw,dm.ze,deck),pt(dm.xd+dm.dw,0,deck),pt(dm.xd,0,deck),deck,deckCol,deckMat);
      // The dormer's own small roof, its ridge running back into the main one.
      for(const e of [-1,1]){
        const g=[dm.xd+e*(dm.dw+.12),dm.Ed-.1],tip=[dm.xd,dm.Ea+.07];
        const A=[g[0],g[1],hd+.22],B=[tip[0],tip[1],hd+.22],C=[tip[0],tip[1],dm.zr],D=[g[0],g[1],dm.ze+.05];
        if(e<0)villageSlab(A,B,C,D,.05,roofCol,mat);else villageSlab(B,A,D,C,.05,roofCol,mat);
      }
      if(lod===0){
        tube([dm.xd,dm.Ea+.1,hd+.22],[dm.xd,dm.Ea+.1,dm.zr],.07,.07,mul(roofCol,.8),SLATE,6,true);
        aside(seed,()=>{
          // Lead valleys close the seam where the two roof pitches meet.
          for(const e of [-1,1]){
            const side=dm.xd+e*dm.dw,lead=mul(roofCol,.64);
            beam([side,dm.Ed+.077,dm.ze],[dm.xd,dm.Ea+.094,dm.zr],.113,.086,lead,IRON);
            box(side+e*.106,dm.Ed-.139,(hd+.22+dm.ze)/2,.044,.113,hd+.22-dm.ze,deckCol,WOOD);
          }
        });
      }
    }
    if(lod===0){
      // Courses of slates from the eaves up, each lapping the two below it.
      const gauge=shingle?.15:.2,len=gauge*2.4;
      for(let i=0,t0=0;t0<L-.08;i++,t0+=gauge){
        const t1=min(L,t0+len),z0=s*(zE-t0*cp),z1=s*(zE-t1*cp);
        let x=x0-(i%2)*(shingle?.08:.16);
        while(x<x1){
          const wide=shingle?rnd(.1,.26):rnd(.27,.35),xa=max(x,x0),xb=min(x+wide-.007,x1);
          x+=wide;
          if(xb-xa<.05)continue;
          const xc=(xa+xb)/2;
          if(s>0&&r.dormers.some(dm=>xb>dm.xd-dm.dw+.03&&xa<dm.xd+dm.dw-.03&&abs(z0)>valley(dm,xc)-.03))continue;
          const gone=rnd()<(o.decay??.01),slip=rnd()<.012?rnd(.05,.14):0,c=mul(roofCol,rnd(.72,1.22));
          if(gone||(slip&&t0<.1))continue;
          // No slate where the snow would hide the whole of it.
          if(t1<L-.2&&deep(xa-.1,t0-.05)>.032&&deep(xb+.1,t0-.05)>.032&&
              deep(xa-.1,t1+.05)>.032&&deep(xb+.1,t1+.05)>.032&&deep(xc,(t0+t1)/2)>.032){
            skip(2);continue;
          }
          const za=s*(zE-(t0+slip)*cp),zb=s*(zE-(t1+slip)*cp),lift=deck+.014+(i%2)*.002;
          const [p,q]=s>0?[xa,xb]:[xb,xa];
          const A=pt(p,za,lift),B=pt(q,za,lift),C=pt(q,zb,deck+.004),D=pt(p,zb,deck+.004);
          villageQuad(A,B,C,D,c,mat,xb-xa,t1-t0,rnd(0,4),rnd(0,4));
          face(pt(p,za,deck+.002),pt(q,za,deck+.002),B,A,norm(sub(pt(0,z0,0),pt(0,z1,0))),mul(c,.7),mat,xb-xa,.02);
        }
      }
      // Rafter feet under the eaves.
      for(let x=-hw+.25;x<hw;x+=.48){
        if(s>0&&r.dormers.some(dm=>abs(x-dm.xd)<dm.dw+.05))continue;
        beam(pt(x,s*(hd-.02),-.06),pt(x,s*(zE-.03),-.06),.1,.06,tint(0x2b2621),WOOD);
      }
    }
    // Fascia and gutter along each stretch of eaves, and a downpipe at one end.
    const gc=tint(0x1f1e1d);
    for(const [a,b] of pieces){
      box((a+b)/2,yE-.05,s*(zE+.012),b-a,.17,.03,tint(0x2e2924),WOOD);
      if(o.gutters!==false){
        tube([a+.04,yE-.11,s*(zE+.07)],[b-.04,yE-.11,s*(zE+.07)],.055,.055,gc,IRON,lod?4:7);
        if(lod===0&&b>hw-.4){
          const x=hw-.22;
          wire([[x,yE-.13,s*(zE+.07)],[x,yE-.34,s*(hd+.18)],[x,yE-.5,s*(hd+.07)]],.035,gc,IRON,6);
          tube([x,yE-.5,s*(hd+.07)],[x,.25,s*(hd+.07)],.035,.035,gc,IRON,6);
          tube([x,.25,s*(hd+.07)],[x,.05,s*(hd+.2)],.035,.04,gc,IRON,6);
          for(let y=.8;y<yE-.6;y+=1.6)box(x,y,s*(hd+.03),.1,.04,.06,gc,IRON);
        }
      }
    }
    // The verges: barge boards on the timber and boarded houses, a mortared edge elsewhere.
    for(const e of [-1,1]){
      const barge=o.style==='frame'||o.style==='board',gx=e*(x1-(barge?.008:.02));
      beam(pt(gx,s*zE,deck-.05),pt(gx,s*.02,deck-.05),barge?.24:.09,barge?.04:.1,barge?tint(0x2d2823):tint(0x5a5650),barge?WOOD:ROCK);
    }
  }
  // The ridge: rolled stone or clay pieces end to end.
  same();
  const rc=shingle?tint(0x3a332c):mul(tint(0x45413d),rnd(.9,1.1)),k=lod?4:7;
  for(let x=x0;x<x1-.05;x+=.44){
    const b=min(x1,x+.43);
    tube([x,R+deck+.035,0],[b,R+deck+.035,0],.12,.12,mul(rc,lod?1:rnd(.85,1.1)),shingle?WOOD:SLATE,k,x===x0||b>x1-.07);
  }
  if(lod===0&&o.attic){
    // The open attic's roof timbers: rafters, purlins, a ridge board and collars.
    const tc=tint(0x2b241e);
    for(let x=-hw+o.T+.15;x<hw-o.T;x+=.52)for(const s of [1,-1]){
      const n=norm([0,1,s*tp]),pt=(z,l)=>add([x,R-abs(z)*tp,z],mul(n,l));
      const dm=s===1&&r.dormers.find(d=>abs(x-d.xd)<d.dw+.04);
      const toe=dm?valley(dm,x):hd-o.T+.05;
      beam(pt(s*toe,-.07),pt(s*.05,-.07),.14,.07,mul(tc,rnd(.85,1.15)),WOOD);
    }
    aside(seed,()=>{
      // Headers follow the valley instead of passing through each dormer.
      for(const dm of r.dormers)for(const s of [-1,1])
        beam([dm.xd+s*dm.dw,dm.Ed-.065,dm.ze],[dm.xd,dm.Ea-.072,dm.zr],.13,.133,tc);
      for(const s of [-1,1]){
        const cuts=s===1?r.dormers.map(d=>[(d.xd-d.dw+hw)/o.w,(d.xd+d.dw+hw)/o.w]):[];
        const z=s*(hd-o.T+.038);
        board([-hw,o.E+.022,z],[hw,o.E+.022,z],[0,.116,0],[0,0,.131],tc,cuts);
      }
    });
    beam([-hw+o.T,R-.12,0],[hw-o.T,R-.12,0],.22,.05,tc,WOOD);
    for(const s of [1,-1]){
      const zp=hd*.48,yp=R-zp*tp-.16;
      beam([-hw+o.T,yp,s*zp],[hw-o.T,yp,s*zp],.16,.12,tc,WOOD,norm([0,1,s*tp]));
    }
    const yc=o.F1+2.25,zc=(R-yc)/tp-.05;
    for(let x=-hw+o.T+.4;x<hw-o.T;x+=1.56)beam([x,yc,-zc],[x,yc,zc],.15,.08,tc,WOOD);
  }
}
// Chimney stacks: stone or brick, a corbelled cap and pots. A stack on the outside of a
// gable climbs from the ground.
function villageChimneys(o,lod,same=()=>{}){
  const r=villageRoofShape(o),hw=o.w/2;
  for(const ch of o.chimneys||[]){
    same();
    const col=mul(tint(ch.brick?0x5b3d33:0x5e5a53),rnd(.85,1.05)),top=r.R+(ch.top??.95),core=lod?col:mul(col,.5);
    const brick=ch.brick?[.115,.3,0]:[.2,.26,.24];
    if(ch.side){
      const xo=ch.side*(hw+ch.out/2),y1=r.eaveY-.25,out=hw+ch.out;
      box(xo,(-.4+r.eaveY-.3)/2,ch.z,ch.out,r.eaveY+.1,ch.w,core,ROCK);
      // The weathering, where the breast narrows to the shaft.
      box(xo-ch.side*.06,r.eaveY-.15,ch.z,ch.out-.12,.3,ch.w-.25,mul(col,.92),ROCK);
      box(xo-ch.side*.1,(r.eaveY+top)/2,ch.z,ch.out-.2,top-r.eaveY,ch.w*.6,core,ROCK);
      villageStackTop([xo-ch.side*.1,top,ch.z],ch.out-.2,ch.w*.6,col,lod,ch.pots??1);
      if(lod)continue;
      villageStackStones(xo-ch.side*.1,ch.z,ch.out-.2,ch.w*.6,r.eaveY+.005,top,col,brick);
      villageCourses({o:[0,0,ch.z],u:Z,n:[ch.side,0,0],face0:out},-ch.w/2,ch.w/2,-.12,y1,[],col);
      for(const e of [-1,1])villageCourses({o:[xo,0,ch.z],u:X,n:[0,0,e],face0:ch.w/2},-ch.out/2,ch.out/2,-.12,y1,[],col);
    }else{
      const y0=r.at(abs(ch.z)+ch.d/2)-.3;
      // The paired stacks on the bakehouse sit just inboard of the
      // gables so their masonry never flickers through the limewash.
      const x=clamp(ch.x,-hw+ch.w/2+.037,hw-ch.w/2-.037);
      box(x,(y0+top)/2,ch.z,ch.w,top-y0,ch.d,core,ROCK);
      villageStackTop([x,top,ch.z],ch.w,ch.d,col,lod,ch.pots??2);
      if(!lod)villageStackStones(x,ch.z,ch.w,ch.d,y0+.32,top,col,brick);
    }
  }
}
function villageStackStones(x,z,w,d,y0,y1,col,brick){
  for(const [u,n,half,out] of [[X,Z,w/2,d/2],[X,[0,0,-1],w/2,d/2],[Z,X,d/2,w/2],[Z,[-1,0,0],d/2,w/2]])
    villageCourses({o:[x,0,z],u,n,face0:out},-half,half,y0,y1,[],col,{brick,tone:.65});
  aside(seed,()=>box(x,y1-.3,z,w+.09,.06,d+.09,mul(col,.92),ROCK));
}
function villageStackTop(p,w,d,col,lod,pots){
  box(p[0],p[1]+.05,p[2],w+.12,.1,d+.12,mul(col,.9),ROCK);
  box(p[0],p[1]+.15,p[2],w+.04,.1,d+.04,col,ROCK);
  const pc=tint(0x6a4636);
  for(let i=0;i<pots;i++){
    const along=d>=w,off=(i-(pots-1)/2)*.34,o=along?[p[0],p[1]+.2,p[2]+off]:[p[0]+off,p[1]+.2,p[2]];
    if(lod){tube(o,add(o,[0,.47,0]),.12,.1,pc,ROCK,4,true);continue}
    const h=rnd(.35,.6);
    villageTurned(o,[[.12,0],[.14,.04],[.1,.1],[.09,h-.06],[.11,h-.03],[.1,h],[.075,h],[.075,h-.01]],8,mul(pc,rnd(.8,1.15)),ROCK);
    lathe([o[0],o[1]+h-.01,o[2]],[[.075,0],[.0,0]],8,tint(0x0c0a09),CHAR);
  }
}

// ---- Windows and doors.
// A panel of lamplight with a brighter pool round [ga, gy], for the rooms seen through the
// shut houses' windows.
// Lamplight on a wall, brightest at (ga, gy). With a core it is one candle in a dark room.
function villageGlow(W,a0,a1,y0,y1,k,base,ga,gy,spread=.8,steps=4,core=false){
  const n=mul(W.n,1),c=(a,y)=>{
    const r=((a-ga)**2+(y-gy)**2)/(spread*spread);
    return mul(base,core?.2+.62*exp(-r*1.5)+.85*exp(-r*11):.3+.95*exp(-r));
  };
  for(let i=0;i<steps;i++)for(let j=0;j<steps;j++){
    const a=mix(a0,a1,i/steps),b=mix(a0,a1,(i+1)/steps),y=mix(y0,y1,j/steps),z=mix(y0,y1,(j+1)/steps);
    for(const [p,q] of [[a,y],[b,y],[b,z],[a,y],[b,z],[a,z]])V(villageAt(W,p,q,k),n,p,q,c(p,q),LAMP);
  }
}
// What stands in the room behind a shut window, only ever seen dark against its own candle:
// the joists overhead, a shelf or a picture on the far wall, a chair drawn up to the table.
function villageRoom(W,p,kb,depth,ext,ga,gy,g){
  const {a,y0,y1,w}=p,dark=mul(g,.05),dim=mul(g,.13),far=kb-depth,l=a-w/2-ext,r=a+w/2+ext;
  const flat=(u0,v0,u1,v1,k,c=dark)=>villageQuad(villageAt(W,u0,v0,k),villageAt(W,u1,v0,k),villageAt(W,u1,v1,k),villageAt(W,u0,v1,k),c,LAMP);
  for(let k=kb-.2;k>far+.05;k-=.27)flat(l,y1+.2,r,y1+.3,k,k<kb-.4?dim:dark);
  flat(l,y0-.35,r,y0-.27,far+.01,dim);
  const side=ga<a?1:-1,x=a+side*w*rnd(.12,.3);
  if(rnd()<.55){
    // Two shelves with what they hold.
    for(const v of [mix(y0,y1,.42),mix(y0,y1,.78)]){
      flat(x-.27,v-.022,x+.27,v,far+.09);
      for(let u=x-.24;u<x+.2;){const b=rnd(.05,.1),h=rnd(.07,.19);flat(u,v,u+b,v+h,far+.07,rnd()<.3?dim:dark);if(h>.13)flat(u+b*.32,v+h,u+b*.68,v+h+.04,far+.07);u+=b+rnd(.01,.05)}
    }
  }else{
    const v=mix(y0,y1,.62),b=rnd(.12,.18),h=rnd(.15,.21);
    flat(x-b,v-h,x+b,v+h,far+.03);flat(x-b*.76,v-h*.8,x+b*.76,v+h*.8,far+.036,mul(g,.3));
    villageFan(W,[[x-b*.6,v-h*.7],[x+b*.6,v-h*.7],[x+b*.2,v+h*.1],[x-b*.25,v-h*.1]],far+.041,W.n,dim,LAMP);
  }
  const mid=mix(kb,far,.62),top=y0+rnd(-.02,.1),foot=y0-.35;
  flat(ga-.42,top-.05,ga+.42,top,mid);flat(ga-.36,foot,ga-.31,top,mid);flat(ga+.31,foot,ga+.36,top,mid);
  flat(ga-.045,top,ga+.045,top+.018,mid+.02);
  const wick=max(top+.09,min(gy-.02,top+.24));
  flat(ga-.012,top,ga+.012,wick,mid+.02,mul(g,.55));
  villageFan(W,[[ga,wick],[ga+.017,wick+.028],[ga,wick+.085],[ga-.017,wick+.028]],mid+.025,W.n,tint(0xffd596,1.7),LAMP);
  // The chair, its back to the window.
  const c=ga-side*rnd(.24,.34),k=mix(kb,far,.4),h=top+rnd(.24,.34);
  for(const e of [-1,1])flat(c+e*.17-.017,foot,c+e*.17+.017,h,k);
  for(let i=0;i<3;i++)flat(c-.16,h-.07-i*.11,c+.16,h-.02-i*.11,k);
}
// Share the openings between the joinery, leaded glass and frost.
function villageGlazing({w,y0,y1}){
  const fw=.06,h=y1-y0,cols=w>1.35?3:2,rows=h>1.05?3:2;
  return {fw,cols,rows,iw:w-2*fw,ih:h-2*fw};
}
function villageWindow(o,W,p,lod){
  const T=o.T,{a,y0,y1,w}=p,h=y1-y0,inset=o.style==='board'||o.style==='frame'?.07:.13;
  const kf=T/2-inset,fc=o.frameColour,fd=.07,glow=p.glow;
  const {fw,cols,rows,iw,ih}=villageGlazing(p);
  if(lod){
    // The room becomes a flat glow, still behind the real panes.
    // Keep the narrow bars just in front of the glass, as below.
    villageFlat(W,a-w/2,a+w/2,y0,y1,kf-.1,fc);
    // The walls run in pairs. Wind the panel outwards on both.
    const half=iw/2*Math.sign(dot(cross(W.u,Y),W.n));
    villageGlow(W,a-half,a+half,y0+fw,y1-fw,kf-.067,mul(glow,o.open?.13:.24),a,(y0+y1)/2,1,1);
    for(let i=1;i<cols;i++){
      const x=a-iw/2+iw*i/cols;
      villageFlat(W,x-.013,x+.013,y0+fw,y1-fw,kf-.015,fc);
    }
    for(let j=1;j<rows;j++){
      const y=y0+fw+ih*j/rows;
      villageFlat(W,a-iw/2,a+iw/2,y-.013,y+.013,kf-.015,fc);
    }
    if(p.wall==='front'&&w>.74)villageTransom(o,W,p,lod);
    if(o.shutters&&!p.dormer&&w<1.4)for(const e of [-1,1])villageFlat(W,a+e*(w/2+.036),a+e*(w+.036),y0+.04,y1-.028,T/2+.1,o.shutterColour);
    return;
  }
  villageBlock(W,a,y1-fw/2,kf-fd/2,w,fw,fd,fc);
  villageBlock(W,a,y0+fw/2,kf-fd/2,w,fw,fd,fc);
  villageBlock(W,a-w/2+fw/2,(y0+y1)/2,kf-fd/2,fw,h-2*fw,fd,fc);
  villageBlock(W,a+w/2-fw/2,(y0+y1)/2,kf-fd/2,fw,h-2*fw,fd,fc);
  for(let i=1;i<cols;i++)villageBlock(W,a-iw/2+iw*i/cols,(y0+y1)/2,kf-fd/2,.026,ih,.04,fc);
  for(let j=1;j<rows;j++)villageBlock(W,a,y0+fw+ih*j/rows,kf-fd/2,iw,.026,.04,fc);
  // The sill outside, and a lintel over stone openings.
  const stone=o.style==='stone',sc=stone?tint(0x77736a):o.style==='lime'?tint(0x5d5a54):mul(o.frameColour,.9);
  villageBlock(W,a,y0-.031,(kf+T/2+.07)/2,w+.18,.078,T/2+.07-kf,sc,o.style==='lime'||stone?ROCK:WOOD);
  if(stone)villageBlock(W,a,y1+.106,T/2-.058,w+.34,.228,.18,mul(sc,rnd(.9,1.05)),ROCK);
  if(o.style==='board'){villageBlock(W,a,y1+.045,T/2+.026,w+.16,.09,.068,fc);for(const e of [-1,1])villageBlock(W,a+e*(w/2+.04),(y0+y1)/2,T/2+.021,.07,h,.058,fc)}
  // Shutters folded back against the wall on some houses; now and then one hangs loose.
  if(o.shutters&&!p.dormer&&w<1.4){
    const sc2=o.shutterColour;
    for(const e of [-1,1]){
      // Swing about the jamb. Leave room for the sash trim behind both
      // leaves and keep the folded ones out of the projecting lintel.
      const loose=rnd()<.15,sw=w/2,angle=loose?.55:.028;
      const u=add(mul(W.u,e*cos(angle)),mul(W.n,sin(angle)));
      const n=add(mul(W.n,cos(angle)),mul(W.u,-e*sin(angle)));
      const S={o:villageAt(W,a+e*(w/2+.036),0,T/2+.101),u,n};
      villageMember(S,sw/2,y0+.04,sw/2,y1-.028,sw,.035,-.018,sc2);
      if(!loose)for(const y of [y0+.15,y1-.15])villageBlock(S,sw*.43,y,.023,sw*.83,.05,.012,tint(0x1e1d1c),IRON);
      aside(seed,()=>{
        for(const y of [y0+.15,y1-.15])tube(villageAt(W,a+e*(w/2+.036),y,T/2),villageAt(S,.03,y,.021),.024,.024,tint(0x231f1b),IRON,5);
        if(p.wall==='front')for(let j=1;j<4;j++)
          villageMember(S,j*sw/4,y0+.043,j*sw/4,y1-.031,.006,.002,.017,mul(sc2,.35));
      });
    }
  }
  if(o.open)return;
  // A shut house: a shallow lit room behind the glass, curtains and a thing on the sill.
  const kb=-T/2,depth=p.wall==='front'&&!p.dormer?1.05:.62,ext=p.dormer?.143:.32,g=glow,ga=a+rnd(-.3,.3)*w,gy=y0+rnd(.2,.7)*h;
  villageGlow(W,a-w/2-ext,a+w/2+ext,y0-.35,y1+.3,kb-depth,g,ga,gy,.9,6,true);
  aside(farSeed('village/room/'+o.name+p.wall+a+y0),()=>villageRoom(W,p,kb,depth,ext,ga,gy,g));
  const dim=mul(g,.28);
  for(const e of [-1,1]){
    const s=a+e*(w/2+ext);
    const Wn={o:villageAt(W,s,0,kb),u:W.n,n:mul(W.u,-e)};
    villageGlow(Wn,-depth,0,y0-.35,y1+.3,0,dim,-depth*.3,gy,.8,2);
  }
  for(const [y,d] of [[y1+.3,-1],[y0-.35,1]])for(let i=0;i<2;i++){
    const p0=a-w/2-ext+i*(w+2*ext)/2,p1=p0+(w+2*ext)/2;
    villageQuad(villageAt(W,p0,y,kb),villageAt(W,p1,y,kb),villageAt(W,p1,y,kb-depth),villageAt(W,p0,y,kb-depth),mul(dim,d>0?.7:.5),LAMP);
  }
  const cc=villageColours.cloth(),kc=kb-.09;
  if(rnd()<.85)for(const e of [-1,1]){
    const cover=rnd(.12,.45)*w,edge=a+e*(w/2+.12),inner=edge-e*(cover+.12),top=y1+.141,bottom=p.y0<1.5&&rnd()<.5?y0-.3:y0+.02;
    const folds=5;
    for(let i=0;i<folds;i++){
      const s0=mix(edge,inner,i/folds),s1=mix(edge,inner,(i+1)/folds),k0=kc+(i%2?.03:0),k1=kc+(i%2?0:.03);
      villageQuad(villageAt(W,s0,bottom,k0),villageAt(W,s1,bottom,k1),villageAt(W,s1,top,k1),villageAt(W,s0,top,k0),mul(cc,rnd(.85,1.1)),CLOTH);
    }
  }
  tube(villageAt(W,a-w/2-.2,y1+.14,kc+.03),villageAt(W,a+w/2+.2,y1+.14,kc+.03),.012,.012,tint(0x1d1b19),IRON,4);
  aside(seed,()=>{
    for(const s of [-1,1])villageBlock(W,a+s*(w/2+.135),y1+.14,kb-.032,.024,.029,.071,tint(0x1d1b19),IRON);
  });
  if(p.y0>2&&rnd()<.4){
    const drop=rnd(.15,.5)*h;
    villageQuad(villageAt(W,a-w/2+.02,y1-drop,kb-.03),villageAt(W,a+w/2-.02,y1-drop,kb-.03),villageAt(W,a+w/2-.02,y1+.01,kb+.01),villageAt(W,a-w/2+.02,y1+.01,kb+.01),mul(tint(0xb8a88a),.6),CLOTH);
  }
  // On the inner sill: a jug, a candlestick, a pot of dead stalks, or nothing.
  const shade=tint(0x141210),kind=floor(rnd(0,5)),q=villageAt(W,a+rnd(-.25,.25)*w,y0+.01,kb-.12);
  villageBlock(W,a,y0-.01,kb-.1,w+.1,.04,.22,mul(o.frameColour,.8));
  if(kind===0)lathe(q,[[.05,0],[.07,.08],[.05,.18],[.035,.2],[.045,.24],[0,.24]],7,shade,IRON);
  else if(kind===1){lathe(q,[[.05,0],[.02,.02],[.012,.2],[.03,.21],[.0,.21]],6,shade,IRON);tube(add(q,[0,.21,0]),add(q,[0,.34,0]),.012,.011,tint(0x8a8270),CLOTH,5)}
  else if(kind===2){villageTurned(q,[[.05,0],[.075,.14],[.065,.15],[0,.15]],7,mul(tint(0x5a3a2c),.6),ROCK);for(let i=0;i<5;i++)tube(add(q,[0,.14,0]),add(q,[rnd(-.12,.12),rnd(.2,.42),rnd(-.06,.06)]),.006,.002,shade,BARK,3)}
}
// The pane of glass in each window, built where the window stands in the world.
function villageWindowGlass(o,W,p){
  const T=o.T,inset=o.style==='board'||o.style==='frame'?.07:.13,k=T/2-inset-.035,{a,y0,y1,w}=p;
  const c=o.open?tint(0xf0a060,.05):mul(p.glow,.16);
  // Put every glazing bar on an integer UV line. The pane extends
  // halfway under each edge of the frame.
  const {fw,cols,rows,iw,ih}=villageGlazing(p),u=cols/iw,v=rows/ih;
  const x=(w-fw)/2,b=y0+fw/2,t=y1-fw/2;
  face(villageAt(W,a-x,b,k),villageAt(W,a+x,b,k),villageAt(W,a+x,t,k),villageAt(W,a-x,t,k),
    W.n,c,WINDOW,2*x*u,(t-b)*v,-fw/2*u,-fw/2*v);
}
// A boarded door. It is hung on its left jamb as seen from outside and swings in by angle.
function villageDoor(o,W,p,lod,angle=0){
  const T=o.T,{a,w}=p,h=p.y1,dc=o.doorColour,fc=o.frameColour,kf=T/2-.1;
  // The frame and the stone step.
  const front=T/2+.034;
  // It stands 4 mm into the opening, clear of the plaster of the reveal behind it.
  villageBlock(W,a,h+.048,front,w+.2,.104,.12,fc);
  for(const e of [-1,1])villageBlock(W,a+e*(w/2+.048),h/2-.002,front,.104,h-.004,.12,fc);
  villageBlock(W,a,.05,T/2+.18,w+.4,.2,.42,mul(tint(0x67635b),rnd(.9,1.05)),ROCK);
  villageBlock(W,a,o.F0/2,0,w,o.F0,T,mul(tint(0x5e5a52),rnd(.9,1.05)),ROCK);
  const inset=o.open?.071:.03;
  const hinge=villageAt(W,a-w/2+inset,0,kf-.06),e=add(mul(W.u,cos(angle)),mul(W.n,-sin(angle))),nl=add(mul(W.u,sin(angle)),mul(W.n,cos(angle)));
  const L={o:[hinge[0],0,hinge[2]],u:e,n:nl},lw=w-.06,y0=o.F0+.01,y1=h-.02;
  if(lod){villageBlock(L,lw/2,(y0+y1)/2,0,lw,y1-y0,.05,dc);return}
  const planks=5;
  for(let i=0;i<planks;i++)villageBlock(L,lw*(i+.5)/planks,(y0+y1)/2,0,lw/planks-.006,y1-y0,.045,mul(dc,rnd(.85,1.12)));
  // Ledges and a brace on the inside, strap hinges and a ring latch outside.
  for(const y of [y0+.25,(y0+y1)/2,y1-.25])villageBlock(L,lw/2,y,-.041,lw-.1,.13,.04,mul(dc,.9));
  villageMember({o:L.o,u:L.u,n:mul(L.n,-1)},.12,y0+.3,lw-.12,(y0+y1)/2-.08,.12,.035,.02,mul(dc,.9));
  for(const y of [y0+.25,y1-.25])villageBlock(L,.281,y,.029,.588,.045,.018,tint(0x1c1b1a),IRON);
  const ring=villageAt(L,lw-.14,1.09,.021);
  tube(ring,add(ring,mul(L.n,.03)),.025,.025,tint(0x1c1b1a),IRON,6,true);
  // A drop ring hung on the boss and brass nailheads through the straps.
  const loop=i=>at(at(at(ring,L.u,.052*sin(TAU*i/10)),Y,.056*cos(TAU*i/10)-.06),L.n,.026);
  aside(seed,()=>{
    const iron=tint(0x211d19);
    for(const y of [y0+.25,y1-.25]){
      villageBlock(W,a-w/2+inset/2,y,kf-.149,inset+.018,.119,.018,iron,IRON);
      villageBlock(W,a-w/2+inset,y,kf-.105,.027,.06,.096,iron,IRON);
      tube(villageAt(L,0,y-.075,.003),villageAt(L,0,y+.075,.003),.024,.024,iron,IRON,7,true);
      villageDisc(villageAt(L,.571,y,.039),.036,8,iron,IRON,L.n);
    }
    villageBlock(L,lw-.14,1.045,.027,.134,.198,.012,iron,IRON);
    if(!o.open){
      // Set the painted stops just inside the leaf. The widow's loose
      // door still shows its strip of lamplight.
      for(const s of [-1,1])if(!o.ajar||s>0)
        villageBlock(W,a+s*(w/2-.022),(h+o.F0)/2,kf-.01,.063,h-o.F0,.054,fc);
      villageBlock(W,a,h-.015,kf-.01,w,.048,.054,fc);
    }
    for(let i=0;i<10;i++)tube(loop(i),loop(i+1),.008,.008,agedGold,BRASS,4);
    for(const y of [y0+.25,y1-.25])for(const x of [.055,.29,.53])
      tube(villageAt(L,x,y,.037),villageAt(L,x,y,.052),.013,.009,agedGold,BRASS,5,true);
    villageBlock(W,a,h+.14,front+.033,w+.34,.085,.174,mul(fc,.72));
    for(const e of [-1,1]){
      const x=a+e*(w/2+.056);
      villageBlock(W,x,.29,front+.02,.14,.32,.154,mul(fc,.72));
      villageBlock(W,x,h-.068,front+.023,.14,.106,.146,mul(fc,.87));
      villageMember(W,x,.48,x,h-.135,.026,.016,front+.057,mul(fc,1.27));
    }
  });
  skip(4); // Keeps what follows where it is.
}
// The lantern itself, about the middle c of its glass: four panes, clouded and sooty toward
// the top, each showing the flame behind it, in an iron cage under a pitched hood. The hood
// ends at c + .24.
function villageLanternBody(c,lit,far=0){
  const iron=tint(0x1f1d1b),glass=tint(0xff9f52),r=.067,at=(d,e,u,y,k)=>[c[0]+d[0]*k+e[0]*u,c[1]+y,c[2]+d[2]*k+e[2]*u];
  const rows=[[-.112,.42],[-.035,.86],[.035,.5],[.112,.16]];
  for(const d of [X,Z,[-1,0,0],[0,0,-1]]){
    const e=cross(Y,d);
    if(far)face(at(d,e,-r,-.112,r),at(d,e,r,-.112,r),at(d,e,r,.112,r),at(d,e,-r,.112,r),d,mul(glass,.5),LAMP,.13,.22);
    else if(lit){
      for(let i=1;i<rows.length;i++){
        const [y0,g0]=rows[i-1],[y1,g1]=rows[i],a=[at(d,e,-r,y0,r),at(d,e,r,y0,r),at(d,e,r,y1,r),at(d,e,-r,y1,r)],o=at(d,e,0,(y0+y1)/2,r);
        const c0=mul(glass,g0*.62),c1=mul(glass,g1*.62),m=mul(glass,(g0+g1)*.6);
        for(const [p,q,u,v] of [[a[0],a[1],c0,c0],[a[1],a[2],c0,c1],[a[2],a[3],c1,c1],[a[3],a[0],c1,c0]]){V(o,d,0,0,m,LAMP);V(p,d,0,0,u,LAMP);V(q,d,0,0,v,LAMP)}
      }
      // The flame: a white heart in a yellow leaf, standing on its wick.
      const leaf=[[0,-.075],[.017,-.05],[.021,-.028],[.012,.008],[0,.052],[-.012,.008],[-.021,-.028],[-.017,-.05]];
      const m=at(d,e,0,-.036,r+.004),hot=tint(0xffe9b8,2.6),edge=tint(0xff9a3c,1.5);
      leaf.forEach(([u,y],i)=>{const [v,z]=leaf[(i+1)%8];V(m,d,0,0,hot,LAMP);V(at(d,e,u,y,r+.004),d,0,0,edge,LAMP);V(at(d,e,v,z,r+.004),d,0,0,edge,LAMP)});
    }else face(at(d,e,-r,-.112,r),at(d,e,r,-.112,r),at(d,e,r,.112,r),at(d,e,-r,.112,r),d,tint(0x1d1d20),GLASS,.13,.22);
    // The glazing bar across the top light, and a rail at the foot of the pane.
    if(!far)for(const [y,h] of [[.05,.011],[-.1,.024]])face(at(d,e,-r,y-h/2,r+.007),at(d,e,r,y-h/2,r+.007),at(d,e,r,y+h/2,r+.007),at(d,e,-r,y+h/2,r+.007),d,iron,IRON,.13,h);
  }
  if(far){
    box(c[0],c[1]-.13,c[2],.178,.032,.178,iron,IRON);skip(6);
    return tube([c[0],c[1]+.112,c[2]],[c[0],c[1]+.22,c[2]],.132,.02,iron,IRON,4,true,PI/4);
  }
  aside(farSeed('village/lantern'),()=>{
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])box(c[0]+i*.07,c[1],c[2]+j*.07,.018,.25,.018,iron,IRON,JOINT.v0|JOINT.v1);
    box(c[0],c[1]-.13,c[2],.178,.032,.178,iron,IRON);
    box(c[0],c[1]+.122,c[2],.196,.022,.196,iron,IRON);
    tube([c[0],c[1]+.13,c[2]],[c[0],c[1]+.196,c[2]],.132,.05,iron,IRON,4,true,PI/4);
    tube([c[0],c[1]+.19,c[2]],[c[0],c[1]+.216,c[2]],.031,.031,iron,IRON,6);
    tube([c[0],c[1]+.214,c[2]],[c[0],c[1]+.24,c[2]],.047,.006,iron,IRON,6,true);
    tube([c[0],c[1]-.146,c[2]],[c[0],c[1]-.18,c[2]],.028,.004,iron,IRON,5);
  });
}
// A lantern on an iron bracket beside a door: the glass glows, and the house adds its light.
function villageLanternGeometry(W,a,y,k,lit=true,far=0){
  const iron=tint(0x1f1d1b),tip=villageAt(W,a,y+.03,k+.34),c=[tip[0],tip[1]-.21,tip[2]];
  tube(villageAt(W,a,y+.02,k),tip,.014,.012,iron,IRON,5);
  tube(villageAt(W,a,y-.25,k),villageAt(W,a,y+.022,k+.22),.01,.01,iron,IRON,4);
  // The arm runs on into a curl, and a ring in it takes the hood.
  wire([tip,villageAt(W,a,y+.034,k+.385),villageAt(W,a,y+.062,k+.4),villageAt(W,a,y+.074,k+.376)],.011,iron,IRON,4);
  villageLanternBody(c,lit,far);
  if(far)return c;
  skip(10);
  aside(seed,()=>{
    villageBlock(W,a,y-.123,k+.012,.067,.342,.031,iron,IRON);
    for(const h of [y+.015,y-.264])villageDisc(villageAt(W,a,h,k+.029),.014,6,agedGold,BRASS,W.n);
  });
  return c;
}

// ---- Each house's own design. F0 is the ground floor's top, F1 the upper floor's.
// Where the limewash has fallen: wall, middle, half its size, and whether laths show instead.
const villageBare={
  cottage:[['right',1.62,1.15,.95,.62],['right',-1.1,4.3,.9,.5],['back',.4,1.4,.9,.6]],
  baker:[['right',-1.3,3.75,.8,.5],['left',1.0,1.2,.9,.6],['front',-1.18,3.05,.28,.22]],
  widow:[['left',-1.3,1.3,.85,.6],['right',.8,1.25,.95,.6]],
  weaver:[['right',-1.4,1.6,.36,.5,true]],
  hall:[['right',-1.3,3.35,.34,.3,true],['left',-.35,1.75,.3,.46,true]]
};
const villageDesigns={
  cottage:{T:.45,E:5.3,F1:2.88,pitch:38,style:'lime',roof:'slate',quoins:true,ceiling:true,
    chimneys:[{x:3.55,z:0,w:.9,d:1.2,pots:2}],
    openings:[
      ['front',-1,0,2.2,.95,'door'],['front',-2.9,1.1,2.3,1],['front',1.4,1.1,2.3,1],
      ['front',-2.9,3.6,4.65,.9],['front',1.4,3.6,4.65,.9],
      ['back',-2.6,1.15,2.15,.9],['back',-2.6,3.6,4.5,.8],['back',2.6,3.6,4.5,.8],
      ['left',-1.2,1.2,2.1,.7],['left',.4,3.7,4.6,.7]]},
  weaver:{T:.36,E:5,F1:2.6,pitch:45,style:'frame',roof:'slate',lantern:1,
    chimneys:[{side:-1,z:0,w:1.3,out:.7,pots:2}],
    openings:[
      ['front',.9,0,2.1,.9,'door'],['front',-1.8,1,2,1.5],['front',2.5,1,2,.8],
      ['front',-1.3,3.1,4.1,2.4],['front',2.5,3.1,4,.8],
      ['back',.3,1.1,2,.8],['back',-1.4,3.1,4,.9],['right',0,5.3,6,.7]]},
  baker:{T:.45,E:5.1,F1:2.7,pitch:40,style:'lime',roof:'slate',porch:true,shutters:true,lantern:-1,
    chimneys:[{x:-3.4,z:0,w:.8,d:1,pots:1},{x:3.4,z:0,w:.8,d:1,pots:2}],
    openings:[
      ['front',0,0,2.2,1,'door'],['front',-2.4,1.05,2.25,1],['front',2.4,1.05,2.25,1],
      ['front',-2.4,3.4,4.5,.9],['front',0,3.4,4.5,.9],['front',2.4,3.4,4.5,.9],
      ['back',-1.5,1.1,2.1,.9],['back',1.6,3.4,4.3,.8],['right',.8,1.2,2,.7]]},
  hall:{T:.4,E:4,F1:2.84,pitch:50,style:'frame',roof:'slate',attic:true,dormers:[-2.4,2.9],
    chimneys:[{x:1.3,z:-.15,w:1.1,d:1,pots:2,brick:true}],
    openings:[
      ['front',-.9,0,2.15,.95,'door'],['front',-3.2,1,2.1,1.1],['front',3.3,1.2,1.85,.65],
      ['front',-2.4,3.35,4.75,.9,'dormer'],['front',2.9,3.35,4.75,.9,'dormer'],
      ['back',-1,1.75,2.55,.55],['back',-3.6,1.1,2,.8],['back',3.3,1.25,1.8,.55],
      ['left',1.6,1.1,2,.75],['left',0,3.45,4.35,.7],['right',.4,1.3,1.8,.45],['right',0,3.45,4.35,.7]]},
  carter:{T:.3,E:3.7,F1:2.45,pitch:48,style:'board',roof:'shingle',dormers:[1.1],dormerH:1.1,leanTo:true,lantern:1,
    chimneys:[{x:-2.8,z:0,w:.7,d:.9,pots:1}],
    openings:[
      ['front',-1.1,0,2.05,.9,'door'],['front',1.1,1,2,.9],['front',-2.4,1.1,1.9,.7],
      ['front',1.1,3,4.3,.85,'dormer'],['back',0,1.05,1.95,.8],['left',0,3.2,3.9,.6]]},
  mill:{T:.5,E:5.2,F1:2.75,pitch:42,style:'stone',roof:'slate',cartShed:true,shutters:true,lantern:-1,decay:.02,
    chimneys:[{x:.3,z:0,w:.9,d:.8,pots:2}],
    openings:[
      ['front',-.5,0,2.2,.95,'door'],['front',-2.5,1.05,2.2,.95],['front',1.6,1.05,2.2,.95],
      ['front',-2.5,3.45,4.55,.85],['front',-.5,3.45,4.55,.85],['front',1.6,3.45,4.55,.85],
      ['back',1.2,1.1,2,.8],['back',-1.8,3.45,4.35,.8],['left',.6,3.5,4.4,.65]]},
  widow:{T:.4,E:3.75,F1:2.45,pitch:45,style:'lime',roof:'slate',dormers:[-1.4],dormerH:1.1,ajar:true,decay:.03,
    chimneys:[{x:2.95,z:0,w:.75,d:.9,pots:1}],
    openings:[
      ['front',1.25,0,2.05,.9,'door'],['front',-1.4,1,2.05,.95],['front',-1.4,2.95,4.35,.85,'dormer'],
      ['back',-.6,1.1,2,.8],['right',0,3,3.8,.6],['left',.6,1.2,1.9,.6]]}
};
// Fills in each house's design, colours and the glow of each window, from its own seed.
function villagePrepare(o){
  Object.assign(o,villageDesigns[o.name]);
  o.F0=.24;
  o.openings=o.openings.map(([wall,a,y0,y1,w,kind])=>({wall,a,y0,y1,w,door:kind==='door',dormer:kind==='dormer'}));
  aside(farSeed('village/'+o.name+'/colours'),()=>{
    o.wallColour=villageColours[o.style]();
    o.frameColour=o.style==='lime'||o.style==='stone'?mul(villageColours.paint(),rnd(.8,1)):mul(tint(0x2b2622),rnd(.85,1.1));
    o.doorColour=mul(villageColours.paint(),rnd(.8,1.1));
    o.shutterColour=mul(villageColours.paint(),rnd(.85,1.1));
    for(const p of o.openings){
      const warm=pick([0xffa860,0xff9c55,0xffb26e,0xf3a66a,0xffa05a]);
      p.glow=tint(warm,rnd(.3,.62)*(p.y0>2.6?.8:1));
    }
  });
  const ground=o.ground;
  o.frame=villageFrame(o.x,o.z,ground,o.turn);
  o.doorAt=o.openings.find(p=>p.door);
}
// The two levels of a building. The far one draws fewer random numbers, so at each same() it
// goes on from the number the near one, which is always built first, had there. That gives a
// roof or a chimney the same tone in both.
function villageLevels(name,until,build){
  const seeds=[],level=lod=>aside(farSeed('village/'+name),()=>{
    let i=0;
    build(lod,()=>{if(lod)seed=seeds[i++];else seeds[i++]=seed});
  });
  return farKit([[level,until],[level,Infinity]]);
}
// The kit for one house: everything at two levels of detail.
function villageHouseKit(o){
  return villageLevels(o.name,80,(lod,same)=>villageSpared(o,lod,()=>{
    villageShell(o,lod);
    villageRoof(o,lod,same);
    villageChimneys(o,lod,same);
    const W=villageWalls(o);
    for(const p of o.openings){
      same();
      const back=q=>q.every(v=>dot(v[1],W[p.wall].n)<-.97);
      if(p.door)villageWithout(lod||o.open?()=>false:back,()=>villageDoor(o,W[p.wall],p,lod,o.open?PI/2:o.ajar?.06:0));
      else if(lod||o.open)villageWindow(o,W[p.wall],p,lod);
      else villageWithout(back,()=>villageWindow(o,W[p.wall],p,lod));
    }
    same();
    if(o.lantern)villageLanternGeometry(W.front,villageLanternOffset(o),2.45,o.T/2,true,lod);
    if(o.ajar&&lod===0){
      // Lamplight in the inch the door stands open.
      const d=o.doorAt,w=W.front;
      villageGlow(w,d.a-d.w/2+.02,d.a-d.w/2+.075,o.F0+.02,d.y1-.04,o.T/2-.2,tint(0xffa860,.7),d.a-d.w/2+.05,1.2,1.2,1);
    }
    same();
    if(o.porch)villagePorch(o,W.front,lod);
    if(o.leanTo)villageLeanTo(o,lod);
    if(o.cartShed)villageCartShed(o,lod);
    if(o.name==='cottage')villageCottage(o,lod);
    if(o.name==='hall')villageHall(o,lod);
    if(lod){
      for(const side of ['left','right'])villageGable(o,W[side],side,lod);
      if(o.style==='lime'&&!o.quoins)for(const e of [-1,1])villageLimeCorners(o,e,true);
      if(o.open)villageStreetFront(o,W.front,lod);
    }
    if(lod===0&&!o.open)villageHouseClutter(o);
    if(lod===0)aside(farSeed('village/street/'+o.name),()=>{
      villageStreetFront(o,W.front);
      for(const side of ['left','right'])villageGable(o,W[side],side,0);
      villageWallFoot(o,W);
      villageWinterFront(o,W);
      aside(farSeed('village/iron/'+o.name),()=>villageStreetIron(o,W));
    });
  }));
}
// The wind packs a bank along a wall, hollowed on its face, deep in one bay and thin in the
// next. Its toe follows the heightfield, so it can also be used on the slope by the church.
function villageDrift(W,x0,x1,depth,ground,width){
  const L=x1-x0,n=max(3,Math.ceil(L/.36)),k=x0*3.1+depth*7+W.n[0]*5+W.n[2]*11,P=[],D=[];
  for(let i=0;i<=n;i++){
    const x=mix(x0,x1,i/n),f=farFbm(x*.55+k,k,2)*1.33,end=pow(sin(PI*clamp((i+.12)/(n+.24))),.45);
    const reach=width*(.62+1.15*f)*(.35+.65*end),h=width*(.16+.62*f*f)*end,p=[],d=[];
    for(const [q,v] of [[1,0],[.84,.09],[.6,.27],[.3,.62],[0,1]]){
      const g=villageAt(W,x+.1*q*(farNoise(x*2+k,q*3)-.5),0,depth+reach*q),t=v?h*v*(.86+.28*farNoise(x*3-k,q*4)):-.03;
      g[1]=ground(g[0],g[2])+t;p.push(g);d.push(t);
    }
    P.push(p);D.push(d);
  }
  villageSheet(P,D,{ground:1});
  skip(4*Math.ceil(L/.295)+2); // Keeps what follows where it is.
}
// An old rose trained up the wall: three or four canes from one root, spreading and swaying as
// they climb, their side shoots arched over at the tips. A few curled leaves and the hips are
// all that is left on it.
function villageBriar(W,x,k,width,h){
  const p=(q)=>villageAt(W,x+q[0],q[1],k+q[2]),bark=tint(0x3c2b22),young=tint(0x4e3a26),id=x*5.1+h;
  const shoot=(from,lean,rise,len,r)=>{
    // Up and out from the cane, then over with its own weight.
    let a=from,vx=lean,vy=rise;
    const n=3;
    for(let i=1;i<=n;i++){
      const b=[a[0]+vx*len/n,a[1]+vy*len/n,clamp(a[2]+rnd(-.012,.026),.02,.11)];
      tube(p(a),p(b),r*(1-.24*(i-1)),r*(1-.24*i),young,BARK,3);
      if(rnd()<.42){
        // A curled leaf, brown and rimed.
        const s=rnd()<.5?-1:1,o=p(lerp(a,b,.5)),t=add(o,add(mul(W.u,s*rnd(.03,.055)),[0,rnd(-.05,.01),0])),m=add(o,add(mul(W.u,s*.018),add(mul(W.n,.022),[0,-.026,0])));
        const c=mul(tint(pick([0x5c4a30,0x6a5236,0x54503a])),rnd(.8,1.2));
        V(o,W.n,0,0,c,LEAF);V(t,W.n,1,.5,c,LEAF);V(m,W.n,.5,1,c,LEAF);
      }
      a=b;vy-=.62;vx*=1.1;
    }
    if(rnd()<.4)for(const s of [-1,1]){
      const e=[a[0]+s*.017,a[1]-.035,a[2]+.012];
      tube(p(a),p(e),.003,.002,young,BARK,3);lump(p(e),[.013,.017,.013],mul(claret,1.3),CLOTH,5,2,.08);
    }
  };
  const canes=width>.7?4:3;
  for(let c=0;c<canes;c++){
    const side=c-(canes-1)/2,top=h*rnd(.72,1.04)*(1-.1*abs(side)),n=7;
    let a=[side*.025,-.14,.03];
    for(let i=1;i<=n;i++){
      const t=i/n,b=[side*width*.62*t**.8+.11*(farNoise(t*3.1+c*7+id,id)-.5)*(1+t),top*t,.034+.03*farNoise(t*4,c+id)];
      tube(p(a),p(b),mix(.0165,.006,(i-1)/n),mix(.0165,.006,t),bark,BARK,4);
      if(i>1&&rnd()<.74)shoot(lerp(a,b,rnd()),(side+rnd(-.9,.9)>0?1:-1)*rnd(.55,1),rnd(.5,1.05),width*rnd(.3,.62),.0058);
      a=b;
    }
    shoot(a,side*.5+rnd(-.3,.3),.9,width*.4,.005);
  }
}
// The coloured glass in the top lights of each house. The carter's has none.
const villageQuarries={
  cottage:[0xa8323a,0xc98a3c],hall:[0xa8323a],baker:[0xc98a3c,0x8a3a30],weaver:[0x567078,0xc98a3c],mill:[0x5f8050,0xc98a3c],widow:[0x6c5a86]
};
// The dressed corners at the end e of a limewashed house that has no quoins.
function villageLimeCorners(o,e,far=false){
  for(const s of [-1,1])villageCornerStones(e*o.w/2,s*o.d/2,e,s,s>0?.735:.37,o.E-.02,mul(o.wallColour,.9576),{long:.4,short:.25,p:far?.045:.022,flat:far});
}
function villageTransom(o,w,p,lod=0){
  const {a,y1}=p,k=o.T/2,oak=tint(0x4a322b);
  // Leaded transoms. A single deep-coloured lozenge sits in each
  // top light, clear of the glass and behind the outer sash lip.
  const {cols:n,rows,iw,ih,fw}=villageGlazing(p),dx=iw/n,dy=ih/rows;
  const d=k-(o.style==='board'||o.style==='frame'?.07:.13)-.018;
  const glass=villageQuarries[o.name],step=dot(cross(w.u,Y),w.n)>0?3:1;
  for(let j=0;j<n;j++){
    if(!lod)skip(8);
    if(!glass)continue;
    const x=a+dx*(j-(n-1)/2),y=y1-fw-dy/2,rx=dx*.33,ry=dy*.36;
    const tips=[[x-rx,y],[x,y+ry],[x+rx,y],[x,y-ry]],ends=[[x-dx/2+.012,y],[x,y+dy/2-.012],[x+dx/2-.012,y],[x,y-dy/2+.012]];
    // Lead round the quarry and out from its points to the bars. The glass itself is lit
    // from behind, so it is deepest where it meets the lead.
    const lead=(p,q)=>{
      const l=hypot(q[0]-p[0],q[1]-p[1]),u=(q[1]-p[1])/l*.0085,v=(p[0]-q[0])/l*.0085;
      face(villageAt(w,p[0]-u,p[1]-v,d+.008),villageAt(w,p[0]+u,p[1]+v,d+.008),villageAt(w,q[0]+u,q[1]+v,d+.008),villageAt(w,q[0]-u,q[1]-v,d+.008),w.n,oak,IRON);
    };
    const c=tint(glass[j%glass.length],.2),mid=villageAt(w,x,y,d+.002);
    for(let t=0;t<4;t++){
      const p=tips[t],q=tips[(t+step)%4];
      // Beyond the treeline only the coloured glass is legible.
      if(!lod){lead(p,q);lead(p,ends[t])}
      for(const [r,b] of [[mid,1.9],[villageAt(w,...p,d+.002),.5],[villageAt(w,...q,d+.002),.5]])V(r,w.n,r[0],r[1],mul(c,b),LAMP);
    }
  }
}
function villageWinterFront(o,W){
  const k=o.T/2,w=W.front,ground=villageGroundAt(o.x,o.z,o.ground,o.turn);
  const oak=tint(0x4a322b),trim=mul(o.wallColour,1.26);
  for(const p of o.openings){
    if(p.door||p.wall!=='front')continue;
    const {a,y0,w:span}=p;
    if(span>.74)villageTransom(o,w,p);
    // Snow is held on the outer lip, clear of shutters and window boxes.
    if(y0>2.5||!o.open){
      villageSnowOn(...[[-.48,.072],[.48,.072],[.48,-.05],[-.48,-.05]].map(([t,z])=>villageAt(w,a+t*span,y0+.009,k+z)),.055,{step:.22,lip:.016,seat:true,bare:.3});
      skip(2);
    }
  }
  for(const dm of villageRoofShape(o).dormers){
    const x=dm.xd,h=dm.Ea;
    for(const s of [-1,1]){
      villageMember(w,x,h,x+s*(dm.dw+.12),dm.Ed-.14,.078,.064,k+.179,oak);
      villageMember(w,x,h-.42,x+s*.206,h-.206,.053,.046,k+.148,oak);
    }
    villageMember(w,x,h-.53,x,h+.12,.08,.077,k+.154,oak);
    lathe(villageAt(w,x,h+.075,k+.19),[[.085,0],[.077,.094],[.036,.153],[.051,.221],[0,.37]],6,oak,WOOD);
    tube(villageAt(w,x,h-.36,k+.217),villageAt(w,x,h-.36,k+.263),.055,.039,agedGold,BRASS,8,true);
  }
  // Raised aprons and corner pilasters distinguish the two limewashed
  // street fronts. Recessed bays on the baker's ends are otherwise bare.
  if(o.style==='lime'){
    const y=o.F1+.067;
    for(const e of [-1,1]){
      const a=e*(o.w/2-.2);
      if(!o.quoins){
        villageLimeCorners(o,e);
        skip(6);
      }
      villageBlock(w,a,.59,k+.05,.34,.29,.116,trim,ROCK);
    }
    if(o.name!=='widow'){
      villageBlock(w,0,y,k+.026,o.w+.025,.112,.062,trim,ROCK);
      villageBlock(w,0,y+.07,k+.05,o.w+.03,.034,.106,mul(trim,.83),ROCK);
      villageLedgeSnow(w,o.w/2,y+.087,k+.1,k);
    }
  }
  if(o.name==='baker'){
    villageBriar(W.right,-1.07,k,.944,2.117);
    villageBriar(W.left,.47,k,1.61,2.15);
  }
  if(o.name==='cottage')villageBriar(w,.177,k,.507,2.33);
  if(o.name==='widow')villageBriar(w,-.25,k,.536,2.09);
  for(const [side,wall] of Object.entries(W)){
    if(side==='back')continue;
    const d=wall.face-.08;
    if(side==='front'){
      for(const [a,b] of [[-d,o.doorAt.a-1.03],[o.doorAt.a+1.03,d]])
        if(b-a>.32)villageDrift(wall,a,b,k+.022,ground,.41);
    }else villageDrift(wall,-d,d,k+.025,ground,.485);
  }
}
// The weaver still has a striped blind out. Two shorter ones at the
// bakehouse have the same scallop, but in an older bolt of red cloth.
// Their stays hinge above the shutters. Even the lowest braid clears
// the trade signs and there are no new posts in the lane.
function villageShopBlind(w,k,x,half,red){
  const iron=tint(0x292425),warm=tint(0xd2a879),linen=tint(0xa69775);
  const p=(a,y,d)=>villageAt(w,x+a,y,k+d);
  const depth=red?.856:1.064,y=red?2.885:2.795;
  const down=.394,lip=y-down,n=9;
  const cloth=(u,t)=>p((2*u-1)*half,y-t*down-.052*sin(PI*t),depth*t);
  for(const e of [-1,1]){
    const a=e*(half-.07);
    villageBlock(w,x+a,y-.229,k+.057,.081,.539,.106,iron,IRON);
    tube(p(a,y-.422,.105),p(a,lip-.044,depth),.02,.019,iron,IRON,5);
    tube(p(a,y-.036,.094),p(a,lip-.043,depth),.026,.021,iron,IRON,5);
    tube(p(a,y-.443,.062),lerp(p(a,y-.036,.094),p(a,lip-.043,depth),.55),.015,.012,iron,IRON,4);
    tube(p(a,y-.424,.109),p(a,y-.424,.128),.042,.04,agedGold,BRASS,6,true);
    tube(p(half*e,lip-.039,depth),p((half+.099)*e,lip-.039,depth),.052,0,agedGold,BRASS,7);
  }
  for(const [h,d] of [[y,.055],[lip-.039,depth]])
    tube(p(-half,h,d),p(half,h,d),.036,.036,iron,IRON,7,true);
  for(let i=0;i<n;i++){
    const l=i/n,r=(i+1)/n;
    const col=mul(i%2?linen:red?claret:tint(0x265054),rnd(.88,1.1));
    for(let j=0;j<4;j++){
      const a=j/4,b=(j+1)/4;
      const A=cloth(l,b),B=cloth(r,b),C=cloth(r,a),D=cloth(l,a);
      const normal=norm(cross(sub(B,A),sub(D,A)));
      for(const sign of [-1,1])
        face(A,B,C,D,mul(normal,sign),sign<0?mul(col,.67):col,CLOTH,2*half/n,depth/4,l*2*half,a*depth);
    }
    const hem=t=>p((2*mix(l,r,t)-1)*half,lip-.138-.081*sin(t*PI),depth+.042);
    for(let j=0;j<4;j++){
      const a=j/4,b=(j+1)/4;
      const A=hem(a),B=hem(b);
      for(const sign of [-1,1])
        face(A,B,cloth(mix(l,r,b),1),cloth(mix(l,r,a),1),mul(w.n,sign),col,CLOTH,.071,.187);
      tube(A,B,.009,.009,warm,CLOTH,3);
    }
  }
  for(let i=0;i<=n;i+=3){
    const base=p(mix(-half,half,i/n),lip-.134,depth+.041);
    lathe(base,[[0,-.135],[.029,-.126],[.01,-.055],[.023,-.032],[.011,0]],5,warm,CLOTH);
  }
}

// Shallow bowed guards at the upstairs sashes. Vary the curvature of
// the bowed front in plan. Make the bail and the toe follow the same
// segments to give every picket a real seat.
function villageSashGuard(w,k,p){
  const {a,y0,w:width}=p;
  const iron=tint(0x353232),brass=tint(0xbf915e);
  const half=width/2+.104;
  const n=8,point=(u,h)=>villageAt(w,a+(u*2-1)*half,y0+h,k+.086+.31*sin(PI*u));
  for(const side of [0,1]){
    const x=a+(side*2-1)*half;
    villageBlock(w,x,y0+.169,k+.046,.067,.631,.094,iron,IRON);
    const stop=point(side,.412);
    lathe(stop,[[.043,0],[.061,.035],[.023,.084],[0,.147]],6,brass,BRASS);
  }
  for(let i=0;i<=n;i++){
    const t=i/n,foot=point(t,-.089),crown=point(t,.426);
    tube(foot,crown,.017,.014,iron,IRON,5);
    if(i%2===0){
      tube(point(t,.284),point(t,.336),.029,.032,brass,BRASS,5);
      tube(point(t,.067),point(t,.028),.022,.026,brass,BRASS,5);
    }
    if(i===n)continue;
    const b=(i+1)/n;
    for(const h of [-.066,.333,.41]){
      const radius=h===.41?.027:.015;
      tube(point(t,h),point(b,h),radius,radius,iron,IRON,5);
    }
    const m=lerp(point(t,.157),point(b,.157),.5);
    for(const r of [t,b]){
      tube(point(r,.153),at(m,Y,.112),.012,.012,iron,IRON,4);
      tube(point(r,.153),at(m,Y,-.107),.012,.012,iron,IRON,4);
    }
  }
}

// Small timber hoods over the end gable vents. The ridge board, curved
// brackets and end pendant break up the blank plaster above each attic.
function villageGableBracket(w,k,h,width){
  const wood=tint(0x523526),slate=tint(0x474547),oak=tint(0x69422a),gold=agedGold;
  const p=(a,y,d=0)=>villageAt(w,a,h+y,k+d);
  const cap=p(0,.031,.51);
  const ridge=p(0,.081),end=p(0,-.547,.427);
  beam(p(0,-.479),end,.11,.123,wood);
  beam(p(0,-.035),p(0,-.47),.13,.12,wood);
  beam(ridge,cap,.13,.104,wood);
  beam(end,cap,.079,.083,oak);
  lathe(end,[[0,-.244],[.06,-.119],[.044,-.081],[.091,-.061],[.071,.031]],6,gold,BRASS);
  for(const s of [-1,1]){
    const x=width*s,y=-width*.82;
    const tip=p(x,y,.501);
    beam(p(x,y),tip,.089,.11,wood);
    beam(cap,tip,.131,.095,oak);
    beam(end,p(x*.736,y*.736,.504),.061,.071,wood);
    const A=p(0,.118,.548),B=p(x*1.078,y+.033,.548),C=p(x*1.078,y+.087),D=p(0,.172);
    const normal=cross(sub(B,A),sub(D,A));
    if(normal[1]>0)villageSlab(A,B,C,D,.053,slate,SLATE,.85,.54);
    else villageSlab(B,A,D,C,.053,slate,SLATE,.85,.54);
    tube(p(.158*s,-.044,.554),p(.158*s,-.048,.582),.044,.033,gold,BRASS,6,true);
  }
}

// Half-round joinery under the old attic sashes. The window can still
// be looked through from the attic. Its bottom rail sits proud of the
// stone sill, and above the projecting stops and the ice on its lip.
function villageHallBays(o,w){
  const k=o.T/2,wood=tint(0x654532),bronze=tint(0x9a7151);
  const bead=tint(0xba955a),deep=tint(0x30211a);
  for(const p of o.openings){
    if(!p.dormer)continue;
    const {a,y0,y1,w:width}=p,h=width/2+.073;
    const q=(u,v,d)=>villageAt(w,a+u,y0+v,k+d);
    const panel=(u,v,d,x,y,z,col,m=WOOD)=>villageBlock(w,a+u,y0+v,k+d,x,y,z,col,m);
    const top=y1-y0;
    panel(0,top+.068,.044,h*2+.142,.134,.109,wood);
    panel(0,top+.164,.07,h*2+.218,.061,.161,deep);
    panel(0,top+.108,.11,h*2+.133,.021,.047,bead,BRASS);
    for(const s of [-1,1]){
      const x=s*h;
      panel(x,top*.5,.054,.105,top,.073,wood);
      panel(x,top*.5,.098,.017,top,.025,bead,BRASS);
      panel(x,top-.024,.077,.143,.083,.127,deep);
      panel(x,.099,.077,.144,.172,.141,deep);
      beam(q(x,-.22,.044),q(x,.025,.209),.063,.068,wood);
      tube(q(x,top-.022,.125),q(x,top-.022,.153),.031,.022,bead,BRASS,6,true);
      beam(q(x,.042,.118),q(x,.042,.276),.069,.071,deep);
      beam(q(x,.402,.085),q(x,.402,.267),.055,.047,deep);
      tube(q(x,.043,.26),q(x,.403,.26),.026,.022,bronze,BRASS,6);
      lathe(q(x,.396,.26),[[.045,0],[.056,.049],[.03,.071],[0,.159]],6,bronze,BRASS);
    }
    panel(0,.047,.256,h*2+.093,.064,.071,deep);
    panel(0,.399,.26,h*2+.071,.058,.059,wood);
    panel(0,.431,.268,h*2+.089,.014,.072,tint(0x989ba0),PLASTER);
    for(let i=-3;i<=3;i++){
      const x=i*h/4;
      tube(q(x,.071,.257),q(x,.376,.257),.014,.014,deep,IRON,4);
      for(const v of [.121,.321])
        tube(q(x,v,.258),q(x,v+.04,.258),.027,.02,bead,BRASS,5);
    }
    // Two punched triangles sit under the little pendant on the gable.
    for(const s of [-1,1]){
      const base=y1+.229;
      const shape=[[a+s*.427,base],[a+s*.065,base],[a+s*.065,base+.243]];
      villagePlate(w,shape,k+.05,k+.011,wood,WOOD);
      villageDisc(q(s*.15,top+.306,.054),.039,6,bead,BRASS,w.n);
    }
  }
}

// Carved verge over the entrance, and a small reliquary case hung
// from the beam alongside it. Its lock has gone. On the velvet there
// is a ribbon and a long-stemmed rose behind the brass grille.
function villageHallRelic(o,w){
  const a=o.doorAt.a,k=o.T/2,y=o.doorAt.y1+.201;
  const q=(x,h,d=.749)=>villageAt(w,a+x,y+h,k+d);
  const oak=tint(0x66442d),iron=tint(0x29211e),brass=tint(0xc09b61),dark=tint(0x3b2821);
  villageBlock(w,a,y+.038,k+.763,1.813,.038,.047,brass,BRASS);
  villageBlock(w,a,y-.025,k+.762,1.752,.044,.048,oak);
  for(let i=-4;i<=4;i++){
    const x=i*.175;
    const tooth=[[x-.087,-.038],[x+.087,-.038],[x+.065,-.086],[x,-.154],[x-.065,-.086]];
    villagePlate(w,tooth.map(([u,h])=>[a+u,y+h]),k+.779,k+.731,dark,WOOD);
    villageDisc(q(x,-.072,.781),.023,6,i%2?claret:brass,i%2?CLOTH:BRASS,w.n);
  }
  const x=1.203,base=.938;
  const pt=(u,h,d)=>villageAt(w,x+u,base+h,k+d);
  const frame=(u,h,d,b,t,l,col,m=WOOD)=>villageBlock(w,x+u,base+h,k+d,b,t,l,col,m);
  const shape=(size,h)=>{
    const A=villageArch(x,size,base+h,.77);
    return villageArchShape(A,base,4);
  };
  villagePlate(w,shape(.694,1.359),k+.115,k-.003,oak,WOOD);
  villagePlate(w,shape(.576,1.264),k+.134,k+.11,dark,WOOD);
  villageFan(w,shape(.509,1.213),k+.138,w.n,claret,BROCADE);
  frame(0,.012,.142,.783,.084,.21,dark);
  frame(0,.067,.145,.725,.031,.212,brass,BRASS);
  frame(0,-.046,.14,.657,.048,.158,oak);
  for(const s of [-1,1]){
    const u=s*.309;
    frame(u,.586,.146,.054,.952,.106,oak);
    frame(u,.558,.203,.021,.878,.021,brass,BRASS);
    for(const h of [.129,.992])frame(u,h,.154,.112,.063,.129,dark);
    for(const h of [.222,.669]){
      frame(s*.246,h,.214,.122,.047,.029,iron,IRON);
      tube(pt(u,h,.223),pt(u,h,.243),.021,.016,brass,BRASS,5,true);
    }
    tube(pt(0,1.784,.062),pt(s*.292,1.128,.071),.011,.011,iron,IRON,5);
  }
  tube(pt(0,1.78,.017),pt(0,1.78,.103),.038,.036,brass,BRASS,7,true);
  const roof=villageArch(0,.65,1.357,.794).curve(5);
  for(let i=1;i<roof.length;i++)
    beam(pt(...roof[i-1],.145),pt(...roof[i],.145),.066,.13,oak,WOOD,w.n);
  // The stem, leaves and binding are all between the cloth and rails.
  const stem=[pt(-.066,.193,.164),pt(.042,.441,.173),pt(-.041,.663,.169),pt(.031,.893,.177)];
  for(let i=1;i<stem.length;i++)tube(stem[i-1],stem[i],.008,.006,tint(0x796444),BARK,5);
  tube(pt(.022,.393,.133),pt(.022,.393,.186),.021,.015,brass,BRASS,6,true);
  for(const s of [-1,1]){
    const [u,v]=s<0?[-.013,.588]:[.031,.467];
    const points=[[u,v],[u+s*.099,v+.031],[u+s*.182,v+.171],[u+s*.073,v+.13]];
    villageFan(w,points.map(([b,c])=>[x+b,base+c]),k+.175,w.n,tint(0x958247),GRASS);
    villageMember(w,x+.027,base+.393,x+s*.134,base+.229,.026,.012,k+.177,brass,CLOTH);
    const bar=villageArch(s*.116,.22,.93,.679);
    const top=bar.curve(4);
    for(let i=1;i<top.length;i++)tube(pt(...top[i-1],.207),pt(...top[i],.207),.009,.009,brass,BRASS,4);
    tube(pt(s*.227,.084,.207),pt(s*.227,bar.ys,.207),.012,.012,brass,BRASS,4);
  }
  tube(pt(0,.088,.211),pt(0,.84,.211),.009,.009,brass,BRASS,4);
  driedRose(stem[3],.063);
  aside(seed,()=>tube(pt(0,1.132,.13),pt(0,1.132,.147),.038,.046,dark,WOOD,8));
  villageDisc(pt(0,1.132,.148),.045,8,brass,BRASS,w.n);
}

// On the lane side the attic window interrupts the king post. A pair
// of braces and a pierced-looking boss tie the drip hood to the collar.
function villageHallHood(o,w){
  const k=o.T/2,oak=tint(0x70422b),trim=tint(0x966847),slate=tint(0x424047);
  const p=(u,y,d)=>villageAt(w,u,y,k+d);
  const top=o.openings.find(a=>a.wall==='left'&&a.y0>o.F1).y1;
  const collar=o.E+o.d*.225*villageRoofShape(o).tp;
  for(const s of [-1,1]){
    const x=s*.489;
    villageMember(w,x,top-.236,x,top+.112,.104,.059,k+.041,oak);
    beam(p(x,top-.179,.092),p(x,top+.074,.332),.072,.065,trim);
    villageMember(w,s*.729,top+.179,s*.261,collar-.033,.089,.08,k,oak);
    tube(p(x,top-.135,.087),p(x,top-.135,.133),.038,.031,agedGold,BRASS,6,true);
  }
  villageBlock(w,0,top+.061,k+.224,1.475,.098,.242,oak);
  villageBlock(w,0,top+.04,k+.335,1.566,.042,.063,trim);
  const roof=[p(-.827,top+.121,.419),p(.827,top+.121,.419),p(.827,top+.22,0),p(-.827,top+.22,0)];
  villageSlab(...roof,.05,slate,SLATE,1.654,.426);
  villageSnowOn(...roof,.081,{step:.28,lip:.034,seat:true});
  const h=(top+.213+collar)/2;
  villageMember(w,0,top+.162,0,collar,.166,.083,k,oak);
  tube(p(0,h,.039),p(0,h,.115),.32,.268,oak,WOOD,12,true);
  villageDisc(p(0,h,.118),.227,12,slate,SLATE,w.n);
  for(let i=0;i<4;i++){
    const a=PI*i/2;
    villageDisc(p(.134*cos(a),h+.134*sin(a),.122),.079,8,trim,WOOD,w.n);
  }
  villageDisc(p(0,h,.126),.071,8,agedGold,BRASS,w.n);
}

// A quilt put out to air before the frost. It folds back around the
// projecting loft rail, with one short end at the wall. The weight
// pulls both selvages straight and gathers the middle into deep folds.
function villageHallQuilt(o,w){
  const k=o.T/2,h=o.openings.find(p=>p.wall==='left'&&p.y0>o.F1).y0-.127;
  const iron=tint(0x332825),oak=tint(0x674331),velvet=tint(0xa32938);
  const p=(a,y,d)=>villageAt(w,a,h+y,k+d);
  for(const s of [-1,1]){
    const a=.598*s;
    villageBlock(w,a,h-.148,k+.059,.101,.461,.063,oak);
    beam(p(a,.019,.071),p(a,.015,.328),.072,.087,oak);
    beam(p(a,-.324,.069),p(a,-.003,.308),.064,.06,oak);
    tube(p(a,-.298,.066),p(a,-.298,.121),.029,.022,agedGold,BRASS,6,true);
    tube(p(a,-.032,.327),p(s*.831,-.032,.327),.038,.029,iron,IRON,6,true);
    tube(p(s*.792,-.032,.327),p(s*.876,-.032,.327),.048,.014,agedGold,BRASS,6,true);
  }
  tube(p(-.599,-.032,.327),p(.599,-.032,.327),.038,.038,iron,IRON,7);
  const edge=(u,t)=>{
    const a=u-.492;
    if(t<0)return p(a,-.032+t*.58,.285+t*.023);
    if(t<=.06){
      const angle=PI*t/.06;
      return p(a,-.032+.04*sin(angle),.327-.04*cos(angle));
    }
    const f=(t-.06)/.94,sag=f*f*(.043*sin(9*u)+.029*cos(15*u))-.065*u*f;
    const fold=sin(23*u+f*.98)*.041+.012*sin(14*u);
    return p(a-.035*f,-.032-1.043*f+sag,.367+f*(.068+fold));
  };
  // The two lines of braid belong to the folds themselves. Split the
  // cloth at both edges of each line, using common seams from strip to strip.
  const n=14,braid=tint(0xe3c07b),inside=tint(0x712235);
  const rows=i=>{
    const a=.056*max(0,5-abs(i-7));
    return [.06,.496-a,.53-a,.53+a,.564+a,1];
  };
  for(let j=0;j<n;j++){
    const l=j/n,r=(j+1)/n;
    for(const [a,b] of [[-1,0],[0,.015],[.015,.03],[.03,.045],[.045,.06]]){
      const A=edge(l,b),B=edge(r,b),C=edge(r,a),D=edge(l,a);
      const shade=mul(velvet,a<0?.57:1);
      face(A,B,C,D,norm(cross(sub(B,A),sub(D,A))),shade,BROCADE,1/n,b-a,l,1-b);
    }
    const a=rows(j),b=rows(j+1),diamond=j>=2&&j<12;
    for(let i=1;i<a.length;i++){
      const A=edge(l,a[i]),B=edge(r,b[i]),C=edge(r,b[i-1]),D=edge(l,a[i-1]),normal=norm(cross(sub(C,A),sub(D,B)));
      const gold=diamond&&(i===2||i===4),shade=gold?braid:diamond&&i===3?inside:velvet;
      const v=(p,u,t)=>V(p,normal,u,1-t,shade,gold?CLOTH:BROCADE);
      // The centre panel comes to a point at either end.
      if(b[i]>b[i-1]){v(A,l,a[i]);v(B,r,b[i]);v(C,r,b[i-1])}
      if(a[i]>a[i-1]){v(A,l,a[i]);v(C,r,b[i-1]);v(D,l,a[i-1])}
    }
    if(j%2===0){
      const q=edge((j+1)/n,1);
      lathe(q,[[0,-.116],[.018,-.096],[.014,-.034],[.025,-.024],[.017,.006]],5,agedGold,CLOTH);
    }
  }
}

function villageStreetIron(o,W){
  const k=o.T/2;
  if(o.name==='weaver')villageShopBlind(W.front,k,-1.8,1.21,false);
  if(o.name==='baker')for(const x of [-2.4,2.4])villageShopBlind(W.front,k,x,.974,true);
  if(o.name==='cottage'){
    for(const p of o.openings)if(p.y0>3.4&&p.wall!=='left')villageSashGuard(W[p.wall],k,p);
    villageGableBracket(W.left,k,7.283,.775);
  }
  if(o.name==='hall'){
    villageHallBays(o,W.front);
    villageHallRelic(o,W.front);
    aside(farSeed('village/attic hood'),()=>villageHallHood(o,W.left));
    aside(farSeed('village/quilt'),()=>villageHallQuilt(o,W.left));
    for(const p of o.openings)if(p.y0>3&&p.wall==='right')villageSashGuard(W.right,k,p);
    villageGableBracket(W.right,k,6.89,.893);
    villageGableBracket(W.left,k,6.89,.893);
  }
}
// Street-facing trim, weathering and the three surviving trade signs.
// Keep the porch light under its hood where a lane is visible from afar.
function villageStreetFront(o,W,lod=0){
  const k=o.T/2,d=o.doorAt,iron=tint(0x251f1f),oak=tint(0x4d392b),pale=tint(0xada497);
  const point=(x,y,z)=>villageAt(W,x,y,k+z);
  if(!lod)for(const p of o.openings){
    if(p.wall!=='front'||p.door)continue;
    const {a,w,y0,y1}=p;
    // Recessed sash surrounds and a projecting drip mould.
    if(o.style==='lime'){
      for(const s of [-1,1]){
        const x=a+s*(w/2+.045);
        villageBlock(W,x,(y0+y1)/2,k+.021,.084,y1-y0,.064,mul(pale,.74),ROCK);
        villageBlock(W,x,y1-.05,k+.049,.128,.102,.057,pale,ROCK);
      }
      villageBlock(W,a,y1+.036,k+.038,w+.23,.077,.107,pale,ROCK);
      villageBlock(W,a,y1+.096,k+.072,w+.28,.044,.135,mul(pale,.84),ROCK);
    }
    for(const e of [-1,1]){
      const x=a+e*w*.33;
      villageBlock(W,x,y0-.119,k+.034,.088,.114,.076,mul(o.frameColour,.65));
      if(rnd()<.63)skip(3);
    }
    aside(farSeed('village/drips/'+o.name+a+y0),()=>villageIcicles(point(a-w/2-.06,y0-.066,.07),point(a+w/2+.06,y0-.066,.07),Math.round(w*7),.3));
    // Frosted sill boxes, with a few spent stems still in them.
    if((o.name==='cottage'||o.name==='widow'||o.name==='hall')&&y0<1.25){
      const width=w*.83,base=y0-.215;
      villageBlock(W,a,base,k+.148,width,.157,.188,oak);
      villageBlock(W,a,base+.082,k+.148,width+.042,.036,.217,mul(oak,1.3));
      skip(2);
      villageRunSnow(W,a-width/2+.01,a+width/2-.01,base+.099,k+.236,k+.06,.055,.22,.12);
      for(const e of [-1,1]){
        const x=a+e*width*.36;
        villageBlock(W,x,base-.015,k+.244,.028,.139,.012,iron,IRON);
        beam(point(x,base-.24,.026),point(x,base-.079,.214),.026,.032,iron,IRON);
      }
      for(let i=0;i<10;i++){
        const x=a+rnd(-.43,.43)*width,root=point(x,base+.1,.17);
        const tip=point(x+rnd(-.1,.1),base+rnd(.18,.43),rnd(.124,.295));
        tube(root,tip,.006,.002,oak,BARK,3);
        const mid=lerp(root,tip,.54);
        tube(mid,add(mid,[rnd(-.07,.07),.066,.048]),.003,.001,oak,BARK,3);
        if(i===1&&o.name==='widow')driedRose(tip,.04);
      }
    }
  }
  if(o.open){
    // Twin shaped brackets carry a narrow slate hood over each open door.
    const a=d.a,y=d.y1+.27,w=d.w/2+.4;
    const pt=(x,z,h=0)=>point(a+x,y+.306-.4*z+h,z);
    if(lod){
      villageSlab(pt(-w,.8,.064),pt(w,.8,.064),pt(w,0,.064),pt(-w,0,.064),.13,tint(0x57575a),SLATE,w*2,.8);
      villageBlock(W,a,y-.069,k+.72,2*w,.084,.064,oak);
      villageLanternGeometry(W,a,2.46,k,true,lod);
      return;
    }
    villageSlab(pt(-w,.785),pt(w,.785),pt(w,0),pt(-w,0),.061,oak,WOOD,w*2,.78);
    for(let j=0;j<3;j++)for(let i=0;i<7;i++){
      const x=mix(-w,w,i/7),b=x+w*2/7-.006,z=.805-j*.265;
      villageSlab(pt(x,z,.035),pt(b,z,.035),pt(b,z-.275,.017),pt(x,z-.275,.017),.021,mul(tint(0x3e434b),rnd(.7,1.17)),SLATE,.25,.29);
    }
    villageSnowOn(pt(-w,.8,.052),pt(w,.8,.052),pt(w,.01,.052),pt(-w,.01,.052),.075,{step:.26,lip:.03,seat:true,bare:.25});
    villageBlock(W,a,y-.069,k+.72,2*w,.084,.064,oak);
    villageLanternGeometry(W,a,2.46,k);
    for(const s of [-1,1]){
      const x=s*(w-.146);
      villageBlock(W,a+x,y-.21,k+.078,.1,.8,.103,oak);
      beam(pt(x,.05,-.116),pt(x,.745,-.116),.108,.106,oak,WOOD);
      let q=point(a+x,y-.53,.116);
      for(let i=1;i<=6;i++){
        const t=i*PI/12,next=point(a+x,y-.53+.435*sin(t),.69-.574*cos(t));
        beam(q,next,.072,.087,mul(oak,1.1));q=next;
      }
      lathe(point(a+x,y-.239,.715),[[0,0],[.048,.061],[.027,.105],[.053,.162]],7,oak,WOOD);
    }
    return;
  }
  const x={weaver:-.2,baker:1.17,mill:.54}[o.name];
  if(x===undefined)return;
  // Painted silhouettes on both sides of a hanging sign. All the letters
  // have weathered away, as on the fingerpost at the entrance to the lane.
  const top=2.95;
  tube(point(x,top,0),point(x,top,1.06),.024,.017,iron,IRON,6,true);
  tube(point(x,top-.44,0),point(x,top,.43),.016,.013,iron,IRON,5);
  for(const z of [.54,.91])tube(point(x,top,z),point(x,top-.23,z),.009,.009,iron,IRON,4);
  const S={o:point(x,top-.424,.725),u:Z,n:X},a=.33,h=.204;
  const poly=[[-a,-h+.09],[-a+.09,-h],[a-.09,-h],[a,-h+.09],[a,h-.09],[a-.09,h],[-a+.09,h],[-a,h-.09]];
  villagePlate(S,poly,-.039,.039,oak,WOOD);
  for(const s of [-1,1]){
    const Q={...S,n:mul(X,s)},g=tint(0xc89d60);
    villageFan(Q,poly.map(([u,v])=>[u*.92,v*.89]),.041,Q.n,claret,CLOTH);
    const mark=(u,v,w,h,t=.018)=>villageMember(Q,u,v,w,h,t,.013,.038,g,BRASS);
    if(o.name==='weaver'){
      for(const v of [-.129,.129])mark(-.124,v,.124,v,.027);
      for(let j=-2;j<=2;j++)mark(-.09,j*.04-.023,.09,j*.04+.023,.033);
    }else if(o.name==='baker'){
      mark(-.15,-.12,.13,.12);
      for(let j=-1;j<=1;j++)for(const e of [-1,1])mark(j*.061,j*.052,j*.061+(e>0?.099:.016),j*.052+(e>0?.012:.084),.035);
    }else for(let i=0;i<10;i++){
      const a=i*TAU/10,b=(i+1)*TAU/10;
      mark(0,0,.137*cos(a),.137*sin(a),.01);
      mark(.136*cos(a),.136*sin(a),.136*cos(b),.136*sin(b));
    }
  }
}
// An open quatrefoil of iron set into the little attic vents. On the
// inhabited gables the attic is already lit through a sash instead.
// What has caught along a ledge that runs reach either way at height y, from k0 back to k1.
function villageLedgeSnow(W,reach,y,k0,k1){
  villageSnowOn(...[[-reach,k0],[reach,k0],[reach,k1],[-reach,k1]].map(([a,k])=>villageAt(W,a,y,k)),.06,{step:.42,lip:.02,seat:true,bare:.42});
}
// The same along any stretch from a0 to a1, h deep.
function villageRunSnow(W,a0,a1,y,k0,k1,h,step=.42,bare=.3){
  villageSnowOn(...[[a0,k0],[a1,k0],[a1,k1],[a0,k1]].map(([a,k])=>villageAt(W,a,y,k)),h,{step,lip:.02,seat:true,bare});
}
// A long ladder on two iron hooks along a wall from a0 to a1, and a hay rake under it.
function villageHungLadder(W,a0,a1,y,k){
  const wood=tint(0x5e4c3b),iron=tint(0x25201c),p=(a,v,d)=>villageAt(W,a,v,k+d);
  for(const v of [y,y+.36])tube(p(a0,v+.012,.09),p(a1,v,.086),.027,.022,wood,WOOD,6,true);
  for(let i=1;i<9;i++){const a=mix(a0,a1,i/9);tube(p(a,y+.01,.089),p(a+.01,y+.37,.087),.014,.014,mul(wood,1.15),WOOD,5)}
  for(const a of [a0+.38,a1-.4]){
    tube(p(a,y-.02,0),p(a,y-.036,.13),.013,.013,iron,IRON,5);tube(p(a,y-.036,.13),p(a,y+.05,.142),.013,.009,iron,IRON,5);
    tube(p(a+.03,y+.34,0),p(a+.03,y+.33,.055),.012,.012,iron,IRON,5);
  }
  const line=[];for(let i=0;i<=9;i++)line.push(p(mix(a0+.03,a1-.03,i/9),y+.382,.088));
  villageCapSnow(line,W.n,.02,.05,{lip:.008,bare:.1});
  tube(p(a0+.1,y-.33,.05),p(a1-.35,y-.3,.05),.015,.013,mul(wood,1.2),WOOD,5,true);
  tube(p(a0+.12,y-.52,.052),p(a0+.12,y-.13,.052),.018,.018,wood,WOOD,5,true);
  for(let i=0;i<7;i++)tube(p(a0+.12,y-.49+i*.055,.052),p(a0+.05,y-.49+i*.055,.075),.007,.004,wood,WOOD,4);
  for(const a of [a0+.75,a1-.7])tube(p(a,y-.345,0),p(a,y-.33,.085),.01,.008,iron,IRON,4);
}
function villageGable(o,W,side,lod){
  const {R,tp}=villageRoofShape(o),k=o.T/2,d=o.d/2,c=mul(o.frameColour,.8),iron=tint(0x25201c);
  const attic=o.openings.some(p=>p.wall===side&&p.y1>o.E);
  const stack=(o.chimneys||[]).some(p=>p.side===W.n[0]&&abs(p.z)<1);
  const cy=o.E+(R-o.E)*.34,r=.37;
  const p=(x,y,t)=>villageAt(W,x,cy+y,k+t);
  // The coloured glass also turns the corner to the gable lights.
  if(!lod&&villageQuarries[o.name])aside(seed,()=>{
    for(const opening of o.openings)if(!opening.door&&opening.wall===side&&opening.w>=.6)villageTransom(o,W,opening);
  });
  if(lod&&!attic&&!stack){
    villageDisc(p(0,0,.045),r+.08,10,c,WOOD,W.n);villageDisc(p(0,0,.086),r,10,mul(c,.4),CHAR,W.n);
    villageFlat(W,.045-d,d-.045,o.E-.032,o.E+.088,k+.078,c);
  }else if(!attic&&!stack){
    tube(p(0,0,-.008),p(0,0,.082),r+.098,r+.045,c,WOOD,12,true);
    villageDisc(p(0,0,.086),r,12,tint(0x0d0b0b),CHAR,W.n);
    for(let j=-3;j<=3;j++){
      const y=j*.088,w=sqrt(r*r-y*y);
      villageMember(W,-w,cy+y,w,cy+y,.031,.026,k+.085,mul(c,1.4));
    }
    for(let j=0;j<4;j++){
      const a=j*PI/2,petal=i=>p(.19*cos(a)+.121*cos(i*PI/4),.19*sin(a)+.121*sin(i*PI/4),.12);
      for(let i=0;i<8;i++)tube(petal(i),petal(i+1),.016,.016,iron,IRON,4);
      tube(p(.31*cos(a),.31*sin(a),.12),p(.416*cos(a),.416*sin(a),.073),.016,.016,iron,IRON,4);
    }
    villageBlock(W,0,o.E+.028,k+.023,2*d-.09,.12,.11,c);
  }
  if(lod&&o.style==='lime'&&!stack)villageFlat(W,-d,d,o.F1-.143,o.F1+.005,k+.077,mul(o.wallColour,.88),ROCK);
  else if(o.style==='lime'&&!stack){
    // Two long straps tie the ends of the upper floor joists. A
    // projecting string course breaks up the wet rendered walls.
    const h=o.F1-.085;
    villageBlock(W,0,h,k+.031,2*d,.116,.092,mul(o.wallColour,.85),ROCK);
    villageBlock(W,0,h+.072,k+.061,2*d+.03,.037,.129,mul(o.wallColour,1.12),ROCK);
    villageLedgeSnow(W,d,h+.09,k+.122,k);
    if(o.name==='cottage')villageHungLadder(W,-1.35,.95,1.86,k);
    for(const s of [-1,1]){
      const x=s*d*.62;
      villageMember(W,x,h-.33,x,h+.33,.052,.022,k+.125,iron,IRON);
      villageMember(W,x-.19,h-.19,x+.19,h+.19,.042,.022,k+.125,iron,IRON);
      villageMember(W,x+.19,h-.19,x-.19,h+.19,.042,.022,k+.125,iron,IRON);
      tube(villageAt(W,x,h,k+.063),villageAt(W,x,h,k+.165),.053,.04,iron,IRON,6,true);
    }
  }
  // The centre vent is clear of the scalloped bargeboards and their
  // short pendants visible against the skyline.
  if(!stack)for(const s of [-1,1]){
    const x=d+.19,y=R-x*tp-.066,dep=k+.21;
    // Far off the board is as deep as its scallops hang on average.
    if(lod){villageMember(W,s*x,y-.05,0,R-.116,.21,.08,dep,c);continue}
    villageMember(W,s*x,y,0,R-.066,.137,.08,dep,c);
    for(let j=1;j<9;j++){
      // The third edge, across the top, is inside the bargeboard.
      const u=x*j/9;
      villagePlate(W,[[s*(u-.112),R-(u-.112)*tp-.082],[s*u,R-u*tp-.329],[s*(u+.112),R-(u+.112)*tp-.082]],dep+.054,dep+.022,mul(c,.95),WOOD,1,2);
    }
    lathe(villageAt(W,s*x,y-.356,dep+.04),[[0,0],[.062,.126],[.035,.17],[.063,.224],[.055,.36]],6,c,WOOD);
  }
}
// Bent stems under the eaves and along the kerbs. Two triangles each
// with a pale frost tip. No alpha-tested cards or additional vegetation pass.
function villageWeeds(p,scale){
  for(let j=0;j<9;j++){
    const a=rnd(0,TAU),base=at(p,dir(a),rnd(.016,.107)*scale);
    const m=at(base,dir(a,rnd(1.3,3.3)),rnd(.05,.121)*scale),w=mul(dir(a+PI/2),.014*scale);
    const end=at(m,dir(a,rnd(-.35,1.08)),rnd(.044,.156)*scale);
    const c=mul(tint(0x978469),rnd(.64,1.03)),n=norm(dir(a,.67));
    V(base,n,0,0,mul(c,.32),GRASS);V(add(m,w),n,1,1,c,GRASS);V(sub(m,w),n,0,1,c,GRASS);
    V(sub(m,w),n,0,1,c,GRASS);V(add(m,w),n,1,1,c,GRASS);V(end,Y,.5,1,tint(0xadaeab),GRASS);
  }
}
function villageWallFoot(o,walls){
  const ground=villageGroundAt(o.x,o.z,o.ground,o.turn);
  for(const [side,W] of Object.entries(walls)){
    for(let x=-W.face+.25;x<W.face-.15;x+=rnd(.52,.99)){
      if(side==='front'&&abs(x-o.doorAt.a)<o.doorAt.w/2+.41)continue;
      const [a,,b]=villageAt(W,x,0,o.T/2+rnd(.11,.23)),y=ground(a,b);
      villageWeeds([a,y-.036,b],rnd(.63,1.36));
      if(rnd()<.41)skip(9); // Keeps the weeds after it where they are.
    }
  }
}
// A slate hood on brackets over the baker's door, with a bench under the window.
function villagePorch(o,W,lod){
  const d=o.doorAt,w=d.w+.9,y=d.y1+.25,out=.85,c=o.frameColour;
  const a0=d.a-w/2,a1=d.a+w/2;
  const A=villageAt(W,a0,y+.45,o.T/2),B=villageAt(W,a1,y+.45,o.T/2),C=villageAt(W,a1,y,o.T/2+out),D=villageAt(W,a0,y,o.T/2+out);
  villageSlab(D,C,B,A,.06,villageColours.slate(),SLATE,w,out);
  villageSnowOn(...[D,C,B,A].map(p=>add(p,[0,.004,0])),.09,{step:lod?.7:.28,lip:.035,seat:true,bare:.2});
  aside(seed,()=>{
    // The two supports coincide with the gateposts in villageShutWorld.
    for(const s of [-1,1]){
      const x=d.a+s*(w/2-.08),k=o.T/2+.75;
      villageBlock(W,x,1.214,k,.088,2.41,.088,c);
      villageBlock(W,x,.068,k,.164,.313,.164,tint(0x6d6459),ROCK);
      if(!lod)for(const h of [.268,2.301,2.396])
        villageBlock(W,x,h,k,.139,.047,.142,mul(c,.79));
    }
    if(!lod)beam(add(D,[0,-.053,0]),add(C,[0,-.053,0]),.067,.047,c);
  });
  for(const e of [-1,1]){
    villageMember(W,d.a+e*(w/2-.08),y-.55,d.a+e*(w/2-.08),y+.42,.1,.1,o.T/2,c);
    beam(villageAt(W,d.a+e*(w/2-.08),y-.5,o.T/2+.05),villageAt(W,d.a+e*(w/2-.08),y+.02,o.T/2+out-.06),.08,.08,c,WOOD);
    if(lod===0)beam(villageAt(W,d.a+e*(w/2-.08),y+.02,o.T/2),villageAt(W,d.a+e*(w/2-.08),y+.02,o.T/2+out),.1,.08,c,WOOD);
  }
}
// A boarded woodshed against the carter's east gable, open on the front, stacked with logs.
function villageLeanTo(o,lod){
  const hw=o.w/2,x0=hw,x1=hw+2.4,z0=-o.d/2+.2,z1=o.d/2-.4,yHi=2.6,yLo=1.9,c=villageColours.board();
  const Wb={o:[0,0,z0],u:X,n:[0,0,-1]},We={o:[x1,0,0],u:Z,n:X};
  const ground=villageGroundAt(o.x,o.z,o.ground,o.turn);
  const base=min(-.1,ground(x1,z0)-.125,ground(x1,z1)-.125),edge=yLo+.035;
  villagePlate(Wb,[[x0,base],[x1,base],[x1,edge],[x0,yHi+.016]],.04,-.04,c,WOOD);
  villagePlate(We,[[z0,base],[z1-.6,base],[z1-.6,edge],[z0,edge]],.04,-.04,c,WOOD);
  post(x1-.06,(edge+base)/2,z1-.05,.12,edge-base,.12,mul(c,.8),WOOD);
  villageSlab([x0,yHi+.05,z1+.25],[x1+.25,yLo,z1+.25],[x1+.25,yLo,z0-.2],[x0,yHi+.05,z0-.2],.04,villageColours.shingle(),SHINGLE);
  villageSnowOn([x1+.25,yLo+.004,z0-.17],[x1+.25,yLo+.004,z1+.22],[x0,yHi+.054,z1+.22],[x0,yHi+.054,z0-.17],.13,{step:lod?.9:.42,seat:true,bare:.35});
  if(lod)return;
  // The stack: split logs end on, in rows, under the roof.
  const bark=tint(0x3e352d),heart=tint(0x7a6650);
  // Space the six-sided billets so their flats rest on the row below.
  // Their cut faces use the actual end and direction of each length.
  for(let row=0;row<9;row++)for(let i=0;i<16;i++){
    const y=.182+row*.17,z=z0+.26+i*.204+(row%2)*.091+rnd(-.004,.004);
    const r=rnd(.1,.102),x=x0+.053+rnd(-.035,.04);
    const a=[x,y,z],b=[x+rnd(1.52,1.72),y+rnd(-.001,.001),z+rnd(-.003,.003)];
    villageWithout(q=>q[0][1][1]+q[1][1][1]+q[2][1][1]<-.6,()=>tube(a,b,r,r,mul(bark,rnd(.8,1.2)),BARK,6));
    villageDisc(b,r,6,mul(heart,rnd(.7,1.1)),WOOD,norm(sub(b,a)));
  }
  aside(seed,()=>{
    for(const x of [x0+.22,x0+1.45]){
      box(x,-.086,z0+1.8,.122,.37,3.55,mul(c,.69),WOOD);
      for(const z of [z0+.106,z0+3.567])post(x,.82,z,.09,1.84,.099,c,WOOD);
    }
    // A ledger at the wall and knee braces beneath the open end.
    box(x0+.069,2.52,(z0+z1)/2,.141,.189,z1-z0,c,WOOD);
    beam([x0,2.512,z1-.049],[x1,1.856,z1-.049],.127,.12,c);
    beam([x1-.06,1.43,z1-.05],[x1-.6,2.017,z1-.05],.088,.078,c);
    beam([x1-.06,1.494,z1-.05],[x1-.06,1.861,z1-.576],.085,.079,c);
  });
  // A chopping block with the axe left in it.
  const cb=[x1+.8,ground(x1+.8,z1+.6)-.032,z1+.6];
  tube(cb,add(cb,[0,.5,0]),.24,.22,tint(0x4a4038),BARK,9,true);
  beam(add(cb,[0,.52,0]),add(cb,[.42,.86,.08]),.035,.03,tint(0x5d4a36),WOOD);
  box(cb[0]+.02,cb[1]+.524,cb[2],.16,.108,.032,tint(0x2a2a2c),IRON);
  for(let i=0;i<14;i++){const x=cb[0]+rnd(-.9,.9),z=cb[2]+rnd(-.7,.7);box(x,ground(x,z)+.007,z,rnd(.05,.18),.02,rnd(.02,.05),tint(0x6e5c48),WOOD)}
}
// An open-fronted cart shed east of the mill house, with a hay wagon backed into it.
function villageCartShed(o,lod){
  const hw=o.w/2,x0=hw,x1=hw+3.6,z0=-o.d/2+.1,z1=o.d/2-.3,h=2.7,c=tint(0x3a332c);
  const Wb={o:[0,0,z0],u:X,n:[0,0,-1]},We={o:[x1,0,0],u:Z,n:X};
  villagePlate(Wb,[[x0,-.1],[x1,-.1],[x1,h],[x0,h]],.05,-.05,mul(villageColours.stone(),.95),ROCK);
  villagePlate(We,[[z0,-.1],[z1,-.1],[z1,h],[z0,h]],.25,-.25,mul(villageColours.stone(),.95),ROCK);
  post(x1-.12,h/2,z1+.05,.2,h,.2,c,WOOD);
  beam([x0,h+.05,z1+.05],[x1,h+.05,z1+.05],.22,.18,c,WOOD);
  const zr=(z0+z1)/2,R=h+1.1;
  villageSlab([x0,h,z1+.45],[x1+.3,h,z1+.45],[x1+.3,R,zr],[x0,R,zr],.05,villageColours.slate(),SLATE);
  villageSlab([x1+.3,h,z0-.35],[x0,h,z0-.35],[x0,R,zr],[x1+.3,R,zr],.05,villageColours.slate(),SLATE);
  const back=h+.35*(R-h)/(zr-z0+.35)-.04,front=h+.45*(R-h)/(z1+.45-zr)-.04;
  villagePlate({o:[x1,0,0],u:Z,n:X},[[z0,h],[z1,h],[z1,front],[zr,R-.045],[z0,back]],.25,-.25,mul(villageColours.stone(),.95),ROCK);
  aside(seed,()=>{
    box((x1+x0)/2,(h+back)/2,z0,x1-x0,back-h,.112,c,WOOD);
    tube([x0,R,zr],[x1+.32,R,zr],.094,.094,tint(0x393732),SLATE,6,true);
    for(const z of [z1+.45,z0-.35])villageSnowOn([x0,h+.005,z],[x1+.27,h+.005,z],[x1+.27,R+.005,zr],[x0,R+.005,zr],.13,{step:lod?.9:.45,seat:true,bare:.4});
    if(lod)return;
    for(const x of [x0+.115,x0+1.26,x1-1.26,x1-.127]){
      beam([x,h+.009,z0-.114],[x,R-.065,zr],.134,.088,c);
      beam([x,h+.009,z1+.219],[x,R-.065,zr],.134,.088,c);
    }
    for(const [x,s] of [[x0,1],[x1-.118,-1]])beam([x,2.104,z1+.05],[x+s*.711,h,z1+.05],.111,.125,c);
  });
  if(lod===0){
    const g=villageFrame(x0+1.8,zr+.15,0,.04);
    const ground=villageGroundAt(o.x,o.z,o.ground,o.turn);
    villageIn(g,()=>villageWagon((x,z)=>{
      const [a,,b]=g.p(x,0,z);
      return ground(a,b);
    }));
  }
}
// The things about a shut house: a water butt under the downpipe, a bench, a broom.
function villageHouseClutter(o){
  const hw=o.w/2,hd=o.d/2;
  villageBarrel([hw-.32,0,-hd-.5],.36,.9,true);
  if(rnd()<.6){
    const d=o.doorAt,a=d.a+(d.a>0?-1:1)*(d.w/2+.95);
    villageIn(villageFrame(a,hd+.42,0,0),()=>villageBench(1.3));
  }
  const d=o.doorAt,bx=d.a+(o.lantern||1)*-(d.w/2+.25);
  beam([bx,.02,hd+.1],[bx+.05,1.25,hd+.05],.03,.03,tint(0x5b4a38),WOOD);
  tube([bx-.02,.02,hd+.12],[bx-.08,.3,hd+.14],.09,.03,tint(0x6b5a40),GRASS,5);
}

// ---- Furniture and small things, each built about its own floor point facing +z.
const villageWood={
  oak:()=>mul(tint(0x5a4632),rnd(.85,1.15)),dark:()=>mul(tint(0x3a2c22),rnd(.85,1.15)),
  pine:()=>mul(tint(0x7a6448),rnd(.85,1.15)),scrubbed:()=>mul(tint(0x9a8a70),rnd(.9,1.1))
};
function villageTable(len,wid,h,top,legs){
  box(0,h-.02,0,len,.04,wid,top,WOOD);
  for(const sx of [-1,1])for(const sz of [-1,1])post(sx*(len/2-.08),(h-.04)/2,sz*(wid/2-.08),.065,h-.04,.065,legs,WOOD);
  for(const sz of [-1,1])box(0,h-.11,sz*(wid/2-.08),len-.2,.1,.025,legs,WOOD);
  for(const sx of [-1,1])box(sx*(len/2-.08),h-.11,0,.025,.1,wid-.2,legs,WOOD);
}
function villageChair(col,back=true){
  box(0,.44,0,.42,.035,.4,col,WOOD);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const tall=back&&sz<0;
    post(sx*.18,tall?.47:.22,sz*.17,.035,tall?.94:.44,.035,col,WOOD);
  }
  // The stretchers and back rails end inside the legs.
  for(const sx of [-1,1])box(sx*.18,.16,0,.02,.02,.34,col,WOOD,JOINT.w0|JOINT.w1);
  if(back)for(const y of [.62,.76,.88])box(0,y,-.17,.34,y>.8?.07:.04,.02,col,WOOD,JOINT.ends);
}
function villageBench(len,col=villageWood.oak()){
  box(0,.44,0,len,.05,.3,col,WOOD);
  for(const sx of [-1,1]){box(sx*(len/2-.12),.218,0,.05,.334,.26,col,WOOD);box(sx*(len/2-.12),.03,0,.07,.06,.3,col,WOOD)}
  box(0,.18,0,len-.24,.05,.045,col,WOOD);
  aside(seed,()=>{
    for(const s of [-1,1]){
      const x=s*(len/2-.12);
      beam([x,.17,0],[x-s*.19,.416,0],.047,.044,mul(col,.84));
      box(x,.397,0,.092,.046,.277,mul(col,.91),WOOD);
    }
  });
}
const villageCrock=()=>mul(tint(pick([0xd8d2c4,0xc9c3b2,0xb8c0c8,0xd0c8a8])),rnd(.85,1.05));
function villagePlateAt(p,r=.12,pewter){
  // The shallow foot stands on the table. The pale set in the cottage
  // has the same blue slip as the plates on the rack.
  lathe(p,[[r*.6,0],[r,.022],[r*.94,.024],[r*.62,.012],[0,.011]],12,pewter||villageCrock(),GLASS);
  if(!pewter)lathe(p,[[r*.913,.024],[r*.852,.022]],12,tint(0x354566),GLASS);
}
function villageCup(p,col=villageCrock()){
  lathe(p,[[0,0],[.03,0],[.04,.05],[.042,.075],[.037,.075],[0,.012]],8,col,GLASS);
  wire([add(p,[.04,.02,0]),add(p,[.065,.035,0]),add(p,[.04,.06,0])],.006,col,GLASS,4);
}
function villageJug(p,h=.24,col=villageCrock()){
  lathe(p,[[0,0],[.06*h/.24,0],[.085*h/.24,h*.35],[.06*h/.24,h*.8],[.055*h/.24,h],[.04*h/.24,h],[0,h*.2]],9,col,GLASS);
  wire([add(p,[.065*h/.24,h*.85,0]),add(p,[.12*h/.24,h*.6,0]),add(p,[.075*h/.24,h*.3,0])],.009,col,GLASS,4);
}
// A candle in a holder; returns where its flame burns. lit candles glow.
function villageCandle(p,lit=true,tall=.16,girth=1){
  const brass=tint(0x8a6a32);
  lathe(p,[[0,0],[.06,0],[.06,.01],[.014,.02],[.012,.05],[.025,.06],[.02,.07],[0,.07]],8,brass,BRASS);
  tube(add(p,[0,.07,0]),add(p,[0,.07+tall,0]),.012*girth,.011*girth,tint(0xd8cfb8),PLASTER,6,true);
  const f=add(p,[0,.09+tall,0]);
  if(lit){
    lump(f,[.008*girth,.022,.008*girth],tint(0xffc070,1.8),LAMP,5,3,0);
    lump(add(f,[0,-.01,0]),[.018*girth,.03,.018*girth],tint(0xff9a40,.5),LAMP,5,3,0);
  }
  else tube(add(f,[0,-.02,0]),add(f,[0,-.005,0]),.002,.002,tint(0x111111),CHAR,3);
  return f;
}
// An oil lamp: a brass font, a glowing chimney and a pale shade.
function villageOilLamp(p){
  lathe(p,[[0,0],[.08,0],[.08,.02],[.03,.05],[.025,.14],[.07,.2],[.07,.24],[.03,.27],[0,.27]],10,tint(0x8a6a30),BRASS);
  lathe(add(p,[0,.27,0]),[[.03,0],[.045,.05],[.03,.13],[.028,.16],[0,.16]],8,tint(0xffbd7a,1.5),LAMP);
  lathe(add(p,[0,.36,0]),[[.038,0],[.089,.006],[.121,.036],[.13,.062],[.117,.095],[.067,.12],[.038,.12]],14,tint(0xe8d8b8,.46),LAMP);
  // An opal shade held by a gallery, with the glass chimney visible
  // through its neck. Keep the warm light at the original flame.
  aside(seed,()=>{
    const bronze=tint(0x805325),iron=tint(0x3a2b20);
    lathe(p,[[.071,.235],[.074,.248],[.044,.259],[.046,.276],[.053,.28],[.053,.29],[.034,.29]],10,bronze,BRASS);
    lathe(p,[[.065,.353],[.094,.358],[.095,.37],[.088,.374]],14,bronze,BRASS);
    lathe(p,[[.063,.472],[.07,.479],[.066,.486],[.032,.486],[.032,.54],[.038,.547],[.027,.548]],12,iron,IRON);
    villageDisc(add(p,[0,.54,0]),.028,10,tint(0x140d0b),IRON);
    for(let i=0;i<4;i++){
      const d=dir(i*PI/2);
      tube(at(add(p,[0,.285,0]),d,.048),at(add(p,[0,.365,0]),d,.078),.005,.004,bronze,BRASS,4);
    }
    tube(add(p,[.052,.232,0]),add(p,[.091,.242,0]),.014,.013,bronze,BRASS,6,true);
  });
  return add(p,[0,.34,0]);
}
function villageRug(len,wid,cols,mat=CLOTH){
  const bands=7;
  for(let i=0;i<bands;i++){
    const x0=-len/2+len*i/bands,x1=x0+len/bands;
    box((x0+x1)/2,.006,0,x1-x0,.012,wid,mul(pick(cols),rnd(.75,1.1)),mat);
  }
}
function villageChest(len,wid,h,col){
  box(0,h/2,0,len,h,wid,col,WOOD);
  box(0,h+.03,0,len+.04,.06,wid+.04,mul(col,1.05),WOOD);
  for(const x of [-len/2+.12,len/2-.12])box(x,h/2+.03,0,.05,h+.08,wid+.05,tint(0x1e1d1c),IRON);
  box(0,h-.047,wid/2+.012,.08,.123,.027,tint(0x6a5530),BRASS);
  aside(seed,()=>{
    box(0,h+.012,wid/2+.029,.033,.096,.012,agedGold,BRASS);
    tube([0,h-.061,wid/2+.025],[0,h-.061,wid/2+.038],.014,.011,tint(0x241811),IRON,6,true);
    for(const x of [-len/2+.12,len/2-.12])for(const y of [.052,h-.05])
      tube([x,y,wid/2+.022],[x,y,wid/2+.033],.012,.008,agedGold,BRASS,5,true);
  });
}
// The four beds upstairs. Each spends nine numbers of the room's own
// sequence, so the props round them stay where they are.
function villageBed(len,wid,col,quilt,patchwork=false){
  aside(seed,()=>villageBedFrame(len,wid,col,quilt,patchwork));
  skip(9);
}
function villageBedFrame(len,wid,col,quilt,patchwork){
  const h=.42;
  for(const sx of [-1,1]){
    post(sx*(wid/2-.03),.5,-len/2+.03,.06,1,.06,col,WOOD);
    post(sx*(wid/2-.03),.35,len/2-.03,.06,.7,.06,col,WOOD);
    box(sx*(wid/2-.03),h-.1,0,.04,.16,len-.06,col,WOOD);
    for(const s of [-1,1])lathe([sx*(wid/2-.03),s<0?1:.7,s*(len/2-.03)],
      [[.034,0],[.02,.012],[.033,.043],[.024,.067],[0,.08]],7,agedGold,BRASS);
  }
  box(0,.68,-len/2+.03,wid-.06,.5,.035,col,WOOD);
  box(0,.5,len/2-.03,wid-.06,.3,.035,col,WOOD);
  box(0,h+.08,0,wid-.08,.18,len-.1,tint(0x8f8676),CLOTH);
  for(const sx of wid>1.1?[-1,1]:[0])lump([sx*(wid/4),h+.24,-len/2+.3],[wid>1.1?.28:.32,.07,.17],tint(0xb8b0a0),CLOTH,8,4,.05);
  // The quilt, its top turned back, hanging over the sides in folds.
  const z0=-len/2+.45,z1=len/2-.065,x=wid/2,y=h+.215;
  box(0,y-.025,(z0+z1)/2,wid,.05,z1-z0,quilt,CLOTH);
  box(0,y+.012,z0+.09,wid,.027,.18,tint(0xc8c0b0),CLOTH);
  if(!patchwork)face([-x,y+.002,z1],[x,y+.002,z1],[x,y+.002,z0+.18],[-x,y+.002,z0+.18],Y,quilt,BROCADE);
  for(const s of [-1,1])for(let i=0;i<16;i++){
    const edge=(j,f)=>[s*(x+f*(j%2?.045:.007)),y-.018-f*(.31+.025*sin(j*1.23)),mix(z0,z1,j/16)];
    villageQuad(edge(i,0),edge(i+1,0),edge(i+1,1),edge(i,1),mul(quilt,i%2?.85:1),CLOTH,.09,.32);
  }
}
// Shelves on a wall with crocks, jars and tins; the wall is at -z.
function villageShelves(len,levels,col,goods=true){
  for(const y of levels){
    box(0,y,.12,len,.03,.24,col,WOOD);
    if(goods)for(let x=-len/2+.12;x<len/2-.08;x+=rnd(.13,.3)){
      const kind=rnd(),c=kind<.4?villageCrock():kind<.7?mul(tint(0x6a4a30),rnd(.7,1.2)):tint(0x3a3c3e);
      if(kind<.7){
        // Scale each vessel as a whole to keep the shoulder below the
        // rolled lip, including the shortest pots on the dresser.
        const wide=rnd(.841,1.039),tall=rnd(.775,1.183);
        const shape=kind<.4?[[.045,0],[.059,.098],[.043,.123],[.041,.15],[.05,.155],[.047,.164],[.031,.164],[.026,.122],[0,.12]]:
          [[.042,0],[.061,.055],[.057,.114],[.036,.141],[.046,.15],[.045,.164],[0,.164]];
        lathe([x,y+.015,.12],shape.map(([r,h])=>[r*wide,h*tall]),7,c,kind<.4?GLASS:ROCK);
        skip(8);
      }else{
        box(x,y+.08,.12,.1,.13,.1,c,IRON);
        aside(seed,()=>box(x,y+.143,.12,.108,.013,.109,tint(0x82634c),BRASS));
      }
    }
  }
  for(const x of [-len/2+.1,len/2-.1])for(const y of levels)box(x,y-.07,.03,.03,.13,.06,col,WOOD);
}
// A kitchen dresser: a cupboard below, a plate rack above.
function villageDresser(len,col){
  box(0,.42,0,len,.84,.48,col,WOOD);
  box(0,.86,.02,len+.06,.04,.54,mul(col,1.08),WOOD);
  for(let i=0;i<3;i++){
    const x=-len/2+len*(i+.5)/3;
    box(x,.73,.245,len/3-.06,.16,.02,mul(col,.92),WOOD);
    box(x,.73,.26,.08,.02,.02,tint(0x6a5530),BRASS);
  }
  for(const x of [-len/4,len/4])box(x,.32,.245,len/2-.08,.5,.02,mul(col,.95),WOOD);
  box(0,1.45,-.17,len,1.15,.04,mul(col,.85),WOOD);
  for(const sx of [-1,1])box(sx*(len/2-.02),1.45,-.04,.04,1.15,.22,col,WOOD);
  box(0,2.04,-.05,len+.1,.08,.32,col,WOOD);
  for(const y of [1.3,1.66]){
    box(0,y,-.07,len-.04,.025,.22,col,WOOD);
    box(0,y+.05,.03,len-.04,.02,.01,col,WOOD);
    const count=Math.ceil((len-.24)/.22),step=(len-.1)/count;
    for(let i=0;i<count;i++)villagePlateUpright([(i-(count-1)/2)*step,y+.012,-.15],min(step*.482,rnd(.08,.11)));
  }
  // The hooks pass through the cup handles. Leave space between the
  // china and the backing board when viewed from down the kitchen.
  for(let x=-len/2+.12;x<len/2-.05;x+=.2){
    box(x+.049,1.069,-.101,.011,.011,.113,tint(0x6a5530),BRASS);
    villageCup([x,1.024,-.077]);
    aside(seed,()=>tube([x+.049,1.064,-.048],[x+.049,1.097,-.048],.006,.006,agedGold,BRASS,4,true));
  }
}
function villagePlateUpright(p,r){
  // p is the junction of shelf and backing. Rest the lip on both,
  // with an unglazed foot and a fine blue line inside the glaze.
  const c=villageCrock(),tilt=.228,z=p[2]+r*sin(tilt)-.012,y=p[1]+r*cos(tilt)-.004;
  villageIn(villageTilt(p[0],y,z,0,PI/2-tilt),()=>{
    villageWithout(q=>q[0][1][1]<-.2,()=>lathe([0,0,0],[[0,-.005],[r*.61,-.005],[r,.013],[r*.75,.014],[0,.004]],12,c,GLASS));
    lathe([0,0,0],[[r*.951,.014],[r*.883,.015]],12,mul(tint(0x32496d),.9),GLASS);
  });
}
function villageBarrel(p,r,h,ice=false){
  const c=tint(0x4d3e30),band=tint(0x1f1e1d);
  const top=ice?[[r*.81,h],[r*.81,h-.06]]:[[0,h]];
  lathe(p,[[r*.86,0],[r,h*.5],[r*.86,h],...top],11,mul(c,rnd(.85,1.1)),WOOD);
  // Sit both edges of each hoop against the bulge of the staves.
  for(const y of [.12,.88]){
    const span=min(.024,h*.059),girth=d=>r*(1-.28*abs(y+d/h-.5));
    lathe(at(p,Y,h*y),[[girth(-span),-span],[girth(0)+.008,0],[girth(span),span]],11,band,IRON);
  }
  if(ice){villageDisc(add(p,[0,h-.04,0]),r*.84,11,tint(0x1a2028),ICE)}
}
// A ladder-backed settle by a fire.
function villageSettle(len,col){
  // Seat and back fit between the end boards, without coplanar end
  // grain or the seat edge showing through the carved panels.
  const span=len-.08;
  box(0,.44,.02,span,.05,.38,col,WOOD);
  box(0,.95,-.19,span,1.1,.04,col,WOOD);
  for(const sx of [-1,1]){
    const x=sx*(len/2-.02);
    post(x,.75,0,.04,1.5,.44,col);
    block([x,1.45,.06],[0,0,.5],[0,.05,0],[.05,0,0],col,WOOD);
  }
  box(0,.1,.18,span,.2,.03,col,WOOD);
  // Its back is framed and panelled, for it stands out in the room.
  aside(farSeed('village/settle'),()=>{
    const W={o:[0,0,-.21],u:X,n:[0,0,-1]},rail=mul(col,1.5);
    for(const x of [-.5,-1/6,1/6,.5])villageBlock(W,x*(len-.12),.95,.014,.07,1.08,.034,rail);
    for(const y of [.46,1.02,1.45])villageBlock(W,0,y,.011,len-.14,.085,.024,mul(rail,.92));
  });
}
// A long-case clock against a wall at -z, stopped.
function villageClock(col){
  box(0,.2,0,.5,.4,.3,col,WOOD);
  box(0,1.05,0,.36,1.3,.24,col,WOOD);
  box(0,1.95,0,.48,.5,.3,col,WOOD);
  box(0,2.25,0,.52,.1,.33,mul(col,1.1),WOOD);
  farStoppedDial([0,1.95,.162],Z,.17);
  box(0,1.1,.121,.18,.63,.01,tint(0x1a1514),WOOD);
  box(0,1.19,.129,.009,.45,.006,agedGold,BRASS);
  tube([0,.965,.122],[0,.965,.145],.068,.058,agedGold,BRASS,12,true);
  villageDisc([0,.965,.146],.037,12,claret,GARNET,Z);
  aside(seed,()=>{
    const oak=mul(col,1.35),bronze=tint(0x926a39);
    // A stepped bonnet and a proud brass fillet frame the dial. End
    // the side pilasters outside the bezel, including at three and nine.
    for(const [h,w,d] of [[.047,.541,.33],[.413,.47,.323],[1.676,.45,.308],[2.197,.512,.327]])
      box(0,h,0,w,.047,d,oak,WOOD);
    for(const s of [-1,1]){
      const x=s*.217;
      post(x,1.947,.153,.031,.458,.033,oak);
      for(const y of [1.743,2.149])box(x,y,.157,.041,.047,.046,bronze,BRASS);
      post(s*.108,1.1,.126,.028,.682,.024,oak);
      box(0,1.1+s*.331,.126,.199,.02,.027,oak);
      box(s*.149,1.06,.12,.014,1.166,.015,bronze,BRASS);
      lathe([s*.183,2.299,0],[[.031,0],[.02,.03],[.032,.063],[0,.108]],7,bronze,BRASS);
    }
    // A pivot and hinge for the long door.
    tube([.141,1.079,.12],[.141,1.079,.155],.019,.013,agedGold,BRASS,7,true);
    for(const y of [.636,1.447])box(-.157,y,.134,.051,.039,.012,agedGold,BRASS);
    const w={o:[0,0,0],u:X,n:Z};
    villagePlate(w,[[-.21,2.294],[.21,2.294],[.12,2.376],[0,2.416],[-.12,2.376]],.14,-.127,oak,WOOD);
    villageDisc([0,2.341,.141],.039,8,bronze,BRASS,Z);
  });
}

// ---- A straight flight of stairs. Its foot is at x = xb and it climbs toward dir (+1 or
// -1 along x) between z0 and z1, n risers of r from y0, each going g. open is the z of its
// open side, which gets a handrail and balusters. The newels stand on
// the stringer. Each spindle is mortised into a tread and meets the
// underside of the actual sloping rail (not an offset parallel line).
function villageStairs(xb,dir,z0,z1,y0,n,r,g,col,open){
  const w=z1-z0,zm=(z0+z1)/2,top=y0+n*r,xe=xb+dir*g*(n-1);
  for(let k=0;k<n-1;k++){
    const x=xb+dir*g*(k+.5),y=y0+(k+1)*r;
    // House each tread in its stringers. Stop the riser beneath the
    // walking face instead of exposing end grain through the tread.
    box(x-dir*.015,y-.018,zm,g+.03,.036,w-.016,mul(col,rnd(.9,1.1)),WOOD);
    box(xb+dir*g*k,y0+(k+.5)*r-.012,zm,.022,r-.024,w-.02,mul(col,.85),WOOD);
  }
  box(xb+dir*g*(n-1),y0+(n-.5)*r-.012,zm,.022,r-.024,w-.02,mul(col,.85),WOOD);
  for(const z of [z0+.02,z1-.02])beam([xb-dir*.02,y0+.1,z],[xb+dir*(g*(n-1)+.08),top-.05,z],.3,.04,mul(col,.8),WOOD);
  if(open===null)return;
  const z=open>zm?z1-.057:z0+.057,foot=xb-dir*.04;
  const base=y0+1.02,head=top+.9;
  const rail=x=>mix(base,head,(x-foot)/(xe-foot));
  post(foot,y0+.55,z,.09,1.1,.09,mul(col,.9),WOOD);
  lathe([foot,y0+1.1,z],[[.05,0],[.06,.04],[0,.08]],8,mul(col,.9),WOOD);
  beam([foot,base,z],[xe,head,z],.06,.065,mul(col,.95),WOOD);
  for(let k=0;k<n-1;k++)for(const f of [.3,.75]){
    const x=xb+dir*g*(k+f),y=y0+(k+1)*r;
    tube([x,y-.009,z],[x,rail(x),z],.016,.016,mul(col,.9),WOOD,5);
  }
  aside(seed,()=>{
    // Capped oak handrail, brass collars and a return into the landing
    // post. Keep the grip and the spindles clear of the floor trimmer.
    const oak=mul(col,.54),brass=tint(0x94663c);
    beam([foot,base+.043,z],[xe,head+.043,z],.022,.08,oak);
    box(xe,head,z+(open>zm?.025:-.025),.094,.125,.125,oak);
    for(const y of [.16,.928,1.078])box(foot,y0+y,z,.103,.039,.103,y===.928?brass:oak,y===.928?BRASS:WOOD);
    for(let k=0;k<n-1;k++){
      const y=y0+(k+1)*r;
      box(xb+dir*(g*k-.027),y-.02,zm,.02,.031,w-.005,oak);
      for(const f of [.3,.75]){
        const x=xb+dir*g*(k+f);
        box(x,y+.043,z,.038,.088,.038,oak);
        box(x,rail(x)-.108,z,.038,.056,.038,oak);
      }
    }
  });
}
// A balustrade along a floor's edge from [ax, az] to [bx, bz] at y.
function villageRail(ax,az,bx,bz,y,col,returning=false){
  const n=floor(hypot(bx-ax,bz-az)/.13);
  beam([ax,y+.9,az],[bx,y+.9,bz],.06,.06,col,WOOD);
  beam([ax,y+.05,az],[bx,y+.05,bz],.05,.05,col,WOOD);
  for(let i=1;i<n;i++){const t=i/n,x=mix(ax,bx,t),z=mix(az,bz,t);tube([x,y+.07,z],[x,y+.88,z],.016,.016,col,WOOD,5)}
  skip(4); // The end spindles are inside the newel posts.
  if(returning)skip(2);else post(ax,y+.5,az,.08,1,.08,col,WOOD);
  post(bx,y+.5,bz,.08,1,.08,col,WOOD);
  aside(seed,()=>{
    for(const [x,z] of returning?[[bx,bz]]:[[ax,az],[bx,bz]]){
      box(x,y+.986,z,.096,.036,.096,mul(col,.73));
      lathe([x,y+1.004,z],[[.047,0],[.038,.021],[0,.041]],6,agedGold,BRASS);
    }
  });
}
// Board floors: boards along x from x0 to x1 between z0 and z1, their tops at y, with
// any holes [x0, x1, z0, z1] left out.
function villageBoards(x0,x1,z0,z1,y,col,holes=[],across=false){
  const width=rnd(.15,.2);
  if(across){
    for(let x=x0;x<x1-.01;x+=width){
      const b=min(x1,x+width-.004),xm=(x+b)/2;
      let spans=[[z0,z1]];
      for(const h of holes)if(xm>h[0]&&xm<h[1])spans=spans.flatMap(([s,e])=>[[s,min(e,h[2])],[max(s,h[3]),e]]).filter(([s,e])=>e-s>.02);
      // Turn the grain with the boards across the hall and belfry.
      for(const [s,e] of spans)
        block([xm,y-.014,(s+e)/2],[0,0,e-s],[0,.028,0],[b-x,0,0],mul(col,rnd(.82,1.15)),WOOD);
    }
    return;
  }
  for(let z=z0;z<z1-.01;z+=width){
    const b=min(z1,z+width-.004),zm=(z+b)/2;
    let spans=[[x0,x1]];
    for(const h of holes)if(zm>h[2]&&zm<h[3])spans=spans.flatMap(([s,e])=>[[s,min(e,h[0])],[max(s,h[1]),e]]).filter(([s,e])=>e-s>.02);
    for(const [s,e] of spans){
      // Boards end on a joist now and then, so their joints step along the floor.
      let a=s;
      while(a<e-.02){const l=min(e-a,rnd(1.6,3.4));box(a+l/2,y-.014,zm,l-.004,.028,b-z,mul(col,rnd(.82,1.15)),WOOD);a+=l}
    }
  }
}
// Flagstones over a floor, tops at y.
function villageFlags(x0,x1,z0,z1,y,col){
  for(let z=z0;z<z1-.05;){
    const d=min(z1-z,rnd(.45,.7));
    const first=x0+rnd(0,.3)*(z>z0?1:0);
    for(let x=first;x<x1-.05;){
      const l=min(x1-x,rnd(.45,.85));
      const a=x===first?x0:x,b=x+l>x1-.05?x1:x+l;
      // Only its top shows, and an edge where the floor stops.
      const h=y+rnd(-.004,.004),c=mul(col,rnd(.8,1.15)),u=rnd(0,8),v=rnd(0,8),edge=(on,k)=>on?k:.006,A=a+edge(a===x0,-.004),B=b-edge(b===x1,-.004),C=z+edge(z===z0,-.004),D=z+d-edge(z+d>z1-.05,-.004);
      face([A,h,C],[B,h,C],[B,h,D],[A,h,D],Y,c,ROCK,B-A,D-C,u,v+3);
      for(const [p,q,n,on] of [[[A,C],[A,D],[-1,0,0],a===x0],[[B,C],[B,D],X,b===x1],[[A,C],[B,C],[0,0,-1],z===z0],[[A,D],[B,D],Z,z+d>z1-.05]])
        if(on)face([p[0],h-.06,p[1]],[q[0],h-.06,q[1]],[q[0],h,q[1]],[p[0],h,p[1]],n,c,ROCK,hypot(q[0]-p[0],q[1]-p[1]),.06,u,v);
      x+=l;
    }
    z+=d;
  }
  box((x0+x1)/2,y-.05,(z0+z1)/2,x1-x0,.04,z1-z0,tint(0x1a1816),ROCK);
}
// Upright boards round the foot of a room up to y1, with a skirting and a rail, along
// [x0, z0, x1, z1, nx, nz], the wall's two ends and which way it faces. They stop at the doors
// and dip under the windows.
function villageWainscot(o,segments,y1,col){
  const W=villageWalls(o),y0=o.F0,trim=mul(col,.75);
  segments.forEach(([x0,z0,x1,z1,nx,nz],j)=>{
    const l=hypot(x1-x0,z1-z0),n=[nx,0,nz],S={o:[x0,0,z0],u:[(x1-x0)/l,0,(z1-z0)/l],n},at=(a,y)=>villageAt(S,a,y,.012);
    const cuts=o.openings.filter(p=>dot(W[p.wall].n,n)<-.9&&p.y0<y1+.07).map(p=>{const a=dot(sub(villageAt(W[p.wall],p.a,0,0),S.o),S.u);return [a-p.w/2-.05,a+p.w/2+.05,p.door?0:p.y0-.07]});
    for(let a=0,i=0;a<l-.02;i++){
      const b=l-a<.2?l:a+.12+.05*farHash(i,j*7+3),t=min(y1,...cuts.filter(c=>a<c[1]&&b>c[0]).map(c=>c[2]));
      if(t>y0+.12)face(at(a+.003,y0),at(a+.003,t),at(b-.003,t),at(b-.003,y0),n,mul(col,.78+.4*farHash(i*3+1,j)),WOOD,t-y0,b-a,8*farHash(i,j+5),8*farHash(j,i));
      a=b;
    }
    const clear=k=>cuts.filter(c=>c[2]<k).reduce((q,c)=>q.flatMap(([a,b])=>[[a,min(b,c[0])],[max(a,c[1]),b]]).filter(([a,b])=>b-a>.03),[[0,l]]);
    for(const [a,b] of clear(y1))villageBlock(S,(a+b)/2,y1+.012,.021,b-a,.045,.042,trim);
    for(const [a,b] of clear(y0+.1))villageBlock(S,(a+b)/2,y0+.055,.0165,b-a,.11,.021,trim);
  });
}
// Skirting round a room's inner faces, broken at doors: segments [[ax, az, bx, bz, nx, nz]].
function villageSkirting(segs,y,col){
  for(const [ax,az,bx,bz,nx,nz] of segs)beam([ax+nx*.012,y+.08,az+nz*.012],[bx+nx*.012,y+.08,bz+nz*.012],.16,.024,col,WOOD);
}
// A black iron range in a chimney recess, facing +z: oven, fire and boiler, a kettle on top.
function villageRange(lod){
  const iron=tint(0x1a1918),hob=tint(0x222120);
  // A true recess behind the grate. The coals used to be buried
  // almost wholly in the solid front of the range.
  aside(seed,()=>wallWithOpening([0,.42,0],X,Z,1.2,.84,.5,[[0,.08,.32,.28]],iron,IRON));
  skip(2);
  box(0,.86,0,1.26,.04,.54,hob,IRON);
  box(-.38,.45,.255,.36,.38,.02,mul(iron,1.2),IRON);
  box(.38,.45,.255,.32,.38,.02,mul(iron,1.2),IRON);
  for(const x of [-.38,.38])box(x+.1,.5,.27,.06,.025,.02,tint(0x6a5530),BRASS);
  // The fire behind its bars, still red.
  box(0,.5,-.03,.32,.28,.376,tint(0x05040a),CHAR);
  for(let i=0;i<9;i++)lump([rnd(-.12,.12),.417+rnd(0,.027),.18+rnd(-.021,.024)],
    [rnd(.03,.05),rnd(.025,.04),rnd(.03,.05)],tint(0xff5213,rnd(.073,.246)),LAMP,6,3,.2);
  for(let i=0;i<6;i++)box(-.13+i*.052,.5,.265,.012,.28,.012,iron,IRON);
  box(0,.3,.24,.3,.1,.04,iron,IRON);
  beam([-.6,.75,.3],[.6,.75,.3],.02,.02,tint(0x7a6030),BRASS);
  if(lod)return;
  // A kettle on the hob and a pan pushed to the back.
  const k=[.32,.88,-.02],cast=tint(0x2a2826);
  lathe(k,[[0,0],[.1,0],[.12,.06],[.1,.15],[.05,.18],[.04,.2],[0,.2]],10,cast,IRON);
  // The bail clears the lid. Both ends turn down into the cheeks.
  const bail=[[-.093,.139],[-.097,.223],[-.067,.282],[0,.301],[.067,.282],[.097,.223],[.093,.139]];
  farSweep(bail.map(([x,y])=>add(k,[x,y,0])),[.009,.008,.012,.014,.012,.008,.009],5,cast,IRON);
  skip(2);
  const spout=[[.089,.06],[.158,.104],[.178,.161],[.208,.174]];
  farSweep(spout.map(([x,y])=>add(k,[x,y,.014])),[.032,.021,.014,.016],6,cast,IRON);
  lathe([-.3,.88,-.05],[[0,0],[.13,0],[.13,.11],[.12,.11],[0,.02]],10,tint(0x3a3633),IRON);
  beam([-.38,.958,.049],[-.536,.991,.226],.018,.021,tint(0x3a3633),IRON);
  aside(seed,()=>{
    const brass=tint(0x9b7344);
    box(0,.387,.2,.32,.055,.086,tint(0x29201c),CHAR);
    for(const h of [.36,.64])box(0,h,.261,.371,.038,.032,iron,IRON);
    for(const s of [-1,1]){
      post(.17*s,.5,.26,.026,.274,.033,hob,IRON);
      tube([.169*s,.641,.274],[.169*s,.641,.288],.01,.009,brass,BRASS,6,true);
    }
    // Small glazed tiles catch the lamplight behind the kettle.
    for(let i=-3;i<=3;i++)for(let j=0;j<2;j++){
      const x=i*.188,y=.964+j*.169;
      const tile=tint((i+j)%2?0x80826e:0x576166);
      face([x-.091,y-.081,-.245],[x+.091,y-.081,-.245],[x+.091,y+.081,-.245],[x-.091,y+.081,-.245],Z,tile,GLASS,.18,.16);
    }
    for(const s of [-1,1]){
      tube([s*.55,.75,.243],[s*.55,.75,.316],.024,.016,brass,BRASS,6,true);
      box(s*.38,.456,.266,s<0?.284:.248,.289,.011,iron,IRON);
      for(const y of [.348,.553])
        tube([s*.38-.112,y-.03,.264],[s*.38-.112,y+.03,.264],.014,.014,brass,BRASS,5,true);
      box(s*.435,.116,.254,.344,.073,.018,hob,IRON);
    }
    box(0,.312,.263,.336,.043,.024,hob,IRON);
    lathe(k,[[.062,.17],[.083,.176],[.074,.189],[.032,.196]],10,iron,IRON);
    lathe(k,[[.011,.194],[.011,.21],[.021,.216],[0,.224]],6,brass,BRASS);
    tube([-.451,.973,.129],[-.541,.992,.231],.019,.022,tint(0x6a4027),WOOD,7,true);
    // A pair of hob rings meets the bases of the iron vessels.
    for(const x of [-.3,.32])lathe([x,.879,-.033],[[.164,0],[.167,.008],[.097,.009]],12,iron,IRON);
  });
}

// ---- More furniture for the open houses.
const villagePut=(x,z,turn,y,build)=>villageIn(villageFrame(x,z,y,turn),build);
// A deep chair with a stuffed seat and wings, facing +z.
function villageArmchair(cloth,wood){
  box(0,.24,0,.78,.272,.72,cloth,CLOTH);
  box(0,.42,.04,.62,.1,.6,mul(cloth,1.1),CLOTH);
  box(0,.75,-.3,.74,.78,.14,cloth,CLOTH);
  lump([0,.62,-.2],[.27,.12,.06],mul(cloth,1.15),CLOTH,8,4,.03);
  for(const sx of [-1,1]){
    box(sx*.36,.5,0,.1,.26,.66,cloth,CLOTH);
    box(sx*.36,.86,-.24,.1,.48,.22,cloth,CLOTH);
    for(const sz of [-1,1])post(sx*.33,.06,sz*.3,.06,.12,.06,wood,WOOD);
  }
  box(0,.13,.36,.74,.06,.02,mul(cloth,.8),CLOTH);
  aside(seed,()=>{
    for(const s of [-1,1]){
      tube([s*.36,.617,-.238],[s*.36,.617,.336],.066,.061,mul(cloth,1.1),CLOTH,8,true);
      tube([s*.36,.617,.336],[s*.36,.617,.34],.035,.032,mul(cloth,.78),CLOTH,8,true);
      beam([s*.335,.18,.359],[s*.335,.364,.359],.014,.016,mul(wood,.8));
      for(let j=0;j<4;j++)
        tube([s*.36,.407+j*.05,.327],[s*.36,.407+j*.05,.336],.009,.007,agedGold,BRASS,5,true);
    }
    tube([-.345,1.113,-.304],[.345,1.113,-.304],.073,.073,mul(cloth,1.1),CLOTH,8,true);
  });
}
// A washstand with its bowl and ewer, against a wall at -z.
function villageWashstand(col){
  box(0,.78,0,.8,.04,.45,col,WOOD);
  for(const sx of [-1,1])for(const sz of [-1,1])post(sx*.36,.39,sz*.19,.045,.78,.045,col,WOOD);
  box(0,.2,0,.72,.025,.38,col,WOOD);
  box(0,.95,-.21,.8,.32,.025,col,WOOD);
  const c=villageCrock();
  lathe([.08,.8,.02],[[0,0],[.08,0],[.17,.08],[.19,.11],[.18,.11],[.07,.02],[0,.02]],12,c,GLASS);
  villageDisc([.08,.89,.02],.17,12,tint(0x14181e),ICE);
  villageJug([.08,.82,.02],.3,c);
  box(-.26,.815,.02,.14,.03,.09,tint(0xc8b896),PLASTER);
  box(.422,.7,.05,.02,.02,.3,col,WOOD);
  box(.432,.56,.05,.01,.28,.26,tint(0xa8a090),CLOTH);
  aside(seed,()=>{
    for(const s of [-1,1])box(.397,.7,.05+s*.14,.078,.026,.022,agedGold,BRASS);
    box(.438,.451,.05,.004,.017,.259,claret,BROCADE);
  });
}
function villageNightstand(col){
  box(0,.58,0,.42,.04,.38,col,WOOD);
  box(0,.3,0,.4,.54,.36,mul(col,.95),WOOD);
  box(0,.42,.185,.32,.14,.01,mul(col,.85),WOOD);
  box(0,.42,.195,.03,.03,.02,tint(0x6a5530),BRASS);
  aside(seed,()=>{
    box(0,.025,0,.402,.05,.371,mul(col,.76),WOOD);
    box(0,.186,.181,.32,.196,.014,mul(col,.84),WOOD);
    tube([.112,.191,.182],[.112,.191,.208],.017,.011,agedGold,BRASS,6,true);
  });
}
function villageTeapot(p,col){
  lathe(p,[[0,0],[.06,0],[.085,.04],[.09,.08],[.07,.12],[.04,.13],[0,.13]],10,col,GLASS);
  const blue=tint(0x354566);
  lathe(p,[[.073,.117],[.073,.123],[.044,.133],[.014,.135],[.018,.149],[0,.156]],10,col,GLASS);
  lathe(p,[[.075,.114],[.073,.119]],10,blue,GLASS);
  const q=(x,y)=>add(p,[x,y,0]);
  tube(q(.074,.042),q(.114,.084),.024,.013,col,GLASS,6);
  wire([q(-.071,.108),q(-.131,.097),q(-.078,.035)],.01,col,GLASS,5);
  aside(seed,()=>{
    tube(q(.114,.081),q(.133,.134),.013,.01,col,GLASS,6);
    tube(q(.133,.132),q(.153,.143),.01,.012,blue,GLASS,6,true);
  });
}
// A cut loaf on a board with its knife.
function villageLoaf(p){
  box(p[0],p[1]+.01,p[2],.34,.02,.22,villageWood.scrubbed(),WOOD);
  lump(add(p,[-.03,.07,0]),[.12,.06,.075],tint(0x8a6a44),SOIL,8,4,.04);
  // A hand-cut slice, with a narrow crust all round the crumb.
  const slice={o:p,u:Z,n:X};
  const edge=[[-.068,.021],[.068,.021],[.071,.074],[.052,.102],[.017,.119],[-.031,.115],[-.064,.092]];
  villagePlate(slice,edge,.098,.079,tint(0x956e40),SOIL);
  villageFan(slice,edge.map(([u,h])=>[u*.91,.065+(h-.065)*.869]).reverse(),.1,X,tint(0xc0a880),PLASTER);
  beam(add(p,[.128,.024,-.096]),add(p,[.138,.024,.024]),.006,.019,tint(0x8a8c90),IRON);
  beam(add(p,[.138,.03,.019]),add(p,[.144,.03,.102]),.019,.023,tint(0x643d23),WOOD);
}
// A shallow stone sink on piers with a hand pump beside it, against a wall at -z.
function villageSink(){
  const s=mul(tint(0x6e6a62),rnd(.9,1.05));
  // Follow the carved lip down into the bowl. The ice used to lie
  // exactly in the plane of a dark slab above the rim.
  const ring=(x,y,z)=>[[-x,y,.02+z],[x,y,.02+z],[x,y,.02-z],[-x,y,.02-z]];
  const foot=ring(.525,.7,.28),pool=ring(.426,.813,.187);
  face(...foot,mul(Y,-1),s,ROCK,1.05,.56,rnd(0,8),rnd(0,8));
  face(...pool,Y,tint(0x627888),ICE,.852,.374,rnd(0,8),rnd(0,8));
  let prev=foot;
  for(const [next,tone] of [[ring(.525,.848,.28),.88],[ring(.51,.863,.265),1.23],
    [ring(.45,.863,.21),1.1],[ring(.426,.846,.187),.82],[pool,.51]]){
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      villageQuad(prev[i],prev[j],next[j],next[i],mul(s,tone),ROCK,
        hypot(...sub(prev[j],prev[i])),hypot(...sub(next[i],prev[i])),i,.7);
    }
    prev=next;
  }
  for(const sx of [-1,1])box(sx*.42,.35,.02,.2,.7,.48,mul(tint(0x5c3a30),rnd(.9,1.1)),ROCK);
  box(.82,.86,.02,.6,.04,.5,villageWood.scrubbed(),WOOD);
  for(const sx of [.56,1.08])post(sx,.42,.02,.05,.84,.05,villageWood.pine(),WOOD);
  // The pump: a cast iron column, a spout over the sink and a long handle.
  const iron=tint(0x232220);
  const mouth=[-.363,1.28,.05];
  // The pump sits beside the sink, supported on its own iron bracket.
  aside(834489,()=>{
    box(-.58,.825,-.122,.23,.052,.227,iron,IRON);
    beam([-.423,.566,-.123],[-.647,.826,-.123],.059,.044,iron,IRON);
    tube([-.62,.847,-.12],[-.62,.911,-.12],.091,.084,iron,IRON,8,true);
    // A brass ferrule over the last drop, frozen in the spout.
    tube(mouth,at(mouth,Y,-.054),.019,.017,iron,IRON,6);
    lathe(mouth,[[.022,-.059],[.023,-.044],[.017,-.04]],7,agedGold,BRASS);
    lathe(mouth,[[0,-.138],[.009,-.122],[.006,-.101],[.015,-.054]],6,tint(0x97a7ba),ICE);
  });
  tube([-.62,.86,-.12],[-.62,1.45,-.12],.06,.05,iron,IRON,8,true);
  tube([-.62,1.3,-.12],mouth,.025,.018,iron,IRON,6);
  beam([-.62,1.48,-.12],[-.6,1.68,.35],.03,.03,iron,IRON);
  lathe([-.62,1.45,-.12],[[.046,-.007],[.06,.004],[.07,.03],[0,.05]],8,iron,IRON);
  aside(seed,()=>{
    tube([-.697,1.48,-.12],[-.543,1.48,-.12],.021,.021,agedGold,BRASS,7,true);
    tube([-.604,1.643,.267],[-.598,1.686,.363],.026,.031,tint(0x794723),WOOD,7,true);
  });
  villageBarrel([.0,0,.1],.15,.28);
}
// Coats on a peg rail on a wall at -z, and boots under them.
function villageCoats(len){
  const rail=villageWood.pine();
  box(0,1.62,.015,len,.09,.036,rail,WOOD);
  const pegs=Math.ceil((len-.12)/.2),spacing=(len-.22)/(pegs-1);
  const peg=i=>-len/2+.11+i*spacing;
  for(let i=0;i<pegs;i++)tube([peg(i),1.62,.03],[peg(i),1.65,.12],.012,.014,rail,WOOD,5);
  const cloth=[0x2a2a2e,0x3a3228,0x2e3430,0x47382c];
  for(const x of [peg(0),peg(Math.ceil((pegs-1)/2)),peg(pegs-1)]){
    if(rnd()<.25)continue;
    const c=mul(tint(pick(cloth)),rnd(.8,1.2));
    const w=min(.13,spacing*.48),hem=.764+.124*cos(x*10);
    lump([x,1.488,.116],[w,.17,.071],c,CLOTH,8,5,.06);
    const coat={o:[x,0,0],u:X,n:Z};
    villagePlate(coat,[[-w,hem],[0,hem-.027],[w,hem],[w*.69,1.485],[-w*.69,1.485]],.165,.064,c,CLOTH);
    skip(2); // Keeps the cloth and the hats after it as they are.
    aside(seed,()=>{
      const dark=mul(c,.55);
      for(const s of [-1,1]){
        tube([x+s*w*.67,1.534,.132],[x+s*w*.78,.977,.163],.043,.027,c,CLOTH,6,true);
        villageMember(coat,s*w*.35,1.56,0,1.34,.034,.02,.178,dark,CLOTH);
      }
      villageMember(coat,0,1.34,0,hem,.013,.009,.162,dark,CLOTH);
      for(const h of [1.28,1.19,1.1])villageDisc([x,h,.173],.009,6,tint(0x9c7956),BRASS,Z);
    });
    if(rnd()<.5)lump([x,1.66,.14],[.11,.05,.11],mul(c,.8),CLOTH,7,3,.04);
  }
  for(let i=0;i<2;i++){
    const x=-len/4+i*.3,c=tint(0x1e1a17);
    for(const s of [-.06,.06]){
      lathe([x+s,0,.131],[[.055,0],[.052,.07],[.043,.104],[.054,.232],[.057,.246],[.041,.245],[.04,.183],[0,.176]],7,c,CLOTH);
      const side={o:[x+s,0,0],u:Z,n:X};
      villagePlate(side,[[.137,0],[.294,0],[.301,.037],[.268,.061],[.185,.077],[.139,.112]],.044,-.044,c,CLOTH);
      box(x+s,.011,.207,.093,.02,.193,mul(c,.57),CLOTH);
      box(x+s,.216,.179,.074,.017,.015,mul(c,1.83),CLOTH);
    }
  }
}
function villageToyHorse(p){
  const c=tint(0x9a7a5a),r=tint(0x6a2020);
  box(p[0],p[1]+.018,p[2],.36,.036,.12,tint(0x4a3a2c),WOOD);
  box(p[0],p[1]+.2,p[2],.26,.1,.08,c,WOOD);
  for(const sx of [-.1,.1])for(const sz of [-.03,.03])post(p[0]+sx,p[1]+.1,p[2]+sz,.025,.14,.025,c,WOOD);
  beam(add(p,[.12,.22,0]),add(p,[.18,.34,0]),.06,.05,c,WOOD);
  box(p[0]+.21,p[1]+.33,p[2],.1,.05,.05,c,WOOD);
  box(p[0]-.02,p[1]+.262,p[2],.087,.03,.1,r,CLOTH);
  aside(seed,()=>{
    const walnut=tint(0x4b2e21),ink=tint(0x211819);
    for(const s of [-1,1]){
      tube(add(p,[.175,.341,s*.016]),add(p,[.158,.388,s*.021]),.014,.002,walnut,WOOD,4);
      tube(add(p,[.206,.332,s*.023]),add(p,[.206,.332,s*.029]),.007,.006,ink,IRON,5,true);
      box(p[0]-.02,p[1]+.234,p[2]+s*.043,.015,.067,.01,r,CLOTH);
    }
    wire([[-.123,.239,0],[-.173,.214,0],[-.187,.12,0]].map(v=>add(p,v)),.021,walnut,CLOTH,5);
    beam(add(p,[.092,.244,0]),add(p,[.139,.347,0]),.042,.036,walnut);
  });
}
// A curtain gathered on a rod: folds hanging from top at [along, up] in a wall frame, toward
// the room (k below the inner face).
function villageCurtainPanel(W,a,top,bottom,width,k,col,side,tie){
  // Continuous pleats: generous gathering under the rings, pinched at
  // the sash and flaring out to the scalloped hem.
  const y=[top,mix(top,tie,.56),tie,bottom],spread=[1,.86,.37,.91],depth=[.02,.063,.026,.051];
  const edge=(i,j)=>{
    const x=a+(i/8-.5)*width*spread[j]+side*(1-spread[j])*.055;
    const h=y[j]-(j===3?.011*(i%2):0);
    return villageAt(W,x,h,k-depth[j]-(i%2?.026:.002));
  };
  for(let i=0;i<8;i++)for(let j=0;j<3;j++){
    villageQuad(edge(i,j),edge(i+1,j),edge(i+1,j+1),edge(i,j+1),mul(col,i%2?.82:1),CLOTH,width/8,y[j]-y[j+1],i*width/8,top-y[j]);
  }
  skip(max(3,floor(width/.07))*4);
}
// The inside of a window in an open house: a window board, and curtains drawn back.
function villageInnerWindow(o,W,p,curtain){
  const T=o.T,{a,y0,y1,w}=p,inset=o.style==='board'||o.style==='frame'?.07:.13,kf=T/2-inset,kb=-T/2;
  villageBlock(W,a,y0-.021,(kf-.04+kb-.05)/2,w+.14,.058,(kf-.04)-(kb-.05),villageWood.pine(),WOOD);
  if(!curtain)return;
  const rod=tint(0x6a5530),k=kb-.07,top=y1+.1;
  beam(villageAt(W,a-w/2-.3,top+.02,k),villageAt(W,a+w/2+.3,top+.02,k),.024,.024,rod,BRASS);
  for(const e of [-1,1]){
    lathe(villageAt(W,a+e*(w/2+.32),top+.02,k),[[0,-.03],[.03,0],[0,.03]],6,rod,BRASS);
    villageCurtainPanel(W,a+e*(w/2+.1),top,curtain==='long'?y0-.35:y0-.06,.34,k,o.curtainColour,e,mix(y0,y1,.45));
    aside(seed,()=>{
      for(const dx of [-.13,-.043,.043,.13]){
        const x=a+e*(w/2+.1)+dx;
        tube(villageAt(W,x,top+.02,k),villageAt(W,x,top-.008,k-.051),.008,.008,rod,BRASS,4);
      }
      const x=a+e*(w/2+.277);
      tube(villageAt(W,x,top+.02,k),villageAt(W,x,top+.02,kb),.009,.009,rod,BRASS,5);
    });
  }
  // Tie-backs.
  for(const e of [-1,1])villageBlock(W,a+e*(w/2+.134),mix(y0,y1,.45),k-.061,.148,.034,.021,rod,BRASS);
}

// ---- The cottage, inside. Kitchen below, with the range in the east gable, the table laid
// for four and the stair up the back wall; two bedrooms above under a flat ceiling.
const villageCottagePlan={stairX:1.6,stairTop:-1.15,stairZ:[-2.65,-1.75],rise:.22,going:.25,risers:12,partition:-1.15,door:[-1.6,-.7]};
function villageWardrobe(w,d,h,col){
  box(0,h/2+.06,0,w,h-.04,d,col,WOOD);
  box(0,h+.06,0,w+.08,.08,d+.06,mul(col,1.08),WOOD);
  box(0,.04,0,w+.02,.08,d+.02,mul(col,.8),WOOD);
  for(const sx of [-1,1]){
    box(sx*w/4,h/2+.1,d/2+.01,w/2-.05,h-.25,.02,mul(col,.92),WOOD);
    box(sx*.04,h/2+.1,d/2+.03,.025,.12,.02,tint(0x6a5530),BRASS);
  }
}
function villageCottage(o,lod){
  if(lod)return;
  const T=o.T,hw=o.w/2,hd=o.d/2,xi=hw-T,zi=hd-T,F0=o.F0,F1=o.F1,E=o.E,W=villageWalls(o),P=villageCottagePlan;
  aside(farSeed('village/cottage/inside'),()=>{
    const plaster=mul(o.wallColour,.92),joist=tint(0x3a2e24),pine=villageWood.pine(),dark=villageWood.dark(),oak=villageWood.oak();
    o.curtainColour=mul(tint(pick([0x6a3a34,0x3e4a5a,0x5a5a3a,0x7a6a54])),rnd(.85,1.1));
    // Floors: flags in the kitchen, boards upstairs over joists and a summer beam.
    villageFlags(-xi,xi,-zi,zi,F0,tint(0x625e57));
    const hole=[P.stairTop,P.stairX,-zi-.01,P.stairZ[1]];
    villageBoards(-xi,xi,-zi,zi,F1,pine,[hole]);
    const jb=F1-.028;
    for(let x=-xi+.2;x<xi-.1;x+=.42){
      if(x>P.stairTop-.06&&x<P.stairX+.06){box(x,jb-.08,(P.stairZ[1]+zi)/2,.08,.16,zi-P.stairZ[1],mul(joist,rnd(.85,1.1)),WOOD)}
      else box(x,jb-.08,0,.08,.16,2*zi,mul(joist,rnd(.85,1.1)),WOOD);
    }
    box((P.stairTop+P.stairX)/2,jb-.09,P.stairZ[1]+.05,P.stairX-P.stairTop+.2,.18,.1,joist,WOOD);
    for(const x of [P.stairTop-.05,P.stairX+.05])box(x,jb-.09,(-zi+P.stairZ[1])/2,.1,.18,zi+P.stairZ[1],joist,WOOD);
    box((-xi+2.95)/2,jb-.12,.25,2.95+xi,.24,.22,mul(joist,.85),WOOD);
    aside(farSeed('village/cottage/wainscot'),()=>villageWainscot(o,[[xi,zi,-xi,zi,0,-1],[-xi,zi,-xi,-zi,1,0],[-xi,-zi,P.stairTop,-zi,0,1],[P.stairX,-zi,xi,-zi,0,1],[xi,-zi,xi,-.9,-1,0],[xi,.9,xi,zi,-1,0]],F0+.8,tint(0x4c5747)));
    // The upstairs ceiling, flat under the loft, with a plain cornice.
    box(0,E+.015,0,2*xi,.03,2*zi,mul(o.wallColour,.95),PLASTER);
    for(const [ax,az,bx,bz] of [[-xi,zi-.03,xi,zi-.03],[-xi,-zi+.03,xi,-zi+.03],[-xi+.03,-zi,-xi+.03,zi],[xi-.03,-zi,xi-.03,zi]])
      beam([ax,E-.03,az],[bx,E-.03,bz],.06,.06,plaster,PLASTER);
    // The chimney breast in the east gable, the range in its recess, the mantel over it.
    box(3.3,F0+.625,-.8,.7,1.25,.2,plaster,PLASTER);
    box(3.3,F0+.625,.8,.7,1.25,.2,plaster,PLASTER);
    box(3.525,F0+.625,0,.25,1.25,1.4,plaster,PLASTER);
    box(3.39,F0+.75,0,.02,.95,1.38,tint(0x0c0b0a),CHAR);
    box(3.3,(F0+1.25+F1-.028)/2,0,.7,F1-.028-F0-1.25,1.8,plaster,PLASTER);
    box(3.35,(F1+E)/2,0,.6,E-F1,1.6,plaster,PLASTER);
    box(2.95,F0+1.3,0,.14,.12,1.95,tint(0x2b241e),WOOD);
    box(2.86,F0+1.42,0,.26,.05,2.05,dark,WOOD);
    for(const z of [-.95,.95])box(2.92,F0+1.38,z,.06,.08,.06,dark,WOOD);
    box(2.6,F0+.015,0,.9,.03,1.9,tint(0x34322f),ROCK);
    villagePut(3.13,0,PI/2,F0+.03,()=>villageRange(0));
    const iron=tint(0x1c1b1a);
    beam([2.25,F0+.11,-.86],[2.25,F0+.11,.86],.03,.12,iron,IRON);
    for(const z of [-.86,.86])beam([2.25,F0+.11,z],[2.95,F0+.11,z],.03,.12,iron,IRON);
    // On the mantel: candlesticks, a caddy, two china dogs, a spotted glass over them.
    for(const z of [-.82,.82])villageCandle([2.86,F0+1.445,z],false,.2);
    box(2.84,F0+1.515,-.4,.12,.14,.18,tint(0x3a2a22),WOOD);
    box(2.84,F0+1.5,.38,.1,.11,.1,tint(0x5a6066),IRON);
    for(const z of [-.18,.18]){const c=tint(0xd8d0c0);lathe([2.84,F0+1.445,z],[[.04,0],[.045,.05],[.03,.1],[.035,.14],[0,.16]],8,c,GLASS);lump([2.84,F0+1.62,z],[.03,.03,.035],c,GLASS,6,3,0)}
    box(2.936,F0+1.95,0,.043,.62,.86,tint(0x2a2220),WOOD);
    box(2.91,F0+1.95,0,.02,.52,.76,tint(0x0e1216),GLASS);
    aside(seed,()=>{
      const brass=tint(0x98724b);
      for(const s of [-1,1]){
        box(2.91,F0+1.95,s*.39,.018,.564,.022,brass,BRASS);
        box(2.91,F0+1.95+s*.271,0,.019,.022,.764,brass,BRASS);
      }
      box(2.84,F0+1.59,-.4,.13,.018,.19,dark,WOOD);
      box(2.779,F0+1.535,-.4,.01,.051,.028,brass,BRASS);
    });
    // Fire irons and the coal scuttle; a drying rack hung over the hearth.
    const fi=[2.72,F0,1.05];
    lathe(fi,[[.08,0],[.08,.02],[.015,.04],[.012,.6],[.03,.62],[0,.64]],8,iron,IRON);
    for(const a of [-.6,.5,1.6]){
      const p=(h,d)=>at(at(fi,Y,h),dir(a),d);
      tube(p(.024,.04),p(.66,.06),.01,.009,iron,IRON,4);
      aside(seed,()=>{
        // The three irons sit on the foot and hook over the upper forks.
        tube(p(.496,0),p(.512,.068),.011,.008,iron,IRON,4);
        tube(p(.574,.058),p(.682,.061),.017,.017,tint(0x875936),BRASS,6,true);
      });
    }
    lathe([2.7,F0,-1.15],[[.14,0],[.17,.1],[.16,.3],[.17,.335],[.143,.343],[.133,.313],[0,.313]],10,tint(0x2a2826),IRON);
    aside(seed,()=>{
      const loop=[];
      for(let i=0;i<=8;i++)loop.push([2.7+.161*cos(i*PI/8),F0+.294+.187*sin(i*PI/8),-1.15]);
      farMoulding(loop,.009,iron,IRON,4);
      for(const s of [-1,1])tube([2.7+.145*s,F0+.293,-1.15],[2.7+.18*s,F0+.293,-1.15],.019,.016,agedGold,BRASS,6,true);
    });
    for(let i=0;i<5;i++)lump([2.7+rnd(-.06,.06),F0+.34,-1.15+rnd(-.06,.06)],[.05,.04,.05],tint(0x0c0c0d),CHAR,5,3,.2);
    for(const x of [2.05,2.4]){
      tube([x,F1-.6,-.85],[x,F1-.6,.85],.018,.018,pine,WOOD,5);
      for(const z of [-.8,.8])wire([[x,F1-.6,z],[x,jb+.003,z]],.004,tint(0x8a8070),CLOTH,3);
    }
    for(const [x,z,w,c] of [[2.05,-.4,.5,0xb8b0a0],[2.05,.35,.6,0x8a7a6a],[2.4,0,.7,0xa8a090]]){
      const rod=F1-.6;
      for(const s of [-1,1]){
        const cloth=mul(tint(c),rnd(.9,1.05));
        const edge=(f,t)=>[x+s*(.016+t*.023)+t*.017*sin(f*15),rod-(.395+.041*s+.018*sin(f*8))*t,z+w*(f-.5)];
        for(let j=0;j<10;j++){
          const a=j/10,b=(j+1)/10;
          for(const [u,v] of [[0,.88],[.88,.927],[.927,1]])
            villageQuad(edge(a,u),edge(a,v),edge(b,v),edge(b,u),u===.88?mul(cloth,.44):cloth,CLOTH,w/10,.44*(v-u));
        }
        skip(2);
      }
      aside(seed,()=>{
        box(x,rod+.017,z,.033,.008,w,tint(c),CLOTH);
        for(const s of [-1,1])box(x,rod+.014,z+s*w*.38,.058,.082,.019,pine,WOOD);
      });
    }
    villagePut(1.75,0,PI/2,F0,()=>villageRug(1.5,.72,[tint(0x5a3028),tint(0x3a3a44),tint(0x6a5a40),tint(0x2e3a2e)]));
    // The table, laid for four, under its lamp.
    villagePut(0,.6,0,F0,()=>{
      villageTable(1.7,.9,.76,villageWood.scrubbed(),pine);
      const top=.766,cloth=mul(tint(0x8a3a34),rnd(.9,1.1));
      box(0,top-.003,0,1.523,.006,.912,cloth,CLOTH);
      for(const s of [-1,1]){
        box(0,top-.096,s*.453,1.523,.18,.006,mul(cloth,.85),CLOTH);
        // Two rows of flax thread follow each selvedge over the drop.
        for(const u of [.693,.723]){
          const x=s*u,w=s*.009,c=tint(0xcda878),h=top+.001;
          face([x,h,-.456],[x+w,h,-.456],[x+w,h,.456],[x,h,.456],Y,c,CLOTH,.009,.912);
          for(const end of [-1,1]){
            const z=.457*end;
            face([x,h,z],[x+w,h,z],[x+w,h-.186,z],[x,h-.186,z],mul(Z,end),c,CLOTH,.009,.186);
          }
        }
      }
      for(const [x,z] of [[-.45,-.293],[.45,-.293],[-.45,.293],[.45,.293]]){
        villagePlateAt([x,top,z],.12);
        villageCup([x+.17,top,z+(z>0?-.1:.1)]);
        const knife=d=>[x-.17,top+.003,z+Math.sign(z)*d];
        beam(knife(-.166),knife(-.046),.004,.019,tint(0x8a8c90),IRON);
        aside(seed,()=>beam(knife(-.049),knife(.041),.009,.016,tint(0x593c2e)));
      }
      villageTeapot([-.307,top,0],villageCrock());
      villageLoaf([.334,top,0]);
      villageJug([.624,top,-.01],.2);
      lathe([-.62,top,.02],[[0,0],[.07,0],[.08,.03],[.07,.035],[0,.035]],10,villageCrock(),GLASS);
      villageOilLamp([0,top,0]);
    });
    const chair=(x,z,t)=>villagePut(x,z,t,F0,()=>villageChair(oak));
    chair(-.4,-.08,0);chair(.42,-.1,.05);chair(-.42,1.3,PI);chair(1.15,.6,PI/2);
    villagePut(.5,1.5,PI+.55,F0,()=>villageChair(oak));
    villagePut(2.3,1.55,PI-.5,F0,()=>villageArmchair(mul(tint(0x4a3a2e),rnd(.9,1.1)),dark));
    // Dresser on the west gable, sink and pump under the back window, shelves over them.
    villagePut(-xi+.25,.85,-PI/2,F0,()=>villageDresser(1.5,mul(tint(0x4e5a52),rnd(.9,1.1))));
    villagePut(-2.6,-zi+.3,0,F0,()=>villageSink());
    villagePut(-xi,-2.15,-PI/2,F0,()=>villageShelves(.8,[1.45,1.85],pine));
    villagePut(.2,zi-.155,PI,F0,()=>villageClock(dark));
    villagePut(-1.95,zi,PI,F0,()=>villageCoats(.75));
    // The stair, its spandrel boarded with a cupboard door, and the rails round the well.
    villageStairs(P.stairX,-1,P.stairZ[0],P.stairZ[1],F0,P.risers,P.rise,P.going,pine,P.stairZ[1]+.02);
    const Ws={o:[0,0,P.stairZ[1]],u:X,n:Z};
    villagePlate(Ws,[[P.stairTop,F0],[P.stairX-.05,F0],[P.stairX-.05,F0+.05],[P.stairTop,F1-.35]],.015,-.015,mul(pine,.8),WOOD);
    for(const a of [-.95,-.25])villageMember(Ws,a,F0,a,F0+1.62,.06,.02,.015,mul(pine,.7));
    villageMember(Ws,-.95,F0+1.62,-.25,F0+1.62,.06,.02,.015,mul(pine,.7));
    villageBlock(Ws,-.6,F0+.8,.04,.62,1.5,.015,mul(pine,.85));
    villageBlock(Ws,-.35,F0+.95,.06,.03,.1,.03,iron,IRON);
    aside(seed,()=>{
      for(const y of [.24,1.35]){
        villageBlock(Ws,-.838,F0+y,.049,.24,.037,.015,iron,IRON);
        villageBlock(Ws,-.928,F0+y,.041,.028,.09,.043,iron,IRON);
      }
      villageBlock(Ws,-.273,F0+.95,.048,.155,.022,.021,iron,IRON);
    });
    villageRail(P.stairTop,P.stairZ[1],P.stairX,P.stairZ[1],F1,pine);
    villageRail(P.stairX,P.stairZ[1],P.stairX,-zi,F1,pine,true);
    // Windows: boards inside, curtains on all but the kitchen's back window.
    for(const p of o.openings)if(!p.door)villageInnerWindow(o,W[p.wall],p,p.wall==='back'&&p.y0<2?null:'short');
    // Upstairs: the partition with its door ajar, the east bedroom and the small west one.
    const Wp={o:[P.partition,0,0],u:Z,n:X},pz0=P.stairZ[1],pz1=zi,mid=(pz0+pz1)/2,dw=P.door[1]-P.door[0],dm=(P.door[0]+P.door[1])/2;
    wallWithOpening(villageAt(Wp,mid,(F1+E)/2,0),Z,X,pz1-pz0,E-F1,.1,[[dm-mid,F1+.975-(F1+E)/2,dw,1.95]],plaster,PLASTER);
    for(const s of [-1,1])for(const e of [-1,1])villageBlock(Wp,dm+e*(dw/2+.03),F1+.98,s*.06,.07,1.96,.02,pine);
    for(const s of [-1,1])villageBlock(Wp,dm,F1+1.98,s*.06,dw+.14,.07,.02,pine);
    const leaf={o:[P.partition+.05,0,P.door[1]-.02],u:norm([.995,0,.1]),n:norm([-.1,0,.995])};
    for(let i=0;i<4;i++)villageBlock(leaf,.05+(dw-.1)*(i+.5)/4,F1+.97,0,(dw-.1)/4-.005,1.9,.035,mul(pine,rnd(.75,.9)));
    for(const y of [F1+.3,F1+1.6])villageBlock(leaf,dw/2,y,-.035,dw-.14,.12,.035,mul(pine,.7));
    aside(seed,()=>{
      for(const y of [F1+.3,F1+1.6]){
        villageBlock(leaf,.114,y,-.055,.246,.04,.017,iron,IRON);
        villageBlock(Wp,P.door[1]-.017,y,.065,.119,.052,.021,iron,IRON);
        tube(villageAt(leaf,.016,y-.062,-.053),villageAt(leaf,.016,y+.062,-.053),.017,.017,iron,IRON,6,true);
      }
      villageBlock(leaf,dw-.13,F1+.962,.02,.085,.142,.036,iron,IRON);
      tube(villageAt(leaf,dw-.13,F1+.96,-.076),villageAt(leaf,dw-.13,F1+.96,.082),.024,.021,tint(0xb99054),BRASS,8,true);
    });
    const skirt=mul(pine,.75),seg=[];
    seg.push([P.partition+.05,zi,xi,zi,0,-1],[xi,zi,xi,.8,-1,0],[xi,-.8,xi,-zi,-1,0],[P.stairX,-zi,xi,-zi,0,1]);
    seg.push([-xi,zi,P.partition-.05,zi,0,-1],[-xi,zi,-xi,-zi,1,0],[-xi,-zi,P.stairTop,-zi,0,1]);
    seg.push([P.partition+.05,P.stairZ[1],P.partition+.05,P.door[0],1,0],[P.partition+.05,P.door[1],P.partition+.05,zi,1,0]);
    seg.push([P.partition-.05,P.stairZ[1],P.partition-.05,P.door[0],-1,0],[P.partition-.05,P.door[1],P.partition-.05,zi,-1,0]);
    villageSkirting(seg,F1,skirt);
    // A small cast iron grate in the upstairs breast, cold, with a shelf over it.
    box(3.04,F1+.45,0,.04,.9,.9,iron,IRON);
    box(3.02,F1+.33,0,.02,.42,.46,tint(0x060606),CHAR);
    for(let i=0;i<4;i++)box(3.0,F1+.16+i*.06,0,.02,.012,.46,iron,IRON);
    box(2.97,F1+.95,0,.16,.04,1.2,pine,WOOD);
    aside(farSeed('village/cold grate'),()=>{
      // Six pairs of hand-painted tiles set into the iron cheeks, and
      // a bead running up under the shelf. The grate stays cold.
      const W={o:[3.019,F1,0],u:Z,n:[-1,0,0]},rim=tint(0x765032),blue=tint(0x40556f);
      const arch=villageArch(0,.496,.805,.64);
      for(const s of [-1,1]){
        const x=s*.337;
        for(let j=0;j<6;j++){
          const h=.096+j*.133;
          villageBlock(W,x,h,.003,.135,.128,.012,tint(0xb2a993,rnd(.78,1.02)),GLASS);
          const lozenge=[[0,.051],[.045,0],[0,-.051],[-.045,0]];
          villageFan(W,lozenge.map(([u,v])=>[x+u,h+v]),.011,W.n,j%2?blue:rim,GLASS);
          villageDisc(villageAt(W,x,h,.012),.018,6,tint(0xbcb198),GLASS,W.n);
        }
        villageBlock(W,s*.248,arch.ys/2,.012,.025,arch.ys,.03,rim,BRASS);
        beam([3.014,F1+.792,s*.418],[2.911,F1+.942,s*.418],.032,.041,pine);
      }
      villageMoulding(W,arch.curve(5),.025,.037,-.003,rim,BRASS);
      villageBlock(W,0,.895,.025,.918,.047,.063,pine);
    });
    villageCandle([2.97,F1+.97,.45],false,.12);
    lathe([2.97,F1+.97,-.4],[[.05,0],[.06,.08],[.04,.18],[0,.18]],8,tint(0x4a5a7a),GLASS);
    // East bedroom.
    const quilt=mul(tint(pick([0x7a3a3a,0x3a4a6a,0x6a6a4a])),rnd(.85,1.05));
    villagePut(-.1,1.1,-PI/2,F1,()=>villageBed(2,1.4,dark,quilt));
    villagePut(-.85,2.17,-PI/2,F1,()=>{villageNightstand(dark);villageCandle([.05,.6,.02],true,.12);box(-.1,.615,-.06,.16,.03,.22,tint(0x3a2a24),WOOD)});
    villagePut(1.32,1.1,-PI/2,F1,()=>villageChest(1.0,.5,.45,oak));
    villagePut(2.6,zi-.23,PI,F1,()=>villageWashstand(pine));
    villagePut(xi-.31,1.75,PI/2,F1,()=>villageWardrobe(1.15,.58,1.95,dark));
    villagePut(1.45,1.95,PI+.35,F1,()=>{villageChair(oak);lump([0,.52,0],[.17,.06,.15],mul(tint(0x2e2a30),rnd(.9,1.1)),CLOTH,7,3,.05);lump([0,.75,-.15],[.16,.14,.05],tint(0x2e2a30),CLOTH,7,3,.05)});
    villagePut(.1,-.3,0,F1,()=>villageRug(1.6,.7,[tint(0x4a2a2a),tint(0x6a5a40),tint(0x2a3440)]));
    // Two cut-paper profiles, facing one another above the bed.
    const mat=Wp.o[0]+.091;
    box(mat-.019,F1+1.55,1.1,.044,.595,.855,tint(0x2a2220),WOOD);
    box(mat+.006,F1+1.55,1.1,.014,.521,.782,tint(0xb0a890),PLASTER);
    aside(64806,()=>{
      const ink=tint(0x28232a),gold=tint(0xad8152);
      const cameo={o:[mat,F1+1.55,1.1],n:X,u:Z};
      for(const s of [-1,1]){
        const xy=(x,y)=>[s*(.188-x),y];
        const oval=Array.from({length:16},(_,j)=>xy(.149*cos(j*PI/8),.206*sin(j*PI/8)));
        villagePlate(cameo,oval,.021,.012,tint(0xe8d7b1),PLASTER);
        wire([...oval,oval[0]].map(v=>villageAt(cameo,...v,.022)),.013,gold,BRASS,4);
        // Separate convex pieces leave the outline of the chin, nose,
        // high collar and the raised hair clear at a steep viewing angle.
        let layer=.023;
        for(const poly of [
          [[-.114,-.089],[-.05,-.057],[-.037,.024],[.009,.014],[.059,-.083],[.038,-.152],[-.036,-.167]],
          [[-.069,.068],[-.046,.107],[.014,.121],[.066,.076],[.056,.014],[.043,-.034],[.012,-.036],[-.049,-.006]],
          [[.047,.075],[.093,.028],[.048,.02]],
          [[-.092,.091],[-.064,.138],[.007,.139],[.042,.099],[-.038,.064],[-.094,.002]]
        ])villageFan(cameo,poly.map(v=>xy(...v)),layer+=.001,X,ink,CLOTH);
        if(s===1)villageDisc(villageAt(cameo,...xy(-.083,.057),.028),.037,8,ink,CLOTH,X);
      }
    });
    // The small room: a child's bed, a chest, a chair, a horse on the floor.
    const patch=[0x7a4a3a,0x4a5a6a,0x8a7a5a,0x5a6a4a,0x6a4a5a];
    villagePut(-xi+.96,1.55,-PI/2,F1,()=>{
      villageBed(1.9,.9,pine,tint(0x5a4a3a),true);
      // Each square of the patchwork rises between the stitches.
      // Two little windmills are pieced together from lighter scraps.
      const rim=[[-1,-1],[-1,0],[-1,1],[0,1],[1,1],[1,0],[1,-1],[0,-1]];
      for(let i=0;i<4;i++)for(let j=0;j<6;j++){
        const col=mul(tint(pick(patch)),rnd(.8,1.15)),centre=[-.3375+i*.225,.657,-.215+j*.2];
        skip(2);
        const at=k=>[centre[0]+.1125*rim[k][0],k%2?.643:.635,centre[2]+.1*rim[k][1]];
        for(let k=0;k<8;k++){
          const a=at(k),b=at((k+1)%8),n=norm(cross(sub(a,centre),sub(b,centre)));
          const pale=i===j&&i%2===0&&k%2;
          const dye=pale?lerp(col,tint(0xd8c18d),.67):col;
          for(const p of [a,b,centre])V(p,p===centre?Y:n,p[0],p[2],dye,CLOTH);
        }
      }
    });
    villagePut(-1.5,1.55,-PI/2,F1,()=>villageChest(.7,.4,.38,pine));
    villagePut(-3.2,-.6,-PI/2+.3,F1,()=>villageChair(pine));
    villageToyHorse([-2.3,F1,.25]);
    villagePut(-2.4,.5,0,F1,()=>villageRug(1.1,.6,[tint(0x5a4a3a),tint(0x3a4a5a)]));
  });
}
// The cottage's floors, walls, furniture, room and lamps in the world.
function villageCottageWorld(o){
  const f=o.frame,T=o.T,hw=o.w/2,hd=o.d/2,xi=hw-T,zi=hd-T,F0=o.F0,F1=o.F1,E=o.E,P=villageCottagePlan;
  villageOpenWalls(o);
  f.floor(-xi,xi,-zi,zi,()=>F0);
  f.floor(P.stairTop,P.stairX,P.stairZ[0],P.stairZ[1],x=>F0+(min(P.risers-2,floor((P.stairX-x)/P.going))+1)*P.rise);
  f.floor(-xi,xi,-zi,zi,(x,z)=>x>P.stairTop&&x<P.stairX&&z<P.stairZ[1]?null:F1);
  // The chimney breast and range, the stair's side and the rails round its well.
  f.box(2.84,xi+.01,-.92,.92,0,F1-.05);
  f.box(3.03,xi+.01,-.82,.82,F1-.05,E);
  f.wall(P.stairTop,P.stairZ[1],P.stairX,P.stairZ[1],.06,F0,F1+1.05);
  f.wall(P.stairX,P.stairZ[1],P.stairX,-zi,.06,F1-.3,F1+1.2);
  f.wall(P.partition,P.stairZ[1],P.partition,P.door[0]-.05,.1,F1-.2,E);
  f.wall(P.partition,P.door[1]+.05,P.partition,zi,.1,F1-.2,E);
  f.wall(P.partition+.08,P.door[1]-.03,P.partition+.8,P.door[1]+.05,.05,F1,F1+2);
  // Kitchen furniture.
  for(const [x0,x1,z0,z1,h] of [[-.85,.85,.15,1.05,.78],[-xi,-xi+.53,.1,1.6,2.1],[-3.25,-1.45,-zi,-zi+.62,1.1],[-.08,.48,zi-.32,zi,2.3],[-2.33,-1.57,zi-.3,zi,1.8]])
    f.box(x0,x1,z0,z1,F0,F0+h);
  for(const [x,z] of [[-.4,-.08],[.42,-.1],[-.42,1.3],[1.15,.6],[.5,1.5]]){const q=f.p(x,0,z);farPillar(q[0],q[2],.22,f.y+F0,f.y+F0+.95)}
  for(const [x,z,r] of [[2.3,1.55,.45],[2.72,1.05,.1],[2.7,-1.15,.17]]){const q=f.p(x,0,z);farPillar(q[0],q[2],r,f.y+F0,f.y+F0+1.1)}
  // Upstairs furniture.
  for(const [x0,x1,z0,z1,h] of [[-1.1,.9,.4,1.8,1],[-1.06,-.64,1.98,2.36,.7],[1.05,1.6,.6,1.6,.5],[2.2,3.0,zi-.47,zi,1.1],[xi-.62,xi,1.15,2.35,2.05],
    [-xi,-xi+1.9,1.1,2.0,1],[-1.7,-1.3,1.2,1.9,.45]])
    f.box(x0,x1,z0,z1,F1,F1+h);
  for(const [x,z] of [[1.45,1.95],[-3.2,-.6]]){const q=f.p(x,0,z);farPillar(q[0],q[2],.22,f.y+F1,f.y+F1+.95)}
  f.room(-xi-.02,xi+.02,F0-.3,E+.05,-zi-.02,zi+.02);
  f.light(0,F0+1.12,.6,[3.2,1.7,.7],5.5);
  f.light(2.62,F0+.6,0,[1.1,.42,.12],2.5);
  f.light(-.8,F1+.86,2.17,[1.4,.7,.28],4.5);
}
// The four outer walls of an open house as colliders, with gaps at its doors, and the
// threshold and step at each door as floors.
function villageOpenWalls(o){
  const f=o.frame,T=o.T,hw=o.w/2,hd=o.d/2,top=o.E+.5;
  for(const [name,w] of Object.entries(villageWalls(o))){
    const side=name==='left'||name==='right',a0=side?-hd+T:-hw,a1=side?hd-T:hw;
    const gaps=o.openings.filter(p=>p.wall===name&&p.door).map(p=>[p.a-p.w/2,p.a+p.w/2]).sort((p,q)=>p[0]-q[0]);
    let s=a0;
    const run=(a,b)=>{if(b-a>.02){const A=villageAt(w,a,0,0),B=villageAt(w,b,0,0);f.wall(A[0],A[2],B[0],B[2],T,-1,top)}};
    for(const [g0,g1] of gaps){run(s,g0-T/2);s=g1+T/2}
    run(s,a1);
    for(const p of o.openings.filter(q=>q.wall===name&&q.door)){
      const A=villageAt(w,p.a-p.w/2,0,-T/2),B=villageAt(w,p.a+p.w/2,0,T/2);
      f.floor(min(A[0],B[0]),max(A[0],B[0]),min(A[2],B[2]),max(A[2],B[2]),()=>o.F0);
      const C=villageAt(w,p.a-p.w/2-.2,0,T/2-.03),D=villageAt(w,p.a+p.w/2+.2,0,T/2+.39);
      f.floor(min(C[0],D[0]),max(C[0],D[0]),min(C[2],D[2]),max(C[2],D[2]),()=>.15);
      // The leaf, swung in against the wall.
      const H=villageAt(w,p.a-p.w/2+.06,0,T/2-.18),L=villageAt(w,p.a-p.w/2+.06,0,T/2-.16-(p.w-.08));
      f.wall(H[0],H[2],L[0],L[2],.07,o.F0,p.y1);
    }
  }
}

// ---- The hall house, inside: one long hall with a stone floor and an inglenook fire in
// the brick stack, a passage behind the stack to the pantry, the stair up the back wall
// and an open attic under the rafters with two beds.
const villageHallPlan={stairX:-2.4,stairTop:.24,stairZ:[-2.8,-1.9],risers:12,going:.24,
  stack:[.6,2.0,-1.3,1.3],nook:[.6,1.45,-1,1],nookTop:1.75,pantry:2.0,pantryDoor:[1.4,2.4],upStack:[.75,1.85,-.65,.35]};
// A spinning wheel, facing +z.
function villageSpinningWheel(col){
  box(0,.36,0,1.0,.07,.28,col,WOOD);
  for(const [x,z] of [[-.42,-.1],[-.42,.1],[.42,0]])tube([x,.33,z],[x*1.1,0,z*1.4],.025,.02,col,WOOD,5);
  for(const s of [-1,1])tube([-.2,.4,s*.06],[-.2,1.0,s*.06],.025,.02,col,WOOD,5);
  const c=[-.2,.95,0],r=.42,k=18;
  for(let i=0;i<k;i++){const a=i/k*TAU,b=(i+1)/k*TAU;tube([c[0]+r*cos(a),c[1]+r*sin(a),0],[c[0]+r*cos(b),c[1]+r*sin(b),0],.02,.02,col,WOOD,4)}
  for(let i=0;i<8;i++){const a=i/8*TAU;tube(c,[c[0]+r*cos(a),c[1]+r*sin(a),0],.008,.008,col,WOOD,3)}
  aside(1331,()=>{
    tube(at(c,Z,-.101),at(c,Z,.107),.036,.036,col,WOOD,7,true);
    for(const s of [-1,1])tube(at(c,Z,.094*s),at(c,Z,.135*s),.043,.032,agedGold,BRASS,7,true);
  });
  tube([.35,.4,0],[.35,.8,0],.025,.02,col,WOOD,5);
  tube([.25,.8,0],[.5,.8,0],.03,.03,col,WOOD,5);
  lump([.42,.8,0],[.07,.04,.04],tint(0xb8b0a0),CLOTH,6,3,.1);
  wire([[c[0]+r,c[1],0],[.3,.82,.02]],.003,tint(0x9a9080),CLOTH,3);
  beam([-.1,.039,.25],[.26,.042,.157],.049,.12,col,WOOD);
  aside(849,()=>{
    const pin=[-.046,.866,.117],pedal=[.083,.059,.199];
    tube([-.2,.95,.119],pin,.014,.014,agedGold,BRASS,5);
    tube(pin,pedal,.013,.017,col,WOOD,6);
  });
}
// A wooden cradle on rockers, facing +z along its length x.
function villageCradle(col){
  // The runners stand on the attic boards, clear of the rug, and leave
  // room for the pillow.
  for(const s of [-1,1]){
    const k=9;
    const runner=i=>[.4*cos(PI+i*PI/k),.262+.25*sin(PI+i*PI/k),s*.209];
    for(let i=0;i<k;i++)beam(runner(i),runner(i+1),.04,.035,col,WOOD);
    box(0,.347,s*.201,.793,.268,.031,col);
  }
  box(0,.226,0,.8,.043,.419,col);
  for(const s of [-1,1])box(s*.388,s===-1?.432:.354,0,.034,s===-1?.454:.298,.428,col);
  box(0,.288,0,.742,.094,.376,tint(0xb0a898),CLOTH);
  aside(969,()=>{
    const brass=tint(0xa58354),pale=tint(0xb7a888),quilt=tint(0x76303d);
    lump([-.222,.355,0],[.137,.046,.162],pale,CLOTH,8,4,.08);
    box(.147,.354,0,.423,.052,.371,quilt,BROCADE);
    box(-.034,.381,0,.037,.009,.368,pale,CLOTH);
    for(const s of [-1,1]){
      const z=.193*s;
      beam([-.398,.483,z],[.4,.483,z],.031,.057,mul(col,1.29));
      tube([-.385,.655,z],[-.385,.716,z],.027,.006,brass,BRASS,6);
      const edge=s*.218;
      box(0,.334,edge,.598,.14,.011,mul(col,.61),WOOD);
      for(const h of [.269,.398])box(0,h,s*.225,.582,.009,.006,brass,BRASS);
      // A constellation in little brass nail heads on the rocker.
      let prev;
      for(let i=0;i<7;i++){
        const p=[(i-3)*.079,.334+.033*sin(i*2.27),s*.226];
        if(prev)tube(prev,p,.003,.003,brass,BRASS,4);
        lump(p,[.011,.011,.005],pale,BRASS,6,3,0);
        prev=p;
      }
    }
    // The footboard carries the same star as the mobile.
    const hub=[.406,.367,0];
    for(let j=0;j<5;j++){
      const tip=(a,r)=>add(hub,[0,r*cos(a),r*sin(a)]);
      const a=TAU*j/5;
      face(hub,tip(a-.628,.032),tip(a,.09),tip(a+.628,.032),X,brass,BRASS);
    }
    // A small mobile of stars hangs on a bent hoop at the head.
    wire([[-.387,.652,0],[-.387,.959,0],[-.344,1.031,0],[-.213,1.074,0],[.023,1.045,0]],.011,brass,BRASS,5);
    tube([.021,1.045,0],[.021,.947,0],.006,.006,col,CLOTH,3);
    for(let i=0;i<4;i++){
      const d=dir(PI*i*.5+.3);
      const p=at([.021,.947,0],d,.153),q=at(p,Y,-.146-.04*i);
      tube([.021,.947,0],p,.008,.007,brass,BRASS,4);
      tube(p,q,.004,.004,pale,CLOTH,3);
      const centre=at(q,Y,-.054);
      const ray=j=>{
        const a=j*PI/5;
        return at(centre,[0,cos(a),sin(a)],j%2?.021:.054);
      };
      for(let j=0;j<10;j++)for(const v of [centre,ray(j),ray(j+1)])
        V(v,X,v[1],v[2],brass,BRASS);
    }
  });
}
function villageWagon(ground){
  const w=tint(0x4a3c30),iron=tint(0x1f1e1d),len=3.2,wid=1.5,bed=1.0;
  // Sample the four points independently on the sloping floor of
  // the cart shed. The leaf springs take up the difference in height.
  for(const [z,r] of [[-1.15,.6],[1.05,.47]]){
    const axle=s=>[s*.886,ground(s*.886,z)+r-.011,z];
    const a=axle(-1),b=axle(1);
    beam(a,b,.08,.102,w,WOOD);
    for(const s of [-1,1]){
      const [x,y]=axle(s);
      villageIn(villageFrame(x,z,y-r,PI/2),()=>villageWheel(r,0,w));
      const p=lerp(a,b,.5+.297*s);
      for(const t of [-1,1])beam(p,[p[0],bed-.043,z+t*.427],.084,.097,iron,IRON);
    }
  }
  // The bed, its raves and standards, and the hay still in it.
  box(0,bed,0,wid,.06,len,mul(w,1.05),WOOD);
  for(const s of [-1,1]){
    box(s*wid/2,bed+.25,0,.05,.4,len,w,WOOD);
    for(let z=-len/2+.1;z<len/2;z+=.4)box(s*(wid/2+.02),bed+.2,z,.04,.5,.05,mul(w,.9),WOOD);
    beam([s*(wid/2+.15),bed+.6,-len/2-.2],[s*(wid/2+.15),bed+.6,len/2+.2],.05,.06,w,WOOD);
    for(const z of [-1.49,-.301,.887,1.304])beam([s*.76,bed+.352,z],[s*.902,bed+.602,z],.044,.047,w);
  }
  for(const z of [-len/2,len/2])box(0,bed+.22,z,wid,.38,.05,w,WOOD);
  for(let i=0;i<10;i++)lump([rnd(-.5,.5),bed+.25+rnd(0,.3),rnd(-1.3,1.3)],[rnd(.3,.5),rnd(.15,.28),rnd(.35,.6)],mul(tint(0x6a5a3a),rnd(.7,1.1)),GRASS,8,4,.25);
  // The shafts, let down on the ground in front.
  for(const s of [-1,1])beam([s*.42,bed-.041,len/2-.3],[s*.36,ground(s*.36,len/2+1.9)+.012,len/2+1.9],.08,.09,w,WOOD);
  beam([-.42,bed-.1,len/2-.1],[.42,bed-.1,len/2-.1],.08,.08,w,WOOD);
}
function villageHall(o,lod){
  if(lod)return;
  const T=o.T,hw=o.w/2,hd=o.d/2,xi=hw-T,zi=hd-T,F0=o.F0,F1=o.F1,W=villageWalls(o),P=villageHallPlan,rise=(F1-F0)/P.risers;
  aside(farSeed('village/hall/inside'),()=>{
    const plaster=mul(o.wallColour,.92),joist=tint(0x30261e),oak=villageWood.oak(),dark=villageWood.dark(),pine=villageWood.pine();
    const brick=mul(tint(0x5b3d33),rnd(.9,1.05)),iron=tint(0x1c1b1a),pewter=tint(0x7a7c7e);
    o.curtainColour=mul(tint(pick([0x5a4a3a,0x4a3a3a,0x3a4a4a])),rnd(.85,1.1));
    villageFlags(-xi,xi,-zi,zi,F0,tint(0x57534d));
    // The attic floor, its joists, and the heavy beams of the hall's ceiling.
    const hole=[P.stairX,P.stairTop,-zi-.01,P.stairZ[1]];
    villageBoards(-xi,xi,-zi,zi,F1,mul(pine,.85),[hole],true);
    const jb=F1-.028;
    for(let x=-xi+.18;x<xi-.1;x+=.45){
      if(x>P.stairX-.06&&x<P.stairTop+.06)box(x,jb-.08,(P.stairZ[1]+zi)/2,.1,.16,zi-P.stairZ[1],mul(joist,rnd(.85,1.1)),WOOD);
      else box(x,jb-.08,0,.1,.16,2*zi,mul(joist,rnd(.85,1.1)),WOOD);
    }
    box((P.stairX+P.stairTop)/2,jb-.1,P.stairZ[1]+.06,P.stairTop-P.stairX+.2,.2,.12,joist,WOOD);
    box((-xi+P.stack[0])/2,jb-.14,.35,P.stack[0]+xi,.28,.26,mul(joist,.85),WOOD);
    box((P.pantry+xi)/2,jb-.14,.35,xi-P.pantry,.28,.26,mul(joist,.85),WOOD);
    for(const s of [-1,1])box(0,jb-.13,s*(zi-.09),2*xi,.26,.18,mul(joist,.9),WOOD);
    for(const s of [-1,1])box(s*(xi-.09),jb-.13,0,.18,.26,2*zi,mul(joist,.9),WOOD);
    // The stack: an inglenook under a great beam, the fire still in on its dogs.
    const [sx0,sx1,sz0,sz1]=P.stack,[nx0,nx1,nz0,nz1]=P.nook,nt=F0+P.nookTop;
    const mortar=tint(0x3b3029);
    box((sx0+sx1)/2,(F0+nt)/2,(sz0+nz0)/2,sx1-sx0,nt-F0,nz0-sz0,mortar,ROCK);
    box((sx0+sx1)/2,(F0+nt)/2,(sz1+nz1)/2,sx1-sx0,nt-F0,sz1-nz1,mortar,ROCK);
    box((nx1+sx1)/2,(F0+nt)/2,0,sx1-nx1,nt-F0,nz1-nz0,mortar,ROCK);
    box((sx0+sx1)/2,(nt+jb)/2,0,sx1-sx0,jb-nt,sz1-sz0,mortar,ROCK);
    // Its bricks, on every face that can be seen. laid(z or x of the face, which way it looks,
    // from and to along it, heights).
    const laid=(o,u,n,a0,a1,y0,y1)=>villageCourses({o,u,n,face0:0},a0,a1,y0,y1,[],mul(brick,1.12),{brick:[.083,.25,0],up:.006,gap:.0055,tone:.8});
    for(const [z,e] of [[sz0,-1],[sz1,1]])laid([0,0,z],X,[0,0,e],sx0,sx1,F0,jb-.16);
    laid([sx0,0,0],Z,[-1,0,0],sz0,nz0,F0,nt);laid([sx0,0,0],Z,[-1,0,0],nz1,sz1,F0,nt);
    laid([sx0,0,0],Z,[-1,0,0],sz0,sz1,nt+.3,jb-.16);
    for(const [z,e] of [[nz0,1],[nz1,-1]])laid([0,0,z],X,[0,0,e],sx0,nx1,F0+.47,nt-.02);
    box((nx0+nx1)/2,nt-.01,0,nx1-nx0,.02,nz1-nz0,tint(0x0a0908),CHAR);
    box(nx1-.01,(F0+nt)/2+.2,0,.028,nt-F0-.4,nz1-nz0-.04,tint(0x100e0c),CHAR);
    const [ux0,ux1,uz0,uz1]=P.upStack;
    box((ux0+ux1)/2,(F1+6.7)/2,(uz0+uz1)/2,ux1-ux0,6.7-F1,uz1-uz0,mortar,ROCK);
    for(const e of [-1,1]){
      laid([0,0,e<0?uz0:uz1],X,[0,0,e],ux0,ux1,F1,6.3);
      laid([e<0?ux0:ux1,0,0],Z,[e,0,0],uz0,uz1,F1,6.3);
    }
    block([sx0-.08,nt+.15,0],[0,0,sz1-sz0+.3],[0,.3,0],[.34,0,0],mul(oak,.75),WOOD);
    box(.75,F0+.02,0,1.4,.04,2.3,tint(0x3a3733),ROCK);
    aside(seed,()=>{
      // The fireback: cast, arched at the top, with a bead round it and a device worn smooth.
      const back={o:[nx1-.02,0,0],u:Z,n:[-1,0,0]},cast=mul(iron,.55),curve=[[-.46,F0+.05],[.46,F0+.05],[.46,F0+.6],[.3,F0+.7],[.17,F0+.72],[0,F0+.82],[-.17,F0+.72],[-.3,F0+.7],[-.46,F0+.6]];
      villagePlate(back,curve,.03,-.026,cast,IRON);
      curve.forEach((q,i)=>{const r=curve[(i+1)%9];if(i)villageMember(back,...q,...r,.03,.014,.028,cast,IRON)});
      for(const a of [0,PI/3,-PI/3])villageMember(back,-.13*cos(a),F0+.42-.13*sin(a),.13*cos(a),F0+.42+.13*sin(a),.026,.012,.028,cast,IRON);
      for(const s of [-1,1]){
        const p=add([.95,F0+.768,-.25],[s*.154,0,0]);
        tube(at(p,X,-.021),at(p,X,.021),.027,.027,tint(0x514435),IRON,5,true);
      }
      lathe([.95,F0+.775,-.25],[[.147,0],[.158,.007],[.157,.026],[.136,.029]],12,tint(0x534437),IRON);
    });
    skip(2);
    // The embers sit half-buried in a bed of ash between the dogs.
    aside(seed,()=>{
      const ash=tint(0x403937),top=F0+.104;
      const inner=i=>[1.09+.388*cos(i*PI/8),top,.558*sin(i*PI/8)];
      const rim=i=>[1.09+(.455+.043*sin(i*PI*.75))*cos(i*PI/8),F0+.025,(.601+.042*cos(i*PI*.75))*sin(i*PI/8)];
      for(let i=0;i<16;i++){
        const d=inner(i),e=inner(i+1);
        villageQuad(d,e,rim(i+1),rim(i),mul(ash,.86),ROCK);
        for(const p of [d,[1.09,top,0],e])V(p,Y,p[0],p[2],ash,ROCK);
      }
    });
    skip(28);
    for(const z of [-.32,.32]){
      beam([.74,F0+.17,z],[1.38,F0+.17,z],.04,.04,iron,IRON);
      tube([.74,F0+.04,z],[.74,F0+.46,z],.022,.02,iron,IRON,6);
      lathe([.74,F0+.46,z],[[.017,-.01],[.03,0],[.045,.03],[0,.07]],8,iron,IRON);
      for(const e of [-1,1])beam([.74,F0+.04,z],[.74,F0+.01,z+e*.1],.03,.03,iron,IRON);
    }
    for(const [x,y,r] of [[1.0,.25,.08],[1.18,.27,.09],[1.08,.38,.07]])tube([x,F0+y,-.58],[x+rnd(-.05,.05),F0+y,.58],r,r*.95,tint(0x1a1512),CHAR,7,true);
    for(let i=0;i<34;i++)lump([rnd(.82,1.36),F0+.099+rnd(0,.014),rnd(-.45,.45)],[rnd(.02,.05),rnd(.015,.03),rnd(.02,.05)],tint(pick([0xff5a18,0xff7a28,0xe04010]),rnd(.35,1.1)),LAMP,5,3,.25);
    for(let i=0;i<10;i++)lump([rnd(.98,1.2),F0+.3,rnd(-.4,.4)],[rnd(.03,.05),rnd(.04,.07),rnd(.008,.02)],tint(0xff6a20,rnd(.5,1)),LAMP,5,3,.2);
    for(let i=0;i<7;i++){
      skip(26);
    }
    // The crane, its pot over the fire, and the seats either side inside the nook.
    tube([1.38,F0,-.85],[1.38,F0+1.5,-.85],.03,.03,iron,IRON,6);
    beam([1.38,F0+1.35,-.85],[.92,F0+1.35,-.22],.04,.03,iron,IRON);
    beam([1.38,F0+.95,-.85],[1.05,F0+1.33,-.4],.025,.025,iron,IRON);
    // The hanging rod crosses the crane arm and meets the bail.
    wire([[.943,F0+1.363,-.25],[.95,F0+.878,-.25]],.009,iron,IRON,4);
    lathe([.95,F0+.55,-.25],[[0,0],[.12,.01],[.17,.1],[.16,.22],[.14,.25],[0,.24]],12,tint(0x222120),IRON);
    wire([[.81,F0+.79,-.25],[.95,F0+.88,-.25],[1.09,F0+.79,-.25]],.006,iron,IRON,4);
    for(const s of [-1,1]){
      box((nx0+nx1)/2,F0+.42,s*.82,nx1-nx0-.05,.06,.3,oak,WOOD);
      box((nx0+nx1)/2,F0+.2,s*.82,nx1-nx0-.1,.4,.26,mul(oak,.7),WOOD);
    }
    // On the great beam: pewter plates, candlesticks; herbs drying under it.
    // The crossbeam runs over z=.22 to .48. Split the display around
    // it and keep the outer dishes away from the candlestick bases.
    villagePut(sx0,0,PI/2,nt+.3,()=>{
      for(const z of [-.986,-.64,-.294,.052,.655,.998])if(rnd()<.85)villagePlateUpright([z,0,0],.139);
      aside(seed,()=>box(0,.013,.086,2.27,.029,.022,mul(oak,.65)));
    });
    for(const z of [-1.23,1.23])villageCandle([sx0-.15,nt+.3,z],false,.18);
    for(const z of [-.8,-.4,.1,.5]){
      wire([[sx0-.15,nt,z],[sx0-.18,nt-.15,z]],.004,tint(0x8a8070),CLOTH,3);
      const c=mul(tint(0x6b6844),rnd(.7,1.1)),o=[sx0-.18,nt-.13,z];
      skip(19);
      // A bunch tied at the stalks, its heads hanging spread.
      aside(farSeed('village/hall/herbs'+z),()=>{
        for(let i=0;i<9;i++){
          const a=i*2.4,r=.016+.052*sqrt(i/9),m=[o[0]+cos(a)*r*.45,o[1]-.09,o[2]+sin(a)*r*.45],e=[o[0]+cos(a)*r,o[1]-rnd(.19,.27),o[2]+sin(a)*r];
          tube(o,m,.004,.004,c,BARK,3);tube(m,e,.016,.004,mul(c,rnd(.7,1.25)),GRASS,4);
        }
        tube([o[0],o[1]-.022,o[2]],[o[0],o[1]-.036,o[2]],.012,.012,tint(0x8a8070),CLOTH,5);
      });
    }
    // Hall furniture: the long table and its benches, a settle and a chair by the fire,
    // the dresser on the gable, a press cupboard and the spinning wheel by the window.
    villagePut(-2.4,.2,PI/2,F0,()=>{
      villageTable(2.0,.85,.76,mul(oak,1.1),oak);
      const top=.76;
      for(const x of [-.7,-.2,.3,.75]){villagePlateAt([x,top,-.22],.13,pewter);villagePlateAt([x,top,.22],.13,pewter)}
      lathe([-.5,top,0],[[0,0],[.05,0],[.06,.08],[.045,.18],[.06,.22],[0,.2]],9,pewter,IRON);
      villageLoaf([.12,top,0]);
      lump([.55,top+.05,.02],[.09,.05,.07],tint(0xb8a050),PLASTER,6,3,.08);
      for(const x of [-.9,.85])lathe([x,top,.05],[[0,0],[.045,0],[.05,.12],[0,.11]],8,pewter,IRON);
      villageCandle([-.185,top,-.006],false,.22);
    });
    villagePut(-3.15,.2,PI/2,F0,()=>villageBench(1.8,oak));
    villagePut(-1.65,.2,-PI/2,F0,()=>villageBench(1.8,oak));
    villagePut(.15,1.05,PI,F0,()=>villageSettle(1.2,dark));
    villagePut(-.25,-1.15,-.65,F0,()=>villageArmchair(mul(tint(0x3a3226),rnd(.9,1.1)),dark));
    skip(21);
    aside(farSeed('village/hall/rug'),()=>villagePut(-.12,.05,PI/2+.09,F0,()=>villageRug(1.5,.92,[tint(0x4c241e),tint(0x352d23),tint(0x54462f),tint(0x282f30)])));
    villagePut(-xi+.25,-.6,-PI/2,F0,()=>villageDresser(1.6,dark));
    villagePut(-3.45,2.05,PI-.4,F0,()=>villageSpinningWheel(oak));
    villagePut(-2.1,zi-.26,PI,F0,()=>{villageWardrobe(.9,.5,1.9,dark)});
    villagePut(-3.6,-zi+.25,0,F0,()=>villageChest(1.0,.45,.5,oak));
    // A lantern hung from the beam over the table, unlit.
    aside(seed,()=>{
      box(-2.4,jb-.277,.35,.118,.031,.118,iron,IRON);
      villageHangingLantern([-2.4,jb-.287,.35],.713,false);
    });
    skip(8);
    // The stair and its spandrel, the cupboard under the landing, the pantry partition.
    villageStairs(P.stairX,1,P.stairZ[0],P.stairZ[1],F0,P.risers,rise,P.going,pine,P.stairZ[1]+.02);
    const Ws={o:[0,0,P.stairZ[1]],u:X,n:Z};
    villagePlate(Ws,[[P.stairX+.05,F0],[P.stairTop,F0],[P.stairTop,F1-.35],[P.stairX+.05,F0+.05]],.015,-.015,mul(oak,.8),WOOD);
    for(let x=P.stairX+.3;x<P.stairTop;x+=.5)villageMember(Ws,x,F0,x,F0+min(1.2,(x-P.stairX)/(P.stairTop-P.stairX)*(F1-F0-.4)),.05,.015,.015,mul(oak,.6));
    const Wc={o:[P.stairTop,0,0],u:Z,n:[-1,0,0]};
    villagePlate(Wc,[[-zi,F0],[P.stack[2],F0],[P.stack[2],F1-.03],[-zi,F1-.03]],.015,-.015,mul(pine,.75),WOOD);
    villagePlate({o:[0,0,P.stack[2]],u:X,n:Z},[[P.stairTop,F0],[P.stack[0],F0],[P.stack[0],F1-.03],[P.stairTop,F1-.03]],.015,-.015,mul(pine,.75),WOOD);
    villageBlock(Wc,-1.6,F0+.95,.03,.5,1.7,.02,mul(pine,.65));
    villageBlock(Wc,-1.42,F0+.95,.05,.03,.08,.03,iron,IRON);
    const Wq={o:[P.pantry,0,0],u:Z,n:X},pm=0,pd=(P.pantryDoor[0]+P.pantryDoor[1])/2;
    // It stops at the underside of the attic boards.
    const pt=F1-.03;
    wallWithOpening(villageAt(Wq,pm,(F0+pt)/2,0),Z,X,2*zi,pt-F0,.1,[[pd-pm,F0+1.0-(F0+pt)/2,P.pantryDoor[1]-P.pantryDoor[0],2.0]],plaster,PLASTER);
    aside(farSeed('village/hall/timbers'),()=>{
      // The partition's own timbers, showing on both sides: posts, the door head and a rail.
      // Those of the door stand 4 mm into the opening, clear of the plaster of its reveal.
      const oak=mul(joist,1.25),stud=(z,w=.13)=>villageMember(Wq,z,F0,z,F1-.03,w,.134,-.067,oak);
      for(const z of [-zi+.07,-1.72,-.62,.48])stud(z);
      for(const z of [P.pantryDoor[0]-.061,P.pantryDoor[1]+.061])stud(z);
      villageMember(Wq,P.pantryDoor[0],F0+2.061,P.pantryDoor[1],F0+2.061,.13,.13,-.065,oak);
      villageMember(Wq,-zi+.13,F0+1.3,P.pantryDoor[0]-.126,F0+1.3,.12,.13,-.065,oak);
      villageMember(Wq,-1.72,F0+.12,-2.5,F0+1.22,.11,.128,-.064,oak);
      villageWainscot(o,[[P.pantry-.05,zi,-xi,zi,0,-1],[-xi,zi,-xi,-zi,1,0],[-xi,-zi,P.stairX,-zi,0,1]],F0+.8,mul(oak,1.15));
    });
    villageRail(P.stairX,P.stairZ[1],P.stairTop,P.stairZ[1],F1,pine);
    villageRail(P.stairX,P.stairZ[1],P.stairX,-zi,F1,pine,true);
    for(const p of o.openings)if(!p.door)villageInnerWindow(o,W[p.wall],p,p.y0>2.5?'short':null);
    // The passage: coats by the front wall. The pantry: shelves, a churn, hams and sacks.
    villagePut(1.3,zi,PI,F0,()=>villageCoats(1.0));
    villagePut(xi,-1.5,PI/2,F0,()=>villageShelves(2.2,[.5,1.0,1.5,1.95],pine));
    villagePut(xi,1.75,PI/2,F0,()=>villageShelves(1.6,[.6,1.15,1.7],pine));
    // A shallow cheese board between the two shelves of crockery.
    aside(seed,()=>{
      box(xi-.127,F0+1.269,-1.5,.26,.032,2.2,oak,WOOD);
      for(const z of [-.476,-2.524])beam([xi,F0+1.16,z],[xi-.191,F0+1.26,z],.024,.029,dark);
    });
    for(const z of [-.95,-1.9])for(let i=0;i<3;i++)lathe([xi-.133,F0+1.285,z+i*.2],[[0,0],[.08,.005],[.085,.07],[0,.075]],10,mul(tint(0xc8b060),rnd(.8,1)),PLASTER);
    lathe([2.5,F0,-2.4],[[.17,0],[.15,.6],[.12,.7],[.05,.72],[.05,.95],[0,.95]],10,mul(tint(0x5a4a38),rnd(.9,1.1)),WOOD);
    villageBarrel([3.7,F0,-2.45],.32,.8);
    villagePut(3.15,0,0,F0,()=>{villageTable(1.0,.6,.78,villageWood.scrubbed(),pine);lathe([.1,.78,0],[[0,0],[.12,0],[.2,.1],[0,.1]],12,villageCrock(),GLASS);box(-.25,.8,.05,.26,.04,.2,tint(0xa8a090),CLOTH)});
    for(const [x,z] of [[3.0,-.6],[3.45,.5]]){
      wire([[x,jb+.004,z],[x,jb-.57,z]],.005,tint(0x8a8070),CLOTH,3);
      {
        // A ham in its muslin, tied at the hock: flat on one side, fat below.
        const o=[x,jb-.75,z],cloth=mul(tint(0x6b4a34),rnd(.85,1.1)),line=[[0,-.27],[.066,-.252],[.118,-.18],[.136,-.08],[.118,.03],[.07,.13],[.04,.21],[.045,.26],[0,.275]];
        villageIn(villageTilt(...o,z*2.1,0,.07),()=>{
          const saved=batch;
          batch={vertex(p,n,...r){saved.vertex([p[0]*1.12+.1*max(0,-p[1])*p[0]*4,p[1],p[2]*.68],norm([n[0]/1.12,n[1],n[2]/.68]),...r)}};
          try{
            villageTurned([0,0,0],line,11,cloth,CLOTH);
            const hemp=tint(0xaa8d63);
            // Fine packthread over the muslin, held by two turns at the belly.
            for(let i=0;i<11;i+=2){
              const d=dir(i*TAU/11),u=cross(Y,d),p=([r,y],s)=>at(at([0,y,0],d,r+.001),u,.003*s);
              for(let j=1;j<=5;j++)
                villageQuad(p(line[j-1],-1),p(line[j-1],1),p(line[j],1),p(line[j],-1),hemp,CLOTH);
            }
            lathe([0,0,0],[[.131,-.127],[.133,-.118]],11,hemp,CLOTH);
            lathe([0,0,0],[[.125,.009],[.124,.018]],11,hemp,CLOTH);
            // Carry the tie around the hock with the same turn,
            // compression and tilt as the muslin beneath it.
            lathe([0,0,0],[[.062,.135],[.074,.139],[.054,.184],[.043,.188]],11,tint(0xa08e77),CLOTH);
          }finally{batch=saved}
        });
      }
      skip(33);
      aside(seed,()=>{
        for(const s of [-1,1])tube([x,jb-.541,z],[x+.024*s,jb-.592,z+.009],.006,.005,tint(0xa08e77),CLOTH,4);
        box(x,jb-.015,z,.082,.042,.082,iron,IRON);
      });
    }
    for(const [x,z] of [[3.0,2.45],[3.45,2.5]])lump([x,F0+.3,z],[.24,.3,.2],mul(tint(0x9a8e72),rnd(.85,1.1)),CLOTH,8,4,.12);
    // The attic: two beds, chests and a cradle under the rafters, washing on a line.
    villagePut(-3.35,-.9,-PI/2,F1,()=>villageBed(2,1.4,oak,mul(tint(0x5a3a3a),rnd(.9,1.1))));
    villagePut(-2.05,-.9,-PI/2,F1,()=>villageChest(1.0,.5,.45,dark));
    villagePut(-3.9,2.15,0,F1,()=>villageChest(.9,.5,.42,oak));
    // Keep the cradle in soft reflected light. The opposite bedside
    // candle is too far away to light this end of the attic.
    villageOilLamp([-3.717,F1+.48,2.108]);
    aside(9672,()=>villagePut(-4.051,2.134,-.12,F1+.48,()=>{
      const silk=tint(0x6e233c),brass=tint(0xc79758);
      box(0,.056,0,.193,.108,.124,silk,BROCADE);
      for(const y of [.011,.103])box(0,y,0,.208,.016,.137,brass,BRASS);
      box(0,.122,0,.188,.024,.119,silk,BROCADE);
      lump([0,.131,0],[.031,.019,.029],brass,BRASS,8,4,0);
      box(.098,.088,0,.012,.046,.031,brass,BRASS);
    }));
    villagePut(-3.25,.45,.15,F1,()=>villageCradle(oak));
    villagePut(-xi,1.5,-PI/2,F1,()=>villageCoats(1.2));
    villagePut(3.4,-.95,PI/2,F1,()=>villageBed(1.9,1.0,pine,mul(tint(0x3a4a5a),rnd(.9,1.1))));
    villagePut(4.12,.1,PI/2,F1,()=>{villageTable(.5,.42,.68,pine,pine);villageCandle([0,.68,.05],true,.1)});
    villagePut(3.6,1.1,-2.4,F1,()=>villageChair(pine));
    villagePut(4.0,zi-.23,PI,F1,()=>villageWashstand(oak));
    villagePut(-2.017,.6,0,F1,()=>villageRug(1.442,.7,[tint(0x4a3a2a),tint(0x2a3a4a),tint(0x5a4a3a)]));
    const line=tint(0x8a8070);
    wire([[-1.6,F1+1.9,1.2],[.5,F1+1.9,1.2]],.006,line,CLOTH,3);
    for(const [x,w,c] of [[-1.3,.5,0xb0a898],[-.7,.4,0x7a6a5a],[-.1,.55,0xa8a090]]){
      const cloth=mul(tint(c),rnd(.9,1.05));
      const edge=(t,end)=>[x+w*(t-.5),F1+1.9-end*(.561+.016*sin(t*11)),1.2+.052*end*cos(t*19)];
      for(let j=0;j<12;j++){
        const a=j/12,b=(j+1)/12;
        villageQuad(edge(a,0),edge(a,1),edge(b,1),edge(b,0),cloth,CLOTH,w/12,.563);
      }
      for(const s of [-1,1])box(x+s*w*.379,F1+1.89,1.2,.019,.091,.034,pine,WOOD);
    }
    // Both ends are tied to rafters instead of hanging free in midair.
    const roof=villageRoofShape(o);
    for(const x of [-1.6,.5]){
      tube([x,F1+1.897,1.2],[x,roof.at(1.2)+.01,1.2],.009,.009,line,CLOTH,4);
    }
  });
}
// The hall house's floors, walls, furniture, room and lamps in the world, and its fire.
function villageHallWorld(o){
  const f=o.frame,T=o.T,hw=o.w/2,hd=o.d/2,xi=hw-T,zi=hd-T,F0=o.F0,F1=o.F1,P=villageHallPlan,rise=(F1-F0)/P.risers;
  villageOpenWalls(o);
  f.floor(-xi,xi,-zi,zi,()=>F0);
  f.floor(P.stairX,P.stairTop,P.stairZ[0],P.stairZ[1],x=>F0+(min(P.risers-2,floor((x-P.stairX)/P.going))+1)*rise);
  f.floor(-xi,xi,-zi,zi,(x,z)=>x>P.stairX&&x<P.stairTop&&z<P.stairZ[1]?null:F1);
  const [sx0,sx1,sz0,sz1]=P.stack,[ux0,ux1,uz0,uz1]=P.upStack;
  f.box(sx0,sx1,sz0,sz1,0,F1-.05);
  f.box(ux0,ux1,uz0,uz1,F1-.05,7);
  f.wall(P.stairX,P.stairZ[1],P.stairTop,P.stairZ[1],.06,F0,F1+1.05);
  f.wall(P.stairX,P.stairZ[1],P.stairX,-zi,.06,F1-.3,F1+1.2);
  f.wall(P.stairTop,P.stairZ[1],P.stairTop,P.stack[2],.06,0,F1-.4);
  f.wall(P.stairTop,P.stack[2],P.stack[0],P.stack[2],.06,0,F1-.4);
  f.wall(P.pantry,-zi,P.pantry,P.stack[2],.1,0,F1);
  f.wall(P.pantry,P.stack[3],P.pantry,P.pantryDoor[0]-.05,.1,0,F1);
  f.wall(P.pantry,P.pantryDoor[1]+.05,P.pantry,zi,.1,0,F1);
  for(const [x0,x1,z0,z1,h,y] of [
    [-2.825,-1.975,-.8,1.2,.78,F0],[-3.3,-3.0,-.7,1.1,.5,F0],[-1.8,-1.5,-.7,1.1,.5,F0],[-.45,.75,.82,1.27,1.5,F0],[-xi,-xi+.53,-1.4,.2,2.1,F0],[-2.55,-1.65,zi-.52,zi,2.0,F0],
    [-4.1,-3.1,-zi,-zi+.5,.6,F0],[.8,1.8,zi-.3,zi,1.8,F0],[xi-.27,xi,-2.6,-.4,2.1,F0],[xi-.27,xi,.95,2.55,1.8,F0],[2.65,3.65,-.3,.3,.8,F0],
    [3.38,4.02,-2.77,-2.13,.85,F0],[2.75,3.7,2.25,2.75,.6,F0],
    [-4.35,-2.35,-1.6,-.2,1.0,F1],[-2.3,-1.8,-1.4,-.4,.5,F1],[-4.35,-3.45,1.9,2.4,.5,F1],[2.45,4.35,-1.45,-.45,1.0,F1],[3.9,4.35,-.12,.32,.75,F1],[3.6,4.4,zi-.47,zi,1.1,F1]])
    f.box(x0,x1,z0,z1,y,y+h);
  for(const [x,z,r,y,h] of [[-.25,-1.15,.45,F0,1.1],[-3.45,2.05,.5,F0,1.2],[2.5,-2.4,.18,F0,1],[-3.25,.45,.45,F1,.7],[3.6,1.1,.22,F1,.95]]){
    const q=f.p(x,0,z);farPillar(q[0],q[2],r,f.y+y,f.y+y+h);
  }
  f.wall(-1.6,1.2,.5,1.2,.04,F1+1.3,F1+2);
  const roof=villageRoofShape(o);
  f.room(-xi-.02,xi+.02,F0-.3,roof.R+.018,-zi-.02,zi+.02,[0,roof.tp]);
  const hearth=f.p(1.0,F0+.55,0);
  const fire=farLight(hearth,[4.5,1.9,.55],6.5);
  // Before and behind the top log, highest in the middle.
  farFire(hearth,[[1.0,-.3,.24],[1.02,-.12,.4],[1.0,.06,.44],[1.03,.22,.34],[1.0,.38,.2],[1.17,-.2,.42],[1.16,.02,.52],[1.17,.24,.4],[1.12,-.42,.16]]
    .map(([x,z,h],i)=>[[...f.p(x,F0+(x<1.1?.3:.4),z),h],[.09+.13*h,40+i*5.3,.95]]));
  f.light(4.1,F1+.94,.1,[1.4,.7,.28],4.5);
  f.light(-3.717,F1+.82,2.108,[1.74,.891,.383],3.54);
  far.onFrame.push(({eye,region,dt,t})=>{
    if(region!==1||!dt||hypot(eye[0]-hearth[0],eye[2]-hearth[2])>45)return false;
    fire.gain=.84+.09*sin(t*6.1)+.05*sin(t*15.7+1.3)+.03*sin(t*29.3+.4);
    return true;
  });
}

// ---- The chapel. A stone nave of 14 by 7.2 m under a steep slate roof, a porch on its north
// side opening onto the green, and at the west end a square tower with a broach spire of
// slate. The tower has its own door to the lane, and inside it a stair climbs round the
// walls past the bell rope to the belfry, where the bell hangs in its frame. The altar
// candles and the corona over the nave are lit. Its own metres: x east along the nave, the
// porch toward +z, the floor of the nave at F0.
const villageNave={name:'chapel',w:14,d:7.2,T:.6,E:5.6,pitch:52,style:'stone',roof:'slate',F0:.3,decay:.012,
  openings:[
    ['front',-1.6,0,2.9,1.2,'door'],['front',-4.8,1.7,4.5,.7],['front',1.6,1.7,4.5,.7],['front',4.8,1.9,4.3,.6],
    ['back',-4.8,1.7,4.5,.7],['back',-1.6,1.7,4.5,.7],['back',1.6,1.7,4.5,.7],['back',4.8,1.9,4.3,.6],
    ['right',0,2.1,5.3,.76],['right',-1,2.1,4.75,.56],['right',1,2.1,4.75,.56],
    ['left',0,0,3.6,1.5,'door']]};
// The tower: its outer square, wall, height to the cornice and the spire's tip; the stair's
// rise, going and width, and the belfry floor at the top of its 42 risers.
const villageSteeple={x0:-11.4,x1:-7,z:2.2,T:.7,top:15.2,apex:23,rise:.22,run:.24,width:.9};
villageSteeple.cx=(villageSteeple.x0+villageSteeple.x1)/2;
villageSteeple.Fb=villageNave.F0+42*villageSteeple.rise;
// The porch: x from -3.1 to -.1 in front of the north door, 2.8 m deep.
const villageChapelPorch={x0:-3.1,x1:-.1,z0:3.6,z1:6.4,T:.4,E:2.6,pitch:50};

// A pointed arch over an opening of width w whose apex is at y1. f sets how sharp it is: 1
// is equilateral, smaller is flatter (never below .5, a round arch).
function villageArch(a,w,y1,f=1){
  const r=w*f,h=sqrt(r*r-(r-w/2)**2),ys=y1-h;
  return {a,w,r,h,ys,y1,
    top:x=>{const c=x<a?a-w/2+r:a+w/2-r;return ys+sqrt(max(0,r*r-(x-c)**2))},
    // The head from the left springing over the apex to the right springing.
    curve:k=>{
      const t0=Math.acos((w/2-r)/r),pts=[];
      for(let i=0;i<=k;i++){const t=PI+(t0-PI)*i/k;pts.push([a-w/2+r+r*cos(t),ys+r*sin(t)])}
      for(let i=k-1;i>=0;i--)pts.push([2*a-pts[i][0],pts[i][1]]);
      return pts;
    }};
}
// The same arch grown outward by d all round, for mouldings.
function villageArchOut(A,d){
  const r=A.r+d;
  return villageArch(A.a,A.w+2*d,A.ys+sqrt(r*r-(A.r-A.w/2)**2),r/(A.w+2*d));
}
// Fills the two corners over a pointed head, in a hole cut square to its apex.
function villageArchHead(W,A,k0,k1,col,m,k=8){
  const c=A.curve(k);
  villagePlate(W,[[A.a-A.w/2,A.y1],...c.slice(0,k+1).reverse()],k0,k1,col,m);
  villagePlate(W,[[A.a+A.w/2,A.y1],...c.slice(k)],k0,k1,col,m);
}
// The outline of a pointed opening from its sill at y0, for glass.
const villageArchShape=(A,y0,k=8)=>[[A.a-A.w/2,y0],[A.a+A.w/2,y0],...A.curve(k).reverse()];
// One flat face over a convex outline in a wall frame.
// An outline turned the way round that faces along W's normal.
function villageTurn(W,poly){
  let area=0;
  poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length];area+=a[0]*b[1]-b[0]*a[1]});
  return area*dot(cross(W.u,Y),W.n)<0?poly.slice().reverse():poly;
}
// A strip w wide standing d off the wall at k along the points [a, y], mitred at each: a hood
// mould or a rib. Its back is against the wall and is left out.
function villageMoulding(W,points,w,d,k,col,m){
  const n=points.length,sides=points.map((p,i)=>{
    const dir=(a,b)=>{const l=hypot(b[0]-a[0],b[1]-a[1]);return [(a[1]-b[1])/l,(b[0]-a[0])/l]};
    const a=i?dir(points[i-1],p):dir(p,points[1]),b=i<n-1?dir(p,points[i+1]):a,t=w/2/max(.5,1+a[0]*b[0]+a[1]*b[1]);
    const x=(a[0]+b[0])*t,y=(a[1]+b[1])*t;
    return {q:[[p[0]-x,p[1]-y],[p[0]+x,p[1]+y]],a,b};
  });
  const at=(q,z)=>villageAt(W,q[0],q[1],z),out=(v,e)=>[W.u[0]*v[0]*e,v[1]*e,W.u[2]*v[0]*e];
  for(let i=1;i<n;i++){
    const A=sides[i-1],B=sides[i],l=hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]),v=points[i][0]+points[i][1];
    face(at(A.q[0],k+d),at(B.q[0],k+d),at(B.q[1],k+d),at(A.q[1],k+d),W.n,col,m,l,w,v,0);
    for(const e of [0,1])face(at(A.q[e],k),at(B.q[e],k),at(B.q[e],k+d),at(A.q[e],k+d),out(B.a,e?1:-1),mul(col,.9),m,l,d,v,1);
  }
  for(const [S,e] of [[sides[0],-1],[sides[n-1],1]])face(at(S.q[0],k),at(S.q[1],k),at(S.q[1],k+d),at(S.q[0],k+d),out([S.a[1],-S.a[0]],e),col,m,w,d);
}
function villageFan(W,poly,k,n,col,m){
  for(let i=1;i<poly.length-1;i++)for(const q of [poly[0],poly[i],poly[i+1]])V(villageAt(W,q[0],q[1],k),n,q[0],q[1],col,m);
}
// The part of the segment p q inside a convex outline, or null.
function villageClip(p,q,poly){
  let t0=0,t1=1;
  const d=[q[0]-p[0],q[1]-p[1]];
  let area=0;
  for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];area+=a[0]*b[1]-b[0]*a[1]}
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],e=[b[0]-a[0],b[1]-a[1]];
    // Inward normal of this edge.
    const nx=area>0?-e[1]:e[1],ny=area>0?e[0]:-e[0];
    const num=nx*(p[0]-a[0])+ny*(p[1]-a[1]),den=nx*d[0]+ny*d[1];
    if(abs(den)<1e-9){if(num<0)return null;continue}
    const t=-num/den;
    if(den>0)t0=max(t0,t);else t1=min(t1,t);
    if(t0>t1)return null;
  }
  return [[p[0]+d[0]*t0,p[1]+d[1]*t0],[p[0]+d[0]*t1,p[1]+d[1]*t1]];
}
// Lead and glass share the two families of diagonal cuts, mirrored
// about the centre of each lancet.
const quarryPitch=.15,quarrySlope=1.7;
const firstLead=(A,y0)=>-A.w/2-(A.y1-y0)/quarrySlope;
function villageLeads(W,A,y0,k){
  const poly=villageArchShape(A,y0),lead=tint(0x18181a),H=A.y1-y0;
  for(const s of [-1,1])for(let c=firstLead(A,y0);c<A.w/2;c+=quarryPitch){
    const p=[A.a+s*c,y0],q=[p[0]+s*H/quarrySlope,A.y1];
    const seg=villageClip(p,q,poly);
    const l=seg&&hypot(seg[1][0]-seg[0][0],seg[1][1]-seg[0][1]);
    if(!seg||l<=.03)continue;
    skip(2);
    // A flat strip either side of the glass is all that shows of a lead.
    const [[a,b],[u,v]]=seg,x=(v-b)/l*.0065,y=(a-u)/l*.0065;
    for(const e of [-1,1])face(...[[a-x,b-y],[a+x,b+y],[u+x,v+y],[u-x,v-y]].map(([i,j])=>villageAt(W,i,j,k+e*.012)),mul(W.n,e),lead,IRON,.013,l);
  }
  for(let y=y0+.6;y<A.ys;y+=.75)villageMember(W,A.a-A.w/2,y,A.a+A.w/2,y,.022,.03,k-.015,tint(0x1c1b1a),IRON);
}
// A boarded leaf shaped to a pointed head, hung at one side of [s0, s1] (dir +1 hangs it on
// the s0 side) at k through the wall, swung in by angle. Returns its frame.
function villageArchLeaf(W,A,s0,s1,dir,k,y0,angle,col,lod){
  const ha=dir>0?s0:s1,lw=s1-s0,h=villageAt(W,ha,0,k),c=cos(angle),s=sin(angle);
  const e=add(mul(W.u,dir*c),mul(W.n,-s)),nl=add(mul(W.u,dir*s),mul(W.n,c));
  const L={o:[h[0],0,h[2]],u:e,n:nl},planks=lod?1:max(2,Math.round(lw/.16));
  for(let i=0;i<planks;i++){
    // Each board follows the arch, with extra samples at the spring.
    // A flat top per board would leave large stair-step holes.
    const t0=lw*i/planks+.002,t1=lw*(i+1)/planks-.002,n=lod?8:4;
    const poly=[[t0,y0],[t1,y0]];
    for(let j=0;j<=n;j++){
      const t=mix(t1,t0,(1-cos(PI*j/n))/2);
      poly.push([t,A.top(ha+dir*t)-.028]);
    }
    villagePlate(L,poly,.03,-.03,lod?col:mul(col,rnd(.85,1.12)),WOOD);
    skip(2); // Keeps the tones of the boards after it.
  }
  if(lod)return L;
  const iron=tint(0x1c1b1a);
  // Ledges inside, long strap hinges with curled ends outside, a ring on the free edge.
  for(const y of [y0+.3,y0+(A.ys-y0)*.55,A.ys-.15]){
    villageBlock(L,lw/2,y,-.05,lw-.06,.12,.04,mul(col,.85));
    villageBlock(L,lw*.4,y+.02,.035,lw*.75,.05,.014,iron,IRON);
    const tip=villageAt(L,lw*.78,y+.02,.045);
    tube(add(tip,[0,-.03,0]),add(tip,[0,.03,0]),.025,.025,iron,IRON,5,true);
  }
  aside(1832,()=>{
    for(const s of [-1,1]){
      const x=lw-.13;
      const ring=(a,y,k)=>villageAt(L,x+a,y,k*s);
      tube(ring(0,1,.028),ring(0,1,.097),.042,.021,agedGold,BRASS,7,true);
      const loop=a=>ring(.064*sin(a),.941+.064*cos(a),.091-.021*cos(a));
      for(let i=0;i<10;i++)tube(loop(i*TAU/10),loop((i+1)*TAU/10),.01,.01,agedGold,BRASS,4);
    }
    if(lw>.8){
      const y=A.ys+.121;
      for(const s of [-1,1]){
        villageMember(L,lw/2+s*.244,y,lw/2,y+.271,.043,.015,-.044,agedGold,BRASS);
        villageMember(L,lw/2+s*.244,y,lw/2,y-.224,.041,.015,-.044,agedGold,BRASS);
      }
      tube(villageAt(L,lw/2,y,-.028),villageAt(L,lw/2,y,-.058),.129,.097,agedGold,BRASS,10,true);
    }
  });
  skip(6); // Keeps the nails below where they are.
  for(let i=0;i<6;i++)villageBlock(L,lw*rnd(.1,.9),rnd(y0+.2,A.ys),.033,.018,.018,.008,iron,IRON);
  return L;
}
// Mouldings round a pointed opening: dressed voussoirs, a hood over the head with its stops,
// and a sill.
function villageArchDress(W,A,y0,k,dressed,door,narrow=false){
  // In the east triplet there is only 34 cm between lights. A full hood
  // and stop would cut across the adjacent arch and its voussoirs.
  const inner=A.curve(6),outer=villageArchOut(A,narrow?.097:.2).curve(6);
  const hood=villageArchOut(A,narrow?.126:.27),width=narrow?.052:.09;
  for(let i=0;i<inner.length-1;i++){
    const c=mul(dressed,rnd(.82,1.08));
    villageFan(W,villageTurn(W,[inner[i],inner[i+1],outer[i+1],outer[i]]),k+.03,W.n,c,ROCK);
    for(const [e,q] of [[-1,inner],[1,outer]]){
      const [a,b]=[q[i],q[i+1]],l=hypot(b[0]-a[0],b[1]-a[1]),m=[(b[1]-a[1])/l,(a[0]-b[0])/l],f=e*((m[0]*(a[0]-A.a)+m[1]*(a[1]-A.ys))>0?1:-1);
      face(villageAt(W,...a,k+.03),villageAt(W,...b,k+.03),villageAt(W,...b,k),villageAt(W,...a,k),[W.u[0]*m[0]*f,m[1]*f,W.u[2]*m[0]*f],c,ROCK,l,.03,a[0]+a[1],0);
    }
  }
  const h=hood.curve(8),drop=[hood.w/2,hood.ys-.22];
  villageMoulding(W,[[A.a-drop[0],drop[1]],...h,[A.a+drop[0],drop[1]]],width,.06,k,mul(dressed,.95),ROCK);
  skip(2*h.length+2);
  if(!door)villageBlock(W,A.a,y0-.066,k-.07,A.w+.3,.148,.24,dressed,ROCK);
}
// What a gust has lodged on a sloping weathering, 2w wide, from [n0, y0] at its lip up to
// [n1, y1] against the wall: most of it has slid, so it starts at a ragged line some way up,
// swells to a round nose there and lies deepest in the angle at the back. id varies it.
function villageLodgedSnow(B,w,n0,y0,n1,y1,id,under){
  const L=hypot(n1-n0,y1-y0),up=[(y1-y0)/L,(n0-n1)/L],P=[],D=[],n=6,held=farHash(floor(id*31),5);
  for(let i=0;i<=n;i++){
    const e=i/n*2-1,side=max(0,1-e*e)**.62,wave=farNoise(e*1.5+id,id*3)+.4*(farNoise(e*4-id,7)-.5);
    // The ragged line runs up at both sides, where it falls away first.
    const t0=clamp(-.12+.75*held*held+.5*(wave-.4)+.5*abs(e)**3,-.03,.85),p=[],d=[];
    for(const [q,f] of [[-.02,-.2],[0,.3],[.08,.72],[.28,1],[.62,.92],[1,1.35]]){
      const t=mix(t0,1,q),h=f<0||!side?-.014:(.022+.075*(1-max(0,t0))*(.6+.8*farNoise(e*2.3+id,q*2)))*f*side;
      const a=e*w*(.99-.3*farHash(floor(id*17),e<0?1:2)*(1-q)),k=mix(n0,n1,t),y=mix(y0,y1,t);
      p.push(villageAt(B,a,y+up[1]*h,k+up[0]*h));d.push(h);
    }
    P.push(p);D.push(d);
  }
  villageSheet(P,D,{paint:(i,j)=>[under,SNOW,smooth(-.01,.042,D[i][j])]});
}
// A buttress against a wall: base [x, z] on the wall's face, out the way [ox, oz], in two
// stages of coursed stone. Each stage ends in a sloped weathering that oversails it.
function villageButtress(x,z,ox,oz,stone,dressed,h1=2.6,h2=4.3,snowy=true){
  const n=[ox,0,oz],u=[-oz,0,ox],B={o:[x,0,z],u,n},S={o:[x,0,z],u:n,n:u};
  const core=snowy?mul(stone,.5):stone;
  villageBlock(B,0,(h1-.3)/2,.4,.62,h1+.3,.8,mul(core,rnd(.9,1.05)),ROCK);
  villageBlock(B,0,(h1+h2)/2,.27,.54,h2-h1,.54,mul(core,rnd(.9,1.05)),ROCK);
  if(!snowy){
    villagePlate(S,[[.54,h1],[.8,h1],[.54,h1+.3]],.31,-.31,dressed,ROCK);
    villagePlate(S,[[0,h2],[.54,h2],[0,h2+.65]],.27,-.27,dressed,ROCK);
    villageBlock(B,0,-.1,.45,.72,.3,.9,mul(dressed,.8),ROCK);
    return;
  }
  const id=x*3.7+z*5.3+ox*2+oz,p=.012,g=.006;
  // Long and short stones up both corners, each showing a front and a side.
  for(const [y0,y1,w,d,k0] of [[.42,h1-.07,.31,.8,0],[h1+.33,h2-.07,.27,.54,0]])
    for(let y=y0,j=0;y<y1-.05;j++){
      const e=y1-y-.32<.14?y1:y+.27+.07*farHash(j,floor(id*7)),long=j%2;
      for(const s of [-1,1]){
        const f=w*(((s>0)===!!long)?1.22:.78),r=((s>0)===!!long)?d*.42:d*.68,c=mul(dressed,.62+.5*farHash(j*3+s,floor(id*5))),v=8*farHash(j,s+4);
        const at=(a,y,k)=>villageAt(B,a,y,k),X=s*(w+p),q=s*(w-f)+s*g;
        face(at(X,y+g,d+p),at(q,y+g,d+p),at(q,e-g,d+p),at(X,e-g,d+p),n,c,ROCK,f,e-y,v,y);
        face(at(X,y+g,d+p),at(X,y+g,d-r),at(X,e-g,d-r),at(X,e-g,d+p),mul(u,s),c,ROCK,r,e-y,v+1,y);
        face(at(X,y+g,d-r-2*g),at(X,y+g,k0),at(X,e-g,k0),at(X,e-g,d-r-2*g),mul(u,s),mul(stone,.75+.5*farHash(j*5,s+floor(id))),ROCK,d-r,e-y,v+3,y);
      }
      y=e;
    }
  // The sides of the upper stage between the shoulder of the lower and its first long stone.
  for(const s of [-1,1]){
    const at=(y,k)=>villageAt(B,s*(.27+p),y,k),y0=h1+.004,y1=h1+.33-g;
    face(at(y0,0),at(y0,.52),at(y1,.52),at(y1,0),mul(u,s),mul(stone,.7+.4*farHash(floor(id),s+9)),ROCK,.5,.3,id,y0);
  }
  // The foot, spread on a chamfered course, and the two weatherings with their drips.
  villageBlock(B,0,.01,.44,.7,.74,.9,mul(dressed,.72),ROCK);
  for(const s of [-1,1]){const o=[x,0,z];villagePlate({o,u:mul(u,s),n},[[.31,.38],[.35,.38],[.31,.45]],.82,0,mul(dressed,.85),ROCK)}
  villagePlate(S,[[.78,.38],[.89,.38],[.78,.47]],.35,-.35,mul(dressed,.85),ROCK);
  villagePlate(S,[[.5,h1-.07],[.852,h1-.07],[.852,h1-.01],[.5,h1+.4]],.345,-.345,mul(dressed,1.05),ROCK);
  villagePlate(S,[[0,h2-.07],[.592,h2-.07],[.592,h2-.01],[0,h2+.69]],.305,-.305,mul(dressed,1.05),ROCK);
  villageLodgedSnow(B,.34,.852,h1-.006,.54,h1+.354,id,mul(dressed,.6));
  villageLodgedSnow(B,.3,.592,h2-.006,.01,h2+.682,id+4.1,mul(dressed,.6));
}
function villageChapelShell(o,lod,same){
  const W=villageWalls(o),T=o.T,hw=o.w/2,hd=o.d/2,stone=o.wallColour,dressed=o.dressed;
  villageShell(o,lod);
  villageRoof(o,lod,same);
  for(const p of o.openings){
    const w=W[p.wall],A=villageArch(p.a,p.w,p.y1,p.door?.78:1);
    villageArchHead(w,A,T/2,-T/2,stone,ROCK,lod?3:8);
    if(lod===0&&p.wall!=='left')villageArchDress(w,A,p.y0,T/2,dressed,p.door,p.wall==='right');
    if(lod===0&&!p.door)villageLeads(w,A,p.y0,0);
    if(lod===0&&p.wall==='right')aside(seed,()=>{
      // Set the coloured quarries in a continuous lead channel on the
      // same contour as both the cut stone and the glass.
      const border=villageArchShape(A,p.y0);
      for(let i=0;i<border.length;i++)
        villageMember(w,...border[i],...border[(i+1)%border.length],.028,.046,-.023,tint(0x282525),IRON);
    });
    // Behind the glass far off, as light as the nave shows through the leads and dark behind the
    // coloured panes.
    if(lod&&!p.door)villageFan(w,villageArchShape(A,p.y0,3),-.06,w.n,...p.wall==='right'?[tint(0x2a2622),CHAR]:[tint(0xf0a060,.036),LAMP]);
  }
  // Buttresses between the windows and in pairs at the corners.
  const prop=(x,z,ox,oz)=>villageButtress(x,z,ox,oz,stone,dressed,2.6,4.3,!lod);
  for(const x of [-3.2,0,3.2])prop(x,-hd,0,-1);
  prop(3.2,hd,0,1);
  for(const s of [-1,1]){
    prop(hw,s*(hd-.4),1,0);prop(hw-.4,s*hd,0,s);prop(-hw,s*(hd-.4),-1,0);prop(-hw+.4,s*hd,0,s);
  }
  // A cross on the east gable, coping stones up both verges.
  const R=o.E+hd*Math.tan(o.pitch*PI/180),tp=Math.tan(o.pitch*PI/180);
  box(hw-.3,R+.62,0,.2,1.05,.2,dressed,ROCK);box(hw-.3,R+.78,0,.2,.2,.66,dressed,ROCK);
  box(hw-.3,R+.12,0,.5,.24,.5,dressed,ROCK);
  for(const e of [-1,1])for(const s of [-1,1]){
    const x=e*(hw-.3);
    beam([x,o.E+.1,s*(hd+.05)],[x,R+.08,s*.02],.16,.66,mul(dressed,.92),ROCK,norm([0,1,s*tp]));
  }
}
// The porch: three stone walls, an open pointed arch to the green, stone benches inside and
// a small slate roof running back into the nave.
function villageChapelPorchGeometry(o,lod,same){
  const P=villageChapelPorch,stone=o.wallColour,dressed=o.dressed,T=P.T,yb=-.45;
  const xm=(P.x0+P.x1)/2,hw=(P.x1-P.x0)/2,tp=Math.tan(P.pitch*PI/180),Rp=P.E+hw*tp;
  const front={o:[xm,0,P.z1-T/2],u:X,n:Z},sides=[{o:[P.x0+T/2,0,(P.z0+P.z1)/2],u:Z,n:[-1,0,0]},{o:[P.x1-T/2,0,(P.z0+P.z1)/2],u:Z,n:X}];
  const A=villageArch(0,1.4,2.95,.8);
  const bed=lod?1:.5,gable=a=>P.E+(hw-abs(a))*tp;
  villageBedded(front,bed,()=>{
    wallWithOpening(villageAt(front,0,(yb+P.E)/2,0),X,Z,P.x1-P.x0,P.E-yb,T,[[0,1.475-(yb+P.E)/2,1.4,2.95]],stone,ROCK);
    villagePanel(front,-hw,hw,P.E,a=>gable(a)+.007,[0],[[-.7,.7,P.E,A.y1]],T/2,-T/2,stone,ROCK);
  });
  villageArchHead(front,A,T/2,-T/2,stone,ROCK,lod?3:8);
  const slitAt=.036;
  for(const S of sides){
    const L=P.z1-P.z0-T,slit=[[slitAt+T/2,1.6-(yb+P.E)/2,.22,.9]];
    villageBedded(S,bed,()=>wallWithOpening(villageAt(S,-T/2,(yb+P.E)/2,0),Z,S.n,L,P.E-yb,T,lod?[]:slit,stone,ROCK));
    if(!lod)villageCourses({...S,face0:T/2},-T/2-L/2,-T/2+L/2+.12,-.12,P.E-.36,[{a:slitAt,w:.22,y0:1.15,y1:2.05}],stone);
  }
  if(!lod){
    villageCourses({...front,face0:T/2},-hw+.2,hw-.2,-.12,Rp-.3,[{a:0,w:1.4,y0:-1,y1:2.95,f:.8}],stone,{top:a=>gable(a)-.1});
    for(const s of [-1,1])villageCornerStones(xm+s*hw,P.z1,s,1,-.12,2.43,mul(dressed,1.05),{p:.03});
  }
  // The roof: a boarded deck under slates, a ridge, a cross on the gable.
  same();
  const roofCol=villageColours.slate();
  for(const s of [-1,1]){
    const n=norm([s*tp,1,0]),pt=(x,z,l)=>add([xm+x,Rp-abs(x)*tp,z],mul(n,l));
    const ex=s*(hw+.3),zs=P.z0,ze=P.z1+.28;
    const [start,end]=s>0?[ze,zs]:[zs,ze];
    villageSlab(pt(ex,start,.05),pt(ex,end,.05),pt(0,end,.05),pt(0,start,.05),.05,lod?roofCol:tint(0x2a2520),lod?SLATE:WOOD);
    if(lod)continue;
    for(let t=0,i=0;t<(hw+.3)/cos(Math.atan(tp))-.05;t+=.2,i++){
      const L=(hw+.3)/cos(Math.atan(tp)),x0=ex-s*t*cos(Math.atan(tp)),x1=ex-s*min(L,t+.48)*cos(Math.atan(tp));
      for(let z=zs-(i%2)*.15;z<ze;z+=.3){
        const za=max(zs,z),zb=min(ze,z+.29);
        if(zb-za<.05||rnd()<.015)continue;
        const c=mul(roofCol,rnd(.72,1.2));
        const [a,b]=s>0?[zb,za]:[za,zb];
        villageQuad(pt(x0,a,.066),pt(x0,b,.066),pt(x1,b,.055),pt(x1,a,.055),c,SLATE,zb-za,abs(x1-x0),za,x0);
      }
    }
    box(xm+s*(hw+.28),P.E-.3*tp-.05,(zs+ze)/2,.03,.16,ze-zs,tint(0x2e2924),WOOD);
  }
  tube([xm,Rp+.09,P.z0],[xm,Rp+.09,P.z1+.3],.11,.11,mul(roofCol,.85),SLATE,lod?4:7,true);
  for(const s of [-1,1]){
    const n=norm([s*tp,1,0]),pt=(x,z)=>add([xm+x,Rp-abs(x)*tp,z],mul(n,.072)),e=s*(hw+.3),z0=P.z0+.02,z1=P.z1-.17;
    villageSnowOn(pt(e,z0),pt(e,z1),pt(s*.06,z1),pt(s*.06,z0),.13,{step:lod?.9:.38,seat:true,bare:.4});
  }
  if(lod)for(const s of [-1,1])beam([xm+s*(hw+.32),P.E-.3*tp+.02,P.z1+.1],[xm,Rp+.06,P.z1+.1],.14,.5,mul(dressed,.92),ROCK,norm([s*tp,1,0]));
  else{
    // Coping stones up the gable from a kneeler at each foot, with what snow has stayed on.
    skip(4);
    aside(farSeed('village/porch/coping'),()=>{
      for(const s of [-1,1]){
        const n=norm([s*tp,1,0]),foot=[xm+s*(hw+.32),P.E-.3*tp+.02,P.z1+.1],peak=[xm,Rp+.06,P.z1+.1];
        for(let i=0;i<5;i++)beam(at(lerp(foot,peak,i/5+.003),n,rnd(-.006,.008)),at(lerp(foot,peak,(i+1)/5-.003),n,rnd(-.006,.008)),.14,.5+rnd(-.012,.012),mul(dressed,rnd(.72,1.08)),ROCK,n);
        villagePlate(front,[[s*(hw-.03),2.04],[s*(hw+.1),2.06],[s*(hw+.22),2.12],[s*(hw+.31),2.21],[s*(hw+.31),2.27],[s*(hw-.03),2.6]],T/2+.06,T/2-.13,mul(dressed,.85),ROCK);
        const e=(t,z)=>add(lerp(foot,peak,t),[n[0]*.076,n[1]*.076,z]);
        villageSnowOn(e(.01,-.25),e(.01,.25),e(.97,.25),e(.97,-.25),.075,{step:.17,lip:.03,seat:true,bare:.34});
      }
    });
  }
  box(xm,Rp+.45,P.z1,.14,.7,.14,dressed,ROCK);box(xm,Rp+.55,P.z1,.48,.13,.14,dressed,ROCK);
  if(lod)return;
  villageArchDress(front,A,0,T/2,dressed,true);
  // Stone benches down both sides, the floor, the step.
  for(const S of sides){
    const k=-T/2-.21;
    villageBlock(S,-T/2,o.F0+.43,k,P.z1-P.z0-T-.1,.08,.42,mul(dressed,.9),ROCK);
    for(const a of [-1,0,1])villageBlock(S,-T/2+a*.85,o.F0+.2,k,.18,.44,.34,mul(stone,.95),ROCK);
  }
  villageFlags(P.x0+T,P.x1-T,P.z0,P.z1-T,o.F0,tint(0x5f5b55));
  villageFlags(xm-.8,xm+.8,P.z1-T,P.z1+.02,o.F0,tint(0x66625b));
  box(xm,.075,P.z1+.22,1.7,.15,.42,mul(tint(0x67635b),rnd(.9,1.05)),ROCK);
  // A notice board on the west wall, with its notices gone limp in the frost.
  const S=sides[0],k=-T/2,boardAt=-.803;
  villageBlock(S,boardAt,1.65,k-.016,.953,.8,.039,villageWood.dark());
  for(let i=0;i<4;i++){
    const u=boardAt+(i%2?1:-1)*rnd(.174,.252),y=1.65+(i<2?1:-1)*rnd(.14,.21);
    const width=rnd(.211,.292),height=rnd(.216,.283),page=mul(tint(0xb9b1a0),rnd(.6,.9));
    villageBlock(S,u,y,k-.037,width,height,.006,page,CLOTH);
    aside(seed,()=>{
      villageDisc(villageAt(S,u,y+height*.39,k-.042),.012,6,agedGold,BRASS,mul(S.n,-1));
      for(let j=0;j<4;j++)villageBlock(S,u,y+.035-j*.024,k-.041,width*(j===3?.38:.67),.006,.003,mul(page,.31),CLOTH);
    });
  }
  villageBlock(S,boardAt,2.078,k-.042,1.009,.06,.094,villageWood.dark());
  // A boot scraper and a broom against the arch.
  box(xm+.95,.08,P.z1+.15,.3,.1,.05,tint(0x1c1b1a),IRON);
  const bq=[xm-.592,o.F0,P.z1-.469];
  tube(add(bq,[-.026,.187,.012]),add(bq,[-.174,1.25,.096]),.014,.014,villageWood.pine(),WOOD,5);
  for(let i=0;i<9;i++)tube(add(bq,[rnd(-.069,.069),0,rnd(-.035,.035)]),add(bq,[rnd(-.062,-.027),.32,rnd(.009,.032)]),.012,.006,tint(0x5d5440),GRASS,3);
  aside(seed,()=>{
    const iron=tint(0x262421);
    tube(add(bq,[-.037,.258,.018]),add(bq,[-.042,.299,.021]),.039,.033,iron,IRON,7);
    for(const s of [-1,1])box(xm+.95+s*.119,.02,P.z1+.15,.03,.172,.039,iron,IRON);
    // Return a sill and two slender bars into each of the exposed reveals.
    for(const side of sides){
      villageBlock(side,slitAt,1.124,0,.328,.055,T+.12,dressed,ROCK);
      for(const y of [1.42,1.78])villageBlock(side,slitAt,y,.049,.249,.026,.026,iron,IRON);
    }
  });
}

// ---- The tower, in the chapel's metres. Its walls are framed as a house's are.
function villageTowerWalls(){
  const t=villageSteeple,hz=t.z,T=t.T,cx=t.cx,hx=(t.x1-t.x0)/2;
  return {
    front:{o:[cx,0,hz-T/2],u:X,n:Z,a0:-hx,a1:hx,face0:T/2},
    back:{o:[cx,0,-hz+T/2],u:X,n:[0,0,-1],a0:-hx,a1:hx,face0:T/2},
    left:{o:[t.x0+T/2,0,0],u:Z,n:[-1,0,0],a0:-hz+T,a1:hz-T,face0:T/2},
    right:{o:[t.x1-T/2,0,0],u:Z,n:X,a0:-hz+T,a1:hz-T,face0:T/2}
  };
}
// Its openings, each with the sharpness of its arch: the west door, three slits lighting the
// stair, the arch into the nave and the four belfry openings, the north one left open.
function villageTowerOpenings(){
  const b0=villageSteeple.Fb+.9,b1=villageSteeple.Fb+3.15;
  return [
    ['left',0,0,2.6,1.1,.78,'door'],['left',0,5.8,7.4,.36,1,'slit'],['front',0,4.3,5.7,.36,1,'slit'],['back',0,6.6,8.1,.36,1,'slit'],
    ['right',0,0,3.6,1.5,.78,'arch'],
    ['left',0,b0,b1,1.1,1,'louvre'],['back',0,b0,b1,1.1,1,'louvre'],['right',0,b0,b1,1.1,1,'louvre'],['front',0,b0,b1,1.1,1,'open']
  ].map(([wall,a,y0,y1,w,f,kind])=>({wall,a,y0,y1,w,f,kind}));
}
// The stair round the tower's walls: five treads a side between landings in the corners,
// climbing north up the east wall from the floor, round past the bell rope and on, until
// its 42nd riser is the belfry floor. Each tread is a rectangle and its riser's number.
function villageTowerTreads(){
  const t=villageSteeple,T=t.T,X0=t.x0+T,X1=t.x1-T,Z0=-t.z+T,Z1=t.z-T,w=t.width,g=t.run;
  const wx0=X0+w,wx1=X1-w,wz0=Z0+w,wz1=Z1-w,out=[];
  let n=0;
  const add1=(x0,x1,z0,z1,side,lap,edge,landing=false)=>out.push({x0,x1,z0,z1,side,lap,edge,landing,n:++n});
  for(const lap of [0,1]){
    for(let i=0;i<5;i++)add1(wx1,X1,wz0+g*i,wz0+g*(i+1),'E',lap,'z0');
    add1(wx1,X1,wz1,Z1,'NE',lap,'z0',true);
    for(let i=0;i<5;i++)add1(wx1-g*(i+1),wx1-g*i,wz1,Z1,'N',lap,'x1');
    add1(X0,wx0,wz1,Z1,'NW',lap,'x1',true);
    for(let i=0;i<5;i++)add1(X0,wx0,wz1-g*(i+1),wz1-g*i,'W',lap,'z1');
    add1(X0,wx0,Z0,wz0,'SW',lap,'z1',true);
    for(let i=0;i<5;i++)add1(wx0+g*i,wx0+g*(i+1),Z0,wz0,'S',lap,'x0');
    add1(wx1,X1,Z0,wz0,'SE',lap,'x0',true);
  }
  const treads=out.filter(s=>s.n<42);
  return {treads,X0,X1,Z0,Z1,wx0,wx1,wz0,wz1,hole:wx1-3*g,height:n=>villageNave.F0+n*t.rise};
}
// Louvre boards across a belfry opening, sloping down and out, shortened in its head.
function villageLouvres(W,A,y0,T){
  const col=tint(0x2c2925),down=norm(add(mul(W.n,.72),[0,-.7,0])),thick=norm(add(mul(W.n,.7),[0,.72,0]));
  for(let y=y0+.16;y<A.y1-.12;y+=.21){
    const half=y<A.ys?A.w/2:(A.w/2-A.r)+sqrt(max(0,A.r*A.r-(y-A.ys)**2));
    if(half<.08)break;
    block(villageAt(W,A.a,y,0),mul(W.u,2*half+.028),mul(down,.27),mul(thick,.022),mul(col,rnd(.8,1.15)),WOOD);
  }
  aside(seed,()=>{
    for(const e of [-1,1])villageBlock(W,A.a+e*(A.w/2-.019),(y0+A.ys)/2,0,.057,A.ys-y0,.224,col);
    villageBlock(W,A.a,y0+.018,0,A.w,.05,.232,col);
  });
}
// A string course right round the tower at y.
function villageTowerBand(W,y,h,out,col,snow=0){
  const t=villageSteeple,hx=(t.x1-t.x0)/2;
  for(const [name,w] of Object.entries(W)){
    // The long stones cap the returns. Running all four faces through
    // each corner left two coplanar ends flickering there.
    const reach=name==='front'||name==='back'?hx+out:t.z;
    villageBlock(w,0,y,t.T/2+out/2,2*reach,h,out,col,ROCK);
    if(snow)villageSnowOn(...[[-reach,out],[reach,out],[reach,0],[-reach,0]].map(([a,k])=>villageAt(w,a,y+h/2,t.T/2+k)),snow,{step:.5,lip:.03,seat:true});
  }
}
function villageTowerShell(o,lod,same){
  const t=villageSteeple,W=villageTowerWalls(),ops=villageTowerOpenings(),stone=o.wallColour,dressed=o.dressed,T=t.T,yb=-.45,top=t.top;
  for(const [name,w] of Object.entries(W)){
    const mid=(w.a0+w.a1)/2,cuts=ops.filter(p=>p.wall===name).map(p=>[p.a-mid,(p.y0+p.y1)/2-(yb+top)/2,p.w,p.y1-p.y0]);
    villageBedded(w,lod?1:.5,()=>wallWithOpening(villageAt(w,mid,(yb+top)/2,0),w.u,w.n,w.a1-w.a0,top-yb,T,cuts,stone,ROCK));
  }
  for(const p of ops){
    const w=W[p.wall],A=villageArch(p.a,p.w,p.y1,p.f);
    villageArchHead(w,A,T/2,-T/2,stone,ROCK,lod?3:8);
    if(lod){
      if(p.kind==='slit')villageFan(w,villageArchShape(A,p.y0,3),-.06,w.n,tint(0xf0a060,.036),LAMP);
      else if(p.kind!=='door'&&p.kind!=='arch')villageFan(w,villageArchShape(A,p.y0,3),T/2-.2,w.n,tint(0x161412),CHAR);
      continue;
    }
    if(p.kind!=='arch')villageArchDress(w,A,p.y0,T/2,dressed,p.kind==='door');
    if(p.kind==='louvre')villageLouvres(w,A,p.y0,T);
    if(p.kind==='slit')villageLeads(w,A,p.y0,0);
    if(p.kind==='open'){
      // A shaft down each side of the open belfry light, and an iron bar across it.
      for(const e of [-1,1])villageBlock(w,p.a+e*(p.w/2-.05),(p.y0+A.ys)/2,T/2-.12,.1,A.ys-p.y0,.14,dressed,ROCK);
      villageMember(w,p.a-p.w/2,p.y0+.55,p.a+p.w/2,p.y0+.55,.025,.025,-.05,tint(0x1c1b1a),IRON);
    }
  }
  if(!lod)for(const [name,w] of Object.entries(W)){
    if(name==='right')continue; // The nave stands against it.
    // The blind lancets of villageChapelTracery are openings to the masons too.
    const holes=ops.filter(p=>p.wall===name).concat([-1,1].map(e=>({a:e*1.057,w:.68,y0:4.41,y1:8.58,f:1}))),reach=name==='left'?t.z:(t.x1-t.x0)/2;
    villageCourses(w,-reach,reach,.05,top-.23,holes,stone,{brick:[.36,.44,.5]});
  }
  // Bands at the stages, a corbelled cornice at the top, buttresses at the west corners.
  same();
  villageTowerBand(W,-.2,.5,.1,mul(tint(0x55524c),rnd(.85,1.05)));
  villageTowerBand(W,t.Fb-.15,.18,.12,dressed,lod?0:.09);
  if(lod===0)villageTowerBand(W,3.91,.14,.1,dressed,.08);
  villageTowerBand(W,top-.1,.26,.22,dressed,lod?0:.12);
  if(lod===0)for(const [name,w] of Object.entries(W)){
    const reach=(name==='front'||name==='back'?(t.x1-t.x0)/2:t.z)-.15;
    for(let a=-reach;a<=reach+.01;a+=reach/5)villageBlock(w,a,top-.35,T/2+.07,.16,.252,.14,mul(dressed,.9),ROCK);
  }
  for(const s of [-1,1]){
    villageButtress(t.x0,s*(t.z-.45),-1,0,stone,dressed,3.4,7.2,!lod);
    villageButtress(t.x0+.45,s*t.z,0,s,stone,dressed,3.4,7.2,!lod);
  }
  // Cap the belfry and give the broaches a continuous stone bed.
  aside(seed,()=>box(t.cx,top+.055,0,t.x1-t.x0+.206,.145,2*t.z+.206,mul(dressed,.79),ROCK));
  same();
  villageSpire(o,lod);
  // The pale dial is still visible from the spire path. Keep the
  // stopped hands in both views and flatten only the stone surround.
  const c=villageAt(W.front,0,13.85,T/2+.082);
  if(lod)villageDisc(at(c,Z,-.045),.801,12,mul(dressed,1.21),ROCK,Z);
  else tube(at(c,Z,-.1),at(c,Z,-.045),.74,.712,mul(dressed,.95),ROCK,24,true);
  farStoppedDial(c,Z,.59,tint(0xf4dfba,3.3));
  if(lod)return;
  // Twelve voussoirs run round the untouched brass bezel. Break the
  // ring at its quarters with pale stones and bronze pins.
  aside(farSeed('village/clock surround'),()=>{
    const point=(r,a)=>[r*sin(a),13.85+r*cos(a)];
    for(let j=0;j<12;j++){
      const a=j*PI/6,l=a-.254,h=a+.254,key=j%3===0;
      const outer=key?.857:.811;
      const stones=[point(.689,l),point(.689,h),point(outer,h),point(outer,l)];
      villagePlate(W.front,stones,T/2+(key?.091:.064),T/2,mul(dressed,key?1.56:1.21),ROCK);
      if(key){
        const pin=villageAt(W.front,...point(.763,a),T/2+.087);
        tube(pin,at(pin,Z,.044),.052,.034,agedGold,BRASS,6,true);
      }
    }
  });
  skip(26); // Keeps what follows where it is.
}
// The broach spire: eight slated faces to a point, the corners of the tower's top carried up
// into them by sloping broaches, four lucarnes, and the weathercock.
function villageSpire(o,lod){
  const t=villageSteeple,cx=t.cx,y0=t.top+.12,y1=t.apex,a8=2.02,R8=a8/cos(PI/8),H=y1-y0;
  const roofCol=villageColours.slate(),A=[cx,y1,0],v=i=>{const a=PI/8+i*PI/4;return [cx+R8*cos(a),y0,R8*sin(a)]};
  const outward=(n,p)=>dot(n,[p[0]-cx,0,p[2]])<0?mul(n,-1):n;
  for(let i=0;i<8;i++){
    const p=v(i),q=v(i+1),n=norm(cross(sub(A,p),sub(q,p)));
    // Dark sarking shows between missing slates. Wind each slope outwards.
    const base=lod?roofCol:mul(roofCol,.32);
    V(p,n,0,0,base,SLATE);V(A,n,.5,H,base,SLATE);V(q,n,1,0,base,SLATE);
    if(lod)continue;
    // Courses of slates, each a little proud of the one above.
    const K=Math.ceil(H/.24);
    for(let j=0;j<K;j++){
      const s0=j/K,s1=min(1,(j+1.35)/K),L0=lerp(p,A,s0),R0=lerp(q,A,s0),L1=lerp(p,A,s1),R1=lerp(q,A,s1);
      const pieces=max(1,Math.round(hypot(...sub(R0,L0))/.34)),lift=mul(n,.018+(j%2)*.004);
      const edge=k=>(k+(k>0&&k<pieces&&j%2?.4:0))/pieces;
      for(let k=0;k<pieces;k++){
        const a=edge(k),b=edge(k+1);
        if(b-a<.02||rnd()<.006)continue;
        const left=add(lerp(L0,R0,a),lift),right=add(lerp(L0,R0,b),lift);
        const rime=.6*smooth(.42,.72,farFbm(i*1.7+(a+b)*.8,s0*7,3)*1.14)*(1-s0*.5)*(.55+.45*n[2]);
        const high=add(lerp(L1,R1,a),mul(n,.006)),col=lerp(mul(roofCol,rnd(.72,1.2)),[.36,.4,.46],rime);
        if(s1===1){
          V(right,n,i+k,j,col,SLATE);V(left,n,i+k+.34,j,col,SLATE);V(high,n,i+k+.17,j+.32,col,SLATE);
        }else villageQuad(right,left,high,add(lerp(L1,R1,b),mul(n,.006)),col,SLATE,.34,.32,i+k,j);
      }
    }
    // Leadwork down each arris.
    tube(add(p,mul(n,.02)),A,.035,.02,tint(0x3a3c3e),IRON,4);
  }
  // The broaches over the diagonal faces.
  const hx=(t.x1-t.x0)/2-.05,hz=t.z-.05;
  for(const i of [0,2,4,6]){
    const ang=(i+1)*PI/4,C=[cx+hx*Math.sign(cos(ang)),y0,hz*Math.sign(sin(ang))];
    const p=v(i),q=v(i+1),P=lerp(lerp(p,q,.5),A,2.3/H);
    for(const [a,b] of [[p,P],[P,q]]){
      const n=outward(norm(cross(sub(a,C),sub(b,C))),C);
      // Snow covers nearly the whole of each broach, so the far level is drawn in snow.
      if(lod){for(const p of [C,a,b])V(p,n,1,0,roofCol,SNOW);continue}
      const col=mul(roofCol,rnd(.85,1.05));
      V(C,n,0,0,col,SLATE);V(a,n,1,0,col,SLATE);V(b,n,0,1,col,SLATE);
      const e=a===p?p:q,o=mul(n,.004);
      villageSnowOn(...[C,e,lerp(P,e,.1),lerp(P,C,.1)].map(p=>add(p,o)),.09,{step:.4,lip:.03,bare:.3});
    }
    if(!lod)tube(C,P,.04,.025,tint(0x3a3c3e),IRON,4);
  }
  const g=2.2,C={o:add(A,[0,0,0]),u:[cos(g),0,sin(g)],n:[-sin(g),0,cos(g)]};
  if(lod){
    tube(A,add(A,[0,1.45,0]),.03,.018,tint(0x1c1b1a),IRON,4);
    lathe(add(A,[0,.32,0]),[[0,0],[.119,.13],[0,.24]],6,tint(0x8a6f3c),BRASS);
    // Only the head and the raised tail break the skyline here.
    villagePlate(C,[[-.3,1.06],[.22,1.18],[.3,1.38],[-.05,1.24],[-.34,1.48],[-.46,1.2]],.012,-.012,tint(0x8a6f3c),BRASS);
  }
  // Lucarnes on the four cardinal faces, louvred.
  const yl=y0+2.9,rs=a8*(y1-yl)/H;
  for(const i of [1,3,5,7]){
    const ang=(i+1)*PI/4,d=[cos(ang),0,sin(ang)],u=[-sin(ang),0,cos(ang)],L={o:[cx+d[0]*(rs+.2),0,d[2]*(rs+.2)],u,n:d};
    if(lod){
      // One stone gable and a dark opening stand in for the louvres.
      villagePlate(L,[[-.3,yl],[.3,yl],[.3,yl+.994],[0,yl+1.294],[-.3,yl+.994]],0,-.78,mul(o.wallColour,.9),ROCK);
      villageFlat(L,-.2,.2,yl+.1,yl+.75,.007,tint(0x171514),CHAR);
      for(const e of [-1,1]){
        const p=(x,k)=>villageAt(L,e*x,yl+1.294-x,k),[a,b]=e>0?[.06,-.88]:[-.88,.06];
        villageQuad(p(.38,a),p(0,a),p(0,b),p(.38,b),[.27,.296,.33],SLATE,.54,.94);
      }
      continue;
    }
    villageBlock(L,0,yl+.45,-.4,.6,.9,.8,mul(o.wallColour,.9),ROCK);
    villagePlate(L,[[-.3,yl+.9],[.3,yl+.9],[0,yl+1.206]],0,-.68,mul(o.wallColour,.9),ROCK);
    villageFan(L,[[-.2,yl+.1],[.2,yl+.1],[.2,yl+.75],[-.2,yl+.75]],.005,d,tint(0x0e0d0c),CHAR);
    for(let y=yl+.18;y<yl+.75;y+=.12)villageMember(L,-.204,y,.204,y,.025,.028,-.002,tint(0x2a2622),WOOD);
    for(const e of [-1,1]){
      const [a,b]=e>0?[.06,-.9]:[-.9,.06];
      villageSlab(villageAt(L,e*.38,yl+.86,a),villageAt(L,0,yl+1.24,a),villageAt(L,0,yl+1.24,b),villageAt(L,e*.38,yl+.86,b),.04,roofCol,SLATE);
      const g=(x,y,k)=>villageAt(L,x,y+.03,k);
      villageSnowOn(g(e*.37,yl+.875,-.5),g(e*.37,yl+.875,.05),g(e*.02,yl+1.235,.05),g(e*.02,yl+1.235,-.5),.07,{step:.3,seat:true,bare:.1});
    }
  }
  if(lod)return;
  // The finial: an iron rod, a ball, the arms of the compass and the cock, turned to the
  // last wind that moved it.
  const iron=tint(0x1c1b1a),gilt=tint(0x8a6f3c);
  tube(add(A,[0,-.3,0]),add(A,[0,1.45,0]),.03,.018,iron,IRON,6);
  lathe(add(A,[0,.32,0]),[[0,0],[.09,.03],[.12,.12],[.09,.21],[0,.24]],10,gilt,BRASS);
  for(const [dx,dz] of [[1,0],[0,1]])tube(add(A,[-.44*dx,.82,-.44*dz]),add(A,[.44*dx,.82,.44*dz]),.012,.012,iron,IRON,4);
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])box(A[0]+dx*.46,A[1]+.82,A[2]+dz*.46,.06,.08,.06,gilt,BRASS);
  villagePlate(C,[[-.42,1.12],[-.3,1.06],[-.1,1.08],[.12,1.1],[.22,1.18],[.26,1.32],[.3,1.38],[.25,1.42],[.18,1.36],[.12,1.24],[-.05,1.24],[-.2,1.34],[-.34,1.48],[-.4,1.4],[-.36,1.26],[-.46,1.2]],.012,-.012,gilt,BRASS);
}
// Inside the tower: the stair and its rails, the floors, the bell in its frame and the rope
// falling down the well to the floor, the doors standing open.
function villageTowerInside(o){
  const t=villageSteeple,S=villageTowerTreads(),{X0,X1,Z0,Z1,wx0,wx1,wz0,wz1}=S,F0=o.F0,Fb=t.Fb,r=t.rise;
  const oak=villageWood.oak(),dark=villageWood.dark(),W=villageTowerWalls();
  villageFlags(X0,X1,Z0,Z1,F0,tint(0x5b5751));
  // The treads, their risers and the strings under them.
  for(const s of S.treads){
    const y=S.height(s.n),th=s.landing?.07:.045,col=mul(oak,rnd(.88,1.1));
    box((s.x0+s.x1)/2,y-th/2,(s.z0+s.z1)/2,s.x1-s.x0,th,s.z1-s.z0,col,WOOD);
    const e=s.edge,len=e[0]==='z'?s.x1-s.x0:s.z1-s.z0,at=s[e];
    if(e[0]==='z')box((s.x0+s.x1)/2,y-(r+th)/2,at,len,r-th,.022,mul(col,.82),WOOD);
    else box(at,y-(r+th)/2,(s.z0+s.z1)/2,.022,r-th,len,mul(col,.82),WOOD);
  }
  // Strings along the wall and the well, one pair to each flight.
  const flights={};
  for(const s of S.treads)if(!s.landing)(flights[s.lap+s.side]=flights[s.lap+s.side]||[]).push(s);
  const wellEdge={E:['x',wx1],N:['z',wz1],W:['x',wx0],S:['z',wz0]},wallEdge={E:['x',X1],N:['z',Z1],W:['x',X0],S:['z',Z0]};
  for(const f of Object.values(flights)){
    const a=f[0],b=f[f.length-1],ya=S.height(a.n),yb=S.height(b.n),side=a.side;
    const along=wellEdge[side][0]==='x'?'z':'x',start=(['E','S'].includes(side)?a[along+'0']:a[along+'1']),end=(['E','S'].includes(side)?b[along+'1']:b[along+'0']);
    for(const [axis,v] of [wellEdge[side],wallEdge[side]]){
      const inset=v===wellEdge[side][1]?(axis==='x'?(side==='E'?.03:-.03):(side==='N'?.03:-.03)):(axis==='x'?(side==='E'?-.03:.03):(side==='N'?-.03:.03));
      const P=(u,y)=>axis==='x'?[v+inset,y,u]:[u,y,v+inset];
      beam(P(start,ya-r-.08),P(end,yb-.06),.26,.04,mul(dark,1.1),WOOD);
    }
    // The handrail on the well side, its balusters, and under the first flights boards to
    // the floor.
    const [axis,v]=wellEdge[side],edge=v+(side==='E'||side==='N'?.035:-.035);
    const P=(u,y)=>axis==='x'?[edge,y,u]:[u,y,edge];
    const rail=u=>mix(ya+.88,yb+.92,(u-start)/(end-start));
    beam(P(start,ya+.88),P(end,yb+.92),.06,.06,oak,WOOD);
    aside(seed,()=>beam(P(start,ya+.915),P(end,yb+.955),.022,.078,dark,WOOD));
    for(const s of f){
      const y=S.height(s.n),u0=s[along+'0'],u1=s[along+'1'];
      for(const fr of [.34,.66]){
        const u=mix(u0,u1,fr);
        tube(P(u,y-.008),P(u,rail(u)),.016,.016,oak,WOOD,5);
      }
    }
    if(a.lap===0&&(side==='E'||side==='N')){
      for(const s of f){
        const y=S.height(s.n),u0=s[along+'0'],u1=s[along+'1'],um=(u0+u1)/2;
        const q=P(um,0),d=axis==='x'?[0,0,u1-u0]:[u1-u0,0,0];
        block([q[0],(F0+y-.05)/2,q[2]],d,[0,y-.05-F0,0],axis==='x'?[.025,0,0]:[0,0,.025],mul(dark,rnd(.9,1.1)),WOOD);
      }
    }
  }
  // Newel posts up the four corners of the well, to the belfry rail.
  for(const [x,z] of [[wx0,wz0],[wx1,wz0],[wx1,wz1],[wx0,wz1]]){
    post(x,(F0+Fb+1)/2,z,.12,Fb+1-F0,.12,oak,WOOD);
    lathe([x,Fb+1,z],[[.07,0],[.08,.05],[.05,.12],[0,.15]],8,oak,WOOD);
  }
  // The belfry floor on its beams, the hole the stair comes up through railed round.
  villageBoards(X0,X1,Z0,Z1,Fb,mul(oak,.9),[[X0-.01,wx0,wz0,Z1+.01],[wx0-.01,S.hole,wz1,Z1+.01]],true);
  beam([X0,Fb-.15,wz0],[X1,Fb-.15,wz0],.24,.2,dark,WOOD);
  beam([wx0,Fb-.15,wz1],[X1,Fb-.15,wz1],.24,.2,dark,WOOD);
  villageRail(wx0,wz1,S.hole,wz1,Fb,oak);
  villageRail(S.hole,wz1,S.hole,Z1,Fb,oak,true);
  // The bell frame: two A-frames on sills over the well, the headstock across them.
  const fx=[wx0+.12,wx1-.12],hy=Fb+1.85;
  for(const x of fx){
    beam([x,Fb+.089,wz0-.05],[x,Fb+.089,wz1+.05],.18,.2,dark,WOOD);
    for(const z of [wz0+.05,wz1-.05])beam([x,Fb+.15,z],[x,hy-.05,0],.15,.15,dark,WOOD);
    beam([x,hy-.1,-.25],[x,hy-.1,.25],.2,.16,dark,WOOD);
    beam([x,Fb+.95,wz0+.3],[x,Fb+.95,wz1-.3],.12,.1,dark,WOOD);
  }
  for(const z of [wz0-.02,wz1+.02])beam([fx[0],Fb+.12,z],[fx[1],Fb+.12,z],.16,.16,dark,WOOD);
  beam([fx[0]+.05,hy,0],[fx[1]-.05,hy,0],.16,.2,mul(oak,.8),WOOD);
  const bx=t.cx,bronze=tint(0x4f4a3a);
  // Leave the mouth open so the clapper hangs visibly beneath the lip.
  lathe([bx,Fb+.92,0],[[.318,0],[.347,0],[.37,.02],[.36,.07],[.31,.13],[.27,.3],[.25,.5],[.22,.62],[.16,.7],[.08,.73],[0,.73]],18,bronze,BRASS);
  lathe([bx,Fb+.92,0],[[0,.62],[.2,.54],[.224,.3],[.318,0]],18,tint(0x1a1814),IRON);
  tube([bx,Fb+1.6,0],[bx,Fb+.862,0],.025,.02,tint(0x1c1b1a),IRON,5);
  lathe([bx,Fb+.796,0],[[0,0],[.05,.03],[.06,.08],[.04,.13],[0,.15]],8,tint(0x1c1b1a),IRON);
  for(const s of [-1,1])box(bx+s*.12,hy-.16,0,.04,.2,.12,tint(0x1c1b1a),IRON);
  // The wheel, inside the west frame, and the rope off it down the well.
  const wxp=wx0+.32,R=.5;
  for(let i=0;i<20;i++){
    const a0=i/20*TAU,a1=(i+1)/20*TAU;
    tube([wxp,hy+R*cos(a0),R*sin(a0)],[wxp,hy+R*cos(a1),R*sin(a1)],.035,.035,mul(oak,.85),WOOD,4);
  }
  for(let i=0;i<6;i++){const a=i/6*TAU+.3;tube([wxp,hy,0],[wxp,hy+R*cos(a),R*sin(a)],.025,.025,mul(oak,.85),WOOD,4)}
  tube([wxp-.1,hy,0],[fx[1],hy,0],.03,.03,tint(0x1c1b1a),IRON,5);
  const rope=tint(0x8a7a5a),zr=-R+.02;
  tube([wxp,hy,zr],[wxp,F0+2.4,zr],.016,.016,rope,CLOTH,5);
  aside(seed,()=>{
    lathe([wxp,Fb,zr],[[.026,0],[.061,0],[.069,.017],[.063,.032],[.024,.037],[.026,0]],10,agedGold,BRASS);
    lathe([bx,Fb+.957,0],[[.364,0],[.374,.013],[.361,.023]],18,agedGold,BRASS);
    lathe([bx,Fb+1.425,0],[[.248,0],[.255,.012],[.244,.023]],18,agedGold,BRASS);
    for(const s of [-1,1]){
      const x=bx+s*.118;
      tube([x,hy-.11,-.117],[x,hy-.11,.117],.034,.034,agedGold,BRASS,7,true);
      box(x,hy+.016,0,.065,.166,.222,tint(0x292420),IRON);
    }
  });
  // The sally, striped, and the tail looped up on itself.
  const sally=[tint(0x7a2a24),tint(0xd8d0c0),tint(0x2a3a6a)];
  for(let i=0;i<8;i++)tube([wxp,F0+2.4-i*.1,zr],[wxp,F0+2.3-i*.1,zr],.04,.04,mul(sally[i%3],.85),CLOTH,7);
  // Taper the grip back onto the rope at both ends. The tail turns
  // up through the whipping that fastens it below the sally.
  aside(seed,()=>{
    tube([wxp,F0+2.439,zr],[wxp,F0+2.4,zr],.013,.04,rope,CLOTH,7);
    tube([wxp,F0+1.6,zr],[wxp,F0+1.556,zr],.04,.01,rope,CLOTH,7);
    lathe([wxp+.013,F0+1.536,zr+.009],[[.021,-.017],[.041,-.011],[.041,.012],[.021,.02]],7,mul(rope,.64),CLOTH);
    const tail=[[0,1.6,0],[.023,1.18,.011],[.046,1.071,.026],[.087,1.05,.045],[.126,1.094,.062],[.118,1.3,.06],[.019,1.577,.014]];
    farMoulding(tail.map(([x,y,z])=>[wxp+x,F0+y,zr+z]),.016,rope,CLOTH,5);
  });
  skip(8);
  // The doors, both leaves standing open into the tower.
  const A=villageArch(0,1.1,2.6,.78),k=-t.T/2+.1,dc=o.doorColour;
  villageArchLeaf(W.left,A,-.55,0,1,k,.02,1.52,dc,0);
  villageArchLeaf(W.left,A,0,.55,-1,k,.02,1.52,dc,0);
  // Lanterns: one on a hook by the door, one left on the belfry floor.
  o.towerLamp=villageLanternGeometry({o:[X0,0,0],u:Z,n:X},-1.1,2.35,0);
  const bl=[X1-.18,Fb,Z0+.18];
  box(bl[0],bl[1]+.015,bl[2],.2,.03,.2,tint(0x1c1b1a),IRON);
  box(bl[0],bl[1]+.17,bl[2],.15,.26,.15,tint(0xffb36a,1.3),LAMP);
  tube([bl[0],bl[1]+.3,bl[2]],[bl[0],bl[1]+.42,bl[2]],.11,.015,tint(0x1c1b1a),IRON,4,true);
  for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]])box(bl[0]+dx*.08,bl[1]+.17,bl[2]+dz*.08,.02,.3,.02,tint(0x1c1b1a),IRON);
  o.belfryLamp=[bl[0],bl[1]+.2,bl[2]];
  // On the floor below: a bench, the board of peals rung, a bier in the corner, a bucket.
  const bench=mul(oak,.9);
  box(X0+.75,F0+.44,Z0+.18,1.2,.05,.3,bench,WOOD);
  for(const x of [X0+.3,X0+1.2])box(x,F0+.21,Z0+.18,.05,.42,.26,bench,WOOD);
  villageBlock({o:[0,0,Z0],u:X,n:Z},X0+.85,F0+1.55,.018,1.1,.7,.042,dark);
  for(let i=0;i<6;i++)villageBlock({o:[0,0,Z0],u:X,n:Z},X0+.85,F0+1.78-i*.09,.04,.9,.012,.004,tint(0x9a8a6a),BRASS);
  const bier=[X0+.6,F0,wz1+.45];
  for(const s of [-1,1]){
    const x=bier[0]-.366,z=bier[2]+s*.28;
    tube([x,F0+.199,z-.021],[x,F0+.199,z+.021],.2,.2,tint(0x1c1b1a),IRON,12,true);
    beam([bier[0]-.55,F0+.55,bier[2]+s*.25],[bier[0]+.45,F0+.55,bier[2]+s*.25],.05,.06,dark,WOOD);
    aside(8475,()=>{
      tube([x,F0+.199,z-s*.121],[x,F0+.199,z+s*.041],.031,.031,agedGold,BRASS,6,true);
      post(x,F0+.376,z-s*.075,.041,.384,.052,dark);
      post(bier[0]+.36,F0+.276,z-s*.03,.064,.558,.072,dark);
      beam([x,F0+.219,z-s*.075],[bier[0]+.298,F0+.547,z-s*.04],.031,.036,dark);
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        tube([x,F0+.199,z+s*.024],[x+.163*cos(a),F0+.199+.163*sin(a),z+s*.024],.007,.011,agedGold,BRASS,4);
      }
    });
  }
  for(let i=0;i<5;i++)beam([bier[0]-.5+i*.24,F0+.56,bier[2]-.3],[bier[0]-.5+i*.24,F0+.56,bier[2]+.3],.04,.04,dark,WOOD);
  lathe([wx0+.2,F0,wz0-.3],[[0,0],[.12,0],[.14,.26],[.13,.26],[0,.03]],9,tint(0x3a3a3a),IRON);
}

// ---- Inside the nave: limewashed walls, flagged floors stepping up to the chancel and the
// sanctuary, the roof's arch-braced trusses, a screen in the tower arch, box pews either
// side of the aisle, the font, pulpit, lectern and harmonium, the altar and its rail.
function villagePew(len,col){
  box(0,.44,.02,len-.04,.04,.4,col,WOOD);
  box(0,.38,.18,len-.04,.08,.025,mul(col,.9),WOOD);
  block([0,.71,-.21],[len-.04,0,0],[0,.51,-.06],[0,0,.028],col,WOOD);
  box(0,.97,-.25,len-.04,.05,.08,mul(col,1.05),WOOD);
  box(0,.8,-.326,len-.04,.025,.2,col,WOOD);
  box(0,.83,-.421,len-.04,.05,.015,col,WOOD);
  for(const e of [-1,1])villagePlate({o:[e*len/2,0,0],u:Z,n:[e,0,0]},[[.24,0],[.24,.47],[.16,.52],[-.08,.9],[-.18,1.03],[-.32,1.04],[-.42,.94],[-.42,0]],.025,-.025,mul(col,.95),WOOD);
  // Hassocks on the floor in front, books on the ledge behind.
  const cloth=[tint(0x6a2a26),tint(0x2f4a3a),tint(0x3a3f62),tint(0x6a5a3a)];
  for(let i=0;i<3;i++){
    if(rnd()<.2)continue;
    const x=(i-1)*len*.3+rnd(-.1,.1),fallen=rnd()<.25;
    if(fallen)block([x,.13,.48],[.28,0,0],[0,.0,.2],[0,.26,0],mul(pick(cloth),rnd(.8,1.1)),CLOTH);
    else box(x,.06,.46,.28,.12,.2,mul(pick(cloth),rnd(.8,1.1)),CLOTH);
  }
  for(let i=0;i<4;i++){
    if(rnd()<.35)continue;
    const x=(i-1.5)*len*.22+rnd(-.08,.08);
    box(x,.83,-.325,.12,.035,.168,mul(tint(0x2a1c18),rnd(.7,1.2)),CLOTH);
    face([x-.056,.818,-.41],[x+.056,.818,-.41],[x+.056,.842,-.41],[x-.056,.842,-.41],mul(Z,-1),tint(0xc4ac83),CLOTH,.112,.024);
    // The same stamped lozenge on each cover. A few marker ribbons
    // trail over the stop at the edge of the ledge.
    const p=(u,k)=>[x+u,.849,-.325+k];
    face(p(-.029,0),p(0,-.042),p(.029,0),p(0,.042),Y,agedGold,CLOTH,.05,.08);
    if(x>.25&&x<.5){
      const a=[x,.837,-.407],b=[x,.859,-.412],c=[x+.003,.861,-.436],d=[x+.017,.739,-.443];
      for(const [u,v] of [[a,b],[b,c],[c,d]])villageQuad(at(u,X,-.009),at(u,X,.009),at(v,X,.009),at(v,X,-.009),claret,CLOTH);
    }
  }
}
function villageFont(col){
  villageTurned([0,0,0],[[.62,0],[.62,.16],[.46,.16],[.46,.3],[0,.3]],8,mul(col,.9),ROCK);
  villageTurned([0,.3,0],[[.22,0],[.2,.5],[.32,.62],[.44,.66],[.46,.95],[.4,.95],[.38,.7],[0,.7]],8,col,ROCK);
  lathe([0,1.25,0],[[.448,-.009],[.47,.004],[.47,.04],[.12,.36],[.05,.4],[.06,.48],[0,.52]],8,villageWood.dark(),WOOD);
  tube([0,1.75,0],[0,1.8,0],.04,.04,tint(0x1c1b1a),IRON,6,true);
  aside(seed,()=>{
    const oak=tint(0x33231d);
    for(let i=0;i<8;i++){
      const a=i*PI/4,b=a+PI/8,n=[cos(b),0,sin(b)],u=cross(Y,n);
      beam([.467*cos(a),1.277,.467*sin(a)],[.081*cos(a),1.639,.081*sin(a)],.028,.029,oak);
      const face={o:[0,1.09,0],u,n};
      villageDisc(villageAt(face,0,0,.421),.094,8,mul(col,.56),ROCK,n);
      for(const s of [-1,1])
        villageMember(face,-.048,.048*s,.048,-.048*s,.023,.016+s*.001,.411,mul(col,1.19),ROCK);
    }
    lathe([0,1.278,0],[[.467,0],[.474,.012],[.434,.032]],8,agedGold,BRASS);
  });
}
function villagePulpit(col){
  lathe([0,0,0],[[.283,0],[.283,.06],[.214,.12],[.192,.18],[.18,.8],[.56,.977],[.56,1.02],[0,1.02]],6,col,WOOD);
  aside(seed,()=>{
    const dark=mul(col,.65),oak=mul(col,1.32);
    // Five panelled sides of a hexagon. Leave the sixth open at the
    // stair head, and turn the reading desk towards the congregation.
    for(let i=0;i<6;i++){
      const a=i*PI/3;
      post(.529*cos(a),1.557,.529*sin(a),.079,1.103,.079,oak,WOOD);
      if(i===4)continue;
      const n=[cos(a+PI/6),0,sin(a+PI/6)],W={o:[0,0,0],u:cross(Y,n),n};
      villageBlock(W,0,1.547,.46,.512,1.065,.056,col);
      villageBlock(W,0,2.079,.46,.555,.08,.132,oak);
      villageBlock(W,0,1.093,.461,.527,.082,.086,dark);
      const arch=villageArch(0,.338,1.952);
      villagePlate(W,villageArchShape(arch,1.207,4),.498,.485,dark,WOOD);
      villageMember(W,0,1.311,0,1.803,.043,.022,.493,oak);
      villageMember(W,-.11,1.651,.11,1.651,.044,.02,.493,oak);
      villageDisc(villageAt(W,0,1.651,.516),.033,8,agedGold,BRASS,n);
    }
    villagePut(0,0,2*PI/3,0,()=>{
      box(0,2.123,.454,.494,.046,.316,oak,WOOD);
      box(0,2.158,.454,.402,.025,.292,tint(0x5a2226),CLOTH);
      box(0,2.195,.443,.326,.051,.214,tint(0x2a1c18),CLOTH);
      box(0,2.195,.549,.307,.031,.009,tint(0xb6a288),CLOTH);
      box(.027,2.178,.585,.019,.01,.095,claret,CLOTH);
      box(.027,2.094,.631,.019,.174,.01,claret,CLOTH);
    });
    for(let i=0;i<4;i++){
      const z=-1.043+i*.176,y=.255*(i+1);
      box(0,(y-.03)/2,z,.571,y-.03,.176,dark,WOOD);
      box(0,y-.015,z-.006,.6,.03,.19,oak,WOOD);
    }
    for(const s of [-1,1]){
      const x=s*.269;
      post(x,.6,-1.052,.046,1.108,.046,col);
      beam([x,1.117,-1.052],[x,1.936,-.447],.051,.053,oak);
      for(let j=1;j<4;j++){
        const foot=.255*(j+1)-.007,grip=mix(1.117,1.936,j*.176/.605);
        post(x,(foot+grip)/2,-1.052+j*.176,.026,grip-foot,.026,col);
      }
    }
  });
  skip(24);
}
function villageLectern(col){
  for(const a of [0,PI/2])box(0,.04,0,a?.08:.6,.08,a?.6:.08,col,WOOD);
  post(0,.625,0,.1,1.15,.1,col,WOOD);
  block([0,1.2,0],[.62,0,0],[0,.22,-.36],[0,.03,.02],col,WOOD);
  // The bible lies open on it, a ribbon hanging.
  block([-.14,1.245,.01],[.27,0,0],[0,.17,-.28],[0,.035,.02],tint(0xc9c0aa),CLOTH);
  block([.14,1.245,.01],[.27,0,0],[0,.17,-.28],[0,.035,.02],tint(0xc4bba4),CLOTH);
  block([0,1.225,.0],[.58,0,0],[0,.19,-.31],[0,.012,.008],tint(0x2a1814),CLOTH);
  skip(2);
  aside(seed,()=>{
    box(0,.128,0,.172,.138,.172,mul(col,.72),WOOD);
    box(0,.219,0,.122,.054,.122,agedGold,BRASS);
    box(0,1.115,.168,.63,.054,.024,mul(col,1.17),WOOD);
    for(const s of [-1,1])beam([0,.876,0],[s*.235,1.183,0],.046,.044,col);
    // Fine red ruling, a gilt illuminated initial and broken lines of
    // ink on the open leaves. Keep the marks in the plane of the book.
    const ink=tint(0x48312a),rubric=tint(0x922b20),n=norm([0,.28,.17]);
    for(const s of [-1,1]){
      const line=(x,t,w,h,c,d=0)=>{
        const pt=(x,t)=>at([s*.14+x,1.2638+.17*t,.0208-.28*t],n,d);
        face(pt(x,t),pt(x+w,t),pt(x+w,t+h),pt(x,t+h),n,c,CLOTH,w,.33*h);
      };
      for(const t of [-.447,.441])line(-.12,t,.24,.006,rubric);
      for(const x of [-.12,.118])line(x,-.441,.002,.882,rubric);
      for(let i=0;i<14;i++){
        const t=.367-i*.056;
        const x=i<3?-.051:-.102,w=i%5===4?.061:.089;
        line(x,t,w,.012,i===0?rubric:ink);
        line(x+w+.009,t,(.095-x-w)*rnd(.71,1),.012,ink);
      }
      line(-.101,.259,.041,.128,rubric);
      line(-.087,.269,.008,.074,agedGold,.001);
      line(-.093,.343,.027,.019,agedGold,.001);
      line(-.087,.362,.008,.012,agedGold,.001);
    }
    // A narrow silk marker lies in the gutter and passes over the ledge.
    const fold=[[0,1.318,-.066],[0,1.18,.162],[0,1.141,.186],[.018,.953,.22]];
    for(let i=1;i<fold.length;i++){
      const a=fold[i-1],b=fold[i];
      villageQuad(at(a,X,-.012),at(b,X,-.012),at(b,X,.012),at(a,X,.012),claret,CLOTH);
    }
  });
}
function villageHarmonium(col){
  box(0,.42,0,1.15,.84,.5,col,WOOD);
  box(0,.9,.06,1.2,.12,.42,col,WOOD);
  // Five octaves and the high C. The ivory lips overhang a dark
  // key bed, with the sharps grouped in twos and threes above it.
  const ebony=tint(0x141210),ivory=tint(0xd8d0bc);
  box(0,.965,.207,1.003,.013,.152,ebony,WOOD);
  aside(217,()=>{
    for(let i=0;i<36;i++){
      const x=i/36-.5,l=x+.001,r=x+1/36-.001,key=mul(ivory,rnd(.83,1.04));
      face([l,.973,.284],[r,.973,.284],[r,.973,.13],[l,.973,.13],Y,key,GLASS,r-l,.154);
      villageQuad([l,.957,.282],[r,.957,.282],[r,.973,.284],[l,.973,.284],key,GLASS,r-l,.016);
      if(i%7&&i%7!==3)box(x,.976,.178,.015,.019,.084,ebony,CHAR);
    }
    for(const s of [-1,1])box(.524*s,.968,.205,.046,.042,.163,col,WOOD);
  });
  skip(28);
  box(0,1.173,-.15,1.15,.43,.08,col,WOOD);
  block([0,1.12,.0],[.6,0,0],[0,.3,-.08],[0,0,.01],tint(0xcfc6b0),CLOTH);
  for(const e of [-1,1])block([e*.2,.14,.3],[.24,0,0],[0,.04,.2],[0,.02,0],tint(0x3a2a20),CLOTH);
  // Its stool.
  box(0,.5,.62,.5,.05,.32,col,WOOD);
  for(const sx of [-1,1])for(const sz of [-1,1])post(sx*.2,.25,.62+sz*.12,.04,.5,.04,col,WOOD);
  aside(1886,()=>{
    // Inlaid reeds in the soundboard, rack, ceramic stop faces and
    // ruled leaves. The top of the case stays below the chancel sill.
    const pale=tint(0xc7bda1),ink=tint(0x291f1b);
    box(0,1.401,-.15,1.24,.061,.166,col,WOOD);
    box(0,1.357,-.086,1.15,.027,.086,agedGold,BRASS);
    box(0,.988,-.042,.71,.054,.194,col,WOOD);
    for(let i=-9;i<=9;i++){
      const h=.259-.016*abs(i);
      post(i*.053,1.33-h/2,-.106,.026,h,.019,mul(agedGold,.75),BRASS);
    }
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const x=s*(.35+.082*j);
        tube([x,1.055,-.13],[x,1.055,.003],.014,.024,ink,WOOD,5);
        tube([x,1.055,0],[x,1.055,.026],.031,.026,pale,PLASTER,6,true);
        villageDisc([x,1.055,.027],.009,6,ink,IRON,Z);
      }
      beam([s*.2,.149,.292],[s*.2,.167,.385],.013,.184,agedGold,BRASS);
      const point=(x,y)=>[s*.151+x,y,.007-(y-1.12)*.08/.3];
      for(const h of [1.194,1.103])for(let i=0;i<5;i++){
        const y=h-i*.015;
        villageQuad(point(-.107,y),point(.107,y),point(.107,y+.003),point(-.107,y+.003),ink,CLOTH);
      }
      skip(10);
    }
    box(0,.546,.62,.462,.048,.297,claret,CLOTH);
    for(const x of [-.267,.267])beam([x,1.003,.045],[x,1.058,.024],.007,.012,agedGold,BRASS);
  });
}
// The altar rail from z0 to z1 at x, standing on y.
function villageAltarRail(x,z0,z1,y,col){
  beam([x,y+.74,z0],[x,y+.74,z1],.06,.12,col,WOOD);
  beam([x,y+.04,z0],[x,y+.04,z1],.06,.08,col,WOOD);
  for(let z=z0+.11;z<z1-.086;z+=.16)lathe([x,y+.069,z],[[.025,0],[.035,.1],[.02,.3],[.035,.5],[.02,.645]],6,col,WOOD);
  for(const z of [z0,z1])post(x,y+.42,z,.1,.84,.1,col,WOOD);
}
// The corona: an iron hoop of candles on chains from the ridge. Returns its middle.
const villageCoronaLevel=3.94;
function villageCorona(c,top){
  const iron=tint(0x1c1b1a),R=.55;
  for(let i=0;i<16;i++){const a0=i/16*TAU,a1=(i+1)/16*TAU;tube(add(c,[R*cos(a0),0,R*sin(a0)]),add(c,[R*cos(a1),0,R*sin(a1)]),.02,.02,iron,IRON,4)}
  const hook=add(c,[0,.75,0]);
  for(let i=0;i<4;i++){const a=i/4*TAU+PI/8;tube(add(c,[R*cos(a),0,R*sin(a)]),hook,.006,.006,iron,IRON,3)}
  tube(hook,[c[0],top,c[2]],.009,.009,iron,IRON,3);
  for(let i=0;i<8;i++){const a=i/8*TAU;villageCandle(add(c,[R*cos(a),.01,R*sin(a)]),i!==3,.16,1.64)}
  return c;
}
function villageChapelInside(o){
  const W=villageWalls(o),T=o.T,hw=o.w/2,hd=o.d/2,E=o.E,F0=o.F0,xi=hw-T,zi=hd-T,tp=Math.tan(o.pitch*PI/180),R=E+hd*tp;
  const lime=mul(tint(0xb8b1a1),rnd(.92,1.02)),oak=villageWood.oak(),dark=villageWood.dark(),dressed=o.dressed;
  // Limewash on the inner faces, the openings left bare.
  for(const [name,w] of Object.entries(W)){
    const side=name==='left'||name==='right',a0=side?-zi:-xi,a1=side?zi:xi;
    const ops=o.openings.filter(p=>p.wall===name),holes=ops.map(p=>[p.a-p.w/2,p.a+p.w/2,p.y0,p.y1]);
    const top=side?a=>E+(hd-abs(a))*tp-.12:()=>E,wash=mul(lime,rnd(.95,1.03));
    villagePanel(w,a0,a1,F0,top,side?[0]:[],holes,-T/2-.012,-T/2,wash,PLASTER);
    for(const p of ops)villageArchHead(w,villageArch(p.a,p.w,p.y1,p.door?.78:1),-T/2,-T/2-.012,wash,PLASTER);
    // Damp creeping up from the floor.
    for(let i=0;i<4;i++){const a=rnd(a0+.3,a1-.3),l=rnd(.4,1.2);if(!holes.some(h=>a+l/2>h[0]&&a-l/2<h[1]&&h[2]<1))villageBlock(w,a,F0+rnd(.15,.35),-T/2-.014,l,rnd(.2,.5),.002,mul(lime,.7),PLASTER)}
  }
  // Floors: flags in the nave, a step up to the chancel and another to the sanctuary, where
  // the tiles are red, black and buff.
  villageFlags(-xi,3.4,-zi,zi,F0,tint(0x5d5953));
  villageFlags(3.5,5.2,-zi,zi,F0+.15,tint(0x66625b));
  const stepCol=mul(dressed,.85);
  box(3.45,(F0+F0+.15)/2,0,.1,.15,2*zi,stepCol,ROCK);box(5.25,F0+.225,0,.1,.15,2*zi,stepCol,ROCK);
  box(5.25,F0+.075,0,.1,.15,2*zi,stepCol,ROCK);
  const tiles=[tint(0x6a2c22),tint(0x1c1a18),tint(0x9a8a6a)];
  // Only the upper faces show above the mortar. The saved triangles pay
  // for the coloured quarries in the three lancets over the altar.
  for(let x=5.3,i=0;x<xi-.01;x+=.15,i++)for(let z=-zi,j=0;z<zi-.01;z+=.15,j++){
    const col=mul(tiles[(i+j)%2?1:((i>>1)+(j>>1))%2?0:2],rnd(.85,1.08));
    const y=F0+.3,a=x+.002,b=min(x+.148,xi),c=z+.002,d=min(z+.148,zi);
    face([a,y,c],[b,y,c],[b,y,d],[a,y,d],Y,col,ROCK,b-a,d-c,rnd(0,8),rnd(0,8)+3);
  }
  box((5.3+xi)/2,F0+.279,0,xi-5.3,.04,2*zi,tint(0x1a1816),ROCK);
  // The roof's trusses: principals under the boarding, collars, wall posts on stone corbels
  // and arch braces curving up to the collars; purlins, plates and the ridge.
  for(const x of [-5.6,-3.2,0,3.2,5.6]){
    const yc=R-2.5,zc=2.5/tp;
    for(const s of [-1,1]){
      const n=norm([0,1,s*tp]),P=z=>sub([x,R-abs(z)*tp,z],mul(n,.13));
      beam(P(s*(zi+.1)),P(s*.06),.24,.15,mul(dark,rnd(.9,1.1)),WOOD,n);
      post(x,E-.7,s*(zi-.08),.15,1.5,.15,dark,WOOD);
      box(x,E-1.52,s*(zi-.1),.28,.18,.26,dressed,ROCK);
      box(x,E-1.68,s*(zi-.05),.2,.14,.16,dressed,ROCK);
      let prev=[x,E-1.38,s*(zi-.16)];
      for(let i=1;i<=9;i++){
        const a=i/9*PI/2,q=[x,mix(E-1.38,yc-.1,sin(a)),s*mix(zi-.16,zc*.3,1-cos(a))];
        beam(prev,q,.14,.17,dark,WOOD,X);prev=q;
      }
    }
    beam([x,yc,-zc+.1],[x,yc,zc-.1],.2,.15,dark,WOOD);
    post(x,(yc+.1+R-.45)/2,0,.12,R-.55-yc,.12,dark,WOOD);
  }
  for(const s of [-1,1]){
    const n=norm([0,1,s*tp]);
    for(const f of [.36,.7]){const z=s*zi*f;beam(sub([-xi,R-abs(z)*tp,z],mul(n,.18)),sub([xi,R-abs(z)*tp,z],mul(n,.18)),.18,.14,dark,WOOD,n)}
    beam([-xi,E+.05,s*(zi-.02)],[xi,E+.05,s*(zi-.02)],.2,.24,dark,WOOD);
  }
  beam([-xi,R-.2,0],[xi,R-.2,0],.26,.07,dark,WOOD);
  // The screen across the tower arch: panels below, balusters, boards in the head.
  {
    const w=W.left,A=villageArch(0,1.5,3.6,.78),k=-T/2+.05;
    villageBlock(w,0,F0+.52,k,1.5,1.04,.05,mul(oak,.85));
    for(const a of [-.375,.375])villageBlock(w,a,F0+.52,k-.03,.5,.7,.01,mul(oak,.75));
    villageBlock(w,0,F0+1.06,k-.01,1.52,.08,.08,oak);
    villageBlock(w,0,A.ys,k-.01,1.52,.1,.08,oak);
    for(let a=-.68;a<=.69;a+=.125)lathe(villageAt(w,a,F0+1.1,k),[[.025,0],[.035,.12],[.02,.5],[.035,.9],[.025,A.ys-F0-1.15],[0,A.ys-F0-1.15]],6,oak,WOOD);
    // The arch curve already includes both endpoints of the spring line.
    villageFan(w,A.curve(8),k,mul(w.n,-1),mul(oak,.8),WOOD);
  }
  // Box pews in two blocks with a cross aisle by the door.
  const pewCol=mul(villageWood.oak(),.95);
  for(const x of [-5.4,-4.45,-3.5,-.3,.65,1.6])for(const s of [-1,1])villagePut(x,s*1.78,-PI/2,F0,()=>villagePew(2.25,pewCol));
  villagePut(-1.9,-2.05,0,F0,()=>villageFont(mul(dressed,.95)));
  villagePut(2.75,2.35,0,F0,()=>villagePulpit(dark));
  villagePut(2.75,-2.1,PI/2+.15,F0,()=>villageLectern(dark));
  villagePut(4.3,2.5,PI,F0+.15,()=>villageHarmonium(mul(dark,1.1)));
  // A chair and a chest for the vestments in the chancel's south side.
  villagePut(4.25,-1.9,.2,F0+.15,()=>villageChair(dark));
  villagePut(3.95,-2.65,0,F0+.15,()=>villageChest(.9,.45,.5,dark));
  // The altar: a frontal, fair linen, a brass cross between two candles, dead flowers.
  const ax=xi-.42,ay=F0+.3;
  box(ax,ay+.47,0,.7,.94,1.9,mul(oak,.8),WOOD);
  box(ax-.36,ay+.55,0,.02,.8,1.92,tint(0x5a1a1e),CLOTH);
  aside(1898,()=>{
    const p=(z,h)=>[ax-.372,ay+h,z];
    face(p(-.95,.94),p(.95,.94),p(.95,.15),p(-.95,.15),[-1,0,0],tint(0x732035),BROCADE);
    box(ax-.385,ay+.61,0,.025,.104,.167,agedGold,BRASS);
    makersMark([ax-.4,ay+.61,0],Z,mul(Y,-1),.141);
    chalice([ax-.14,ay+.962,.32]);
    // An empty paten. Its rolled lip and the shallow engraved band
    // under the cross catch the last light on the altar.
    const dish=[ax-.102,ay+.961,-.302];
    lathe(dish,[[.082,0],[.142,.013],[.144,.022],[.136,.026],[.101,.009],[0,.007]],16,tint(0xad8b5e),BRASS);
    lathe(dish,[[.122,.018],[.126,.022]],16,tint(0x886633),BRASS);
    for(const dh of [1.005,1.119])box(ax+.177,ay+dh,0,.012,.009,1.47,agedGold,BRASS);
    for(const z of [-.659,-.365,0,.365,.659]){
      const c=[ax+.172,ay+1.062,z],n=mul(X,-1);
      tube(at(c,X,.01),at(c,n,.012),.041,.033,agedGold,BRASS,8,true);
      villageDisc(at(c,n,.014),.024,8,tint(0x822134),GARNET,n);
    }
  });
  box(ax-.365,ay+.88,0,.02,.12,1.92,tint(0x8a6a2a),CLOTH);
  for(const z of [-.5,0,.5])box(ax-.37,ay+.55,z,.02,.7,.08,tint(0x8a6a2a),CLOTH);
  box(ax,ay+.955,0,.76,.012,2.0,tint(0xcfc8b8),CLOTH);
  box(ax+.25,ay+1.06,0,.14,.2,1.5,mul(oak,.85),WOOD);
  const brass=tint(0x8a6a32);
  box(ax+.25,ay+1.55,0,.038,.75,.06,brass,BRASS);box(ax+.25,ay+1.68,0,.03,.06,.36,brass,BRASS);
  lathe([ax+.25,ay+1.16,0],[[.12,0],[.12,.018],[.093,.028],[.057,.083],[.067,.097],[.067,.113],[0,.12]],10,brass,BRASS);
  aside(seed,()=>{
    // The chancel cross has a garnet boss and flared terminals. Keep
    // the brasswork clear of the flower stems and the two candles.
    const centre=[ax+.25,ay+1.68,0],out=mul(X,-1);
    for(const d of [Z,mul(Z,-1),Y]){
      const end=at(centre,d,d===Y?.245:.18);
      tube(at(end,d,-.03),at(end,d,.013),.037,.054,brass,BRASS,8,true);
      tube(at(end,d,.012),at(end,d,.033),.057,.033,agedGold,BRASS,8,true);
    }
    tube(centre,at(centre,out,.031),.067,.059,agedGold,BRASS,10,true);
    tube(at(centre,out,.031),at(centre,out,.05),.046,.033,tint(0x731526),GARNET,8,true);
  });
  o.altarFlames=[];
  for(const s of [-1,1])o.altarFlames.push(villageCandle([ax+.2,ay+1.16,s*.55],true,.32));
  for(const s of [-1,1]){
    const v=[ax+.1,ay+.96,s*.85];
    lathe(v,[[.05,0],[.06,.08],[.04,.2],[.05,.24],[0,.24]],8,brass,BRASS);
    for(let i=0;i<6;i++){
      const tip=add(v,[rnd(-.12,.12),rnd(.38,.6),rnd(-.12,.12)]);
      tube(add(v,[0,.22,0]),tip,.006,.002,tint(0x3a3226),BARK,3);
      if(i%3===0)aside(seed,()=>driedRose(tip,.046));
    }
  }
  villageAltarRail(5.0,-zi+.05,-.45,F0+.15,oak);
  villageAltarRail(5.0,.45,zi-.05,F0+.15,oak);
  for(const s of [-1,1]){
    const z=s*(zi/2+.2);
    box(4.72,F0+.19,z,.3,.08,zi-.6,tint(0x5a1a1e),CLOTH);
    aside(seed,()=>{
      for(const e of [-1,1])box(4.72+e*.146,F0+.212,z,.014,.02,zi-.602,agedGold,CLOTH);
    });
  }
  // The corona over the cross aisle, a hymn board and two tablets on the walls.
  o.corona=villageCorona([-1.9,villageCoronaLevel,0],R-.3);
  const hb=W.back,kb=-T/2;
  villageBlock(hb,2.6,2.1,kb-.021,.55,.95,.049,dark);
  for(let i=0;i<4;i++){
    villageBlock(hb,2.6,2.42-i*.2,kb-.05,.42,.13,.01,tint(0x161412),CHAR);
    for(let j=0;j<3;j++)if(rnd()<.85)villageBlock(hb,2.48+j*.12,2.42-i*.2,kb-.056,.07,.1,.004,tint(0xd8d0c0),CLOTH);
  }
  // Memorials on the side walls, and on the west wall the boards that record what was given to
  // the poor of a parish nobody lives in.
  [[W.back,-3.2,2.6],[W.front,3.2,2.7],[W.back,0,2.2]].forEach(([w,a,y],i)=>{skip(19);aside(farSeed('village/tablet'+i),()=>villageTablet(w,a,y,-T/2,.27,.42,i))});
  aside(farSeed('village/boards'),()=>{for(const e of [-1,1])villageTablet(W.left,e*1.78,3.02,-T/2,.5,.66,3)});
  // The north door, standing open into the nave.
  const D=o.openings.find(p=>p.wall==='front'&&p.door),DA=villageArch(D.a,D.w,D.y1,.78);
  villageArchLeaf(W.front,DA,D.a-D.w/2,D.a+D.w/2,1,-T/2+.12,F0+.01,1.5,o.doorColour,0);
  villageBlock(W.front,D.a,F0/2,0,D.w,F0,T,mul(dressed,.85),ROCK);
}
// A tablet on an inside wall whose face is at k, half b wide and h high about (a, y): a pale
// slab lettered in black on a dark ground, under a pediment. kind 3 is a painted board instead,
// black with gilt letters.
function villageTablet(W,a,y,k,b,h,kind){
  // Let the back into the 12 mm limewash, but leave the whole face
  // of the pediment and its wreath proud of the finished wall.
  const board=kind===3,In={o:W.o,u:W.u,n:mul(W.n,-1)},K=-k+.008,at=(u,v)=>[a+u,y+v];
  const ground=board?tint(0x3a281c):tint(0x26282c),slab=board?tint(0x0f1010):mul(tint(0xc9c4b8),rnd(.86,1)),ink=board?agedGold:tint(0x24211f),frame=board?tint(0x5a3d28):mul(tint(0x98928a),rnd(.85,1));
  const gm=board?WOOD:SLATE,fm=board?WOOD:ROCK,tip=h+(kind===1?.2:.27);
  const shape=(o,t)=>kind===1?[[-b-o,-h-o],[b+o,-h-o],[b+o,h+o*.4],[b*.62,h+t*.62+o],[0,h+t+o],[-b*.62,h+t*.62+o],[-b-o,h+o*.4]]:[[-b-o,-h-o],[b+o,-h-o],[b+o,h+o],[0,h+t+o],[-b-o,h+o]];
  villagePlate(In,shape(.075,tip-h).map(([u,v])=>at(u,v)),K+.022,K-.004,ground,gm);
  villagePlate(In,[at(-b,-h),at(b,-h),at(b,h-.02),at(-b,h-.02)],K+.045,K+.02,slab,board?CLOTH:PLASTER);
  // The cornice between slab and pediment, a sill on two brackets.
  villageBlock(In,a,y+h+.012,K+.045,2*b+.13,.045,.09,frame,fm);
  villageBlock(In,a,y-h-.035,K+.045,2*b+.13,.04,.09,frame,fm);
  for(const e of [-1,1]){
    villageBlock(In,a+e*(b+.03),y-.01,K+.03,.05,2*h,.05,frame,fm);
    villagePlate(In,[at(e*b*.72-.035,-h-.055),at(e*b*.72+.035,-h-.055),at(e*b*.72+.012,-h-.15),at(e*b*.72-.012,-h-.15)],K+.06,K,frame,fm);
  }
  // In the pediment a wreath, or a plain boss on the boards.
  const c=at(0,h+(tip-h)*.42),r=(tip-h)*(board?.16:.24);
  if(board)villageDisc(villageAt(In,...c,K+.026),r,8,ink,BRASS,In.n);
  else for(let i=0;i<9;i++){const p=i/9*TAU,q=(i+1)/9*TAU;tube(villageAt(In,c[0]+r*cos(p),c[1]+r*sin(p),K+.028),villageAt(In,c[0]+r*cos(q),c[1]+r*sin(q),K+.028),.011,.011,frame,ROCK,4)}
  // The lettering: a heading, then lines of words, centred on a tablet and ranged on a board.
  const rows=board?11:8,pitch=(2*h-.16)/rows;
  for(let i=0;i<rows;i++){
    const v=h-.085-i*pitch,big=i===0,words=[];
    let l=0;
    const most=2*b*(big?.62:i===rows-1&&!board?.4:board?.84:rnd(.6,.84));
    while(l<most-.03){const q=min(most-l,big?rnd(.09,.16):rnd(.025,.1));words.push([l,q]);l+=q+.018}
    const x0=board&&!big?-b*.86:-l/2,t=big?.026:.0125;
    for(const [u,q] of words){
      const d=rnd(-.0015,.0015),A=(m,o)=>villageAt(In,a+x0+m,y+v+d+o,K+.0475);
      villageQuad(...(dot(cross(In.u,Y),In.n)>0?[A(u,-t/2),A(u+q,-t/2),A(u+q,t/2),A(u,t/2)]:[A(u+q,-t/2),A(u,-t/2),A(u,t/2),A(u+q,t/2)]),mul(ink,rnd(.65,1.1)),board?BRASS:CHAR);
    }
  }
}
// The glass in the chapel's windows: clear quarries in the nave and the tower, colour in the
// three lights of the east window. Built in the world, in the chapel's frame.
function villageStainedGlass(W,A,y0,poly){
  // Split a convex pane along the lead lines. Reusing each intersection
  // leaves neither holes nor overlapping layers of translucent glass.
  const split=(rest,s,emit)=>{
    const axis=([x,y])=>s*(x-A.a)-(y-y0)/quarrySlope;
    for(let c=firstLead(A,y0)+quarryPitch;rest.length>=3;c+=quarryPitch){
      const pane=[],next=[];
      for(let i=0;i<rest.length;i++){
        const a=rest[i],b=rest[(i+1)%rest.length],da=axis(a)-c,db=axis(b)-c;
        (da<=0?pane:next).push(a);
        if((da<=0)!==(db<=0)){
          const t=da/(da-db),q=[mix(a[0],b[0],t),mix(a[1],b[1],t)];
          pane.push(q);next.push(q);
        }
      }
      if(pane.length>=3)emit(pane,c-.5*quarryPitch);
      rest=next;
    }
  };
  const ruby=tint(0xc1263d,.17),amber=tint(0xc79753,.19),blue=tint(0x4269aa,.145),smoke=tint(0x766385,.11);
  split(poly,1,(strip,u)=>split(strip,-1,(pane,v)=>{
    const x=abs(u-v)/2,h=-(u+v)*quarrySlope/2;
    // A row of garnet lozenges in an amber border, higher in the centre light.
    const pitch=A.a===0?.91:.72;
    const d=x/.24+abs(h/pitch-Math.round(h/pitch))/.44;
    const col=x>A.w/2-.05||d<.24||abs(d-1)<.16?amber:d<1?ruby:A.a===0?blue:smoke;
    villageFan(W,pane,0,W.n,col,GLASS);
  }));
}
function villageChapelGlass(o){
  const W=villageWalls(o),clear=tint(0xf0a060,.07);
  for(const p of o.openings){
    if(p.door)continue;
    const w=W[p.wall],A=villageArch(p.a,p.w,p.y1,1),poly=villageArchShape(A,p.y0,8);
    if(p.wall==='right')villageStainedGlass(w,A,p.y0,poly);
    else villageFan(w,poly,0,w.n,clear,GLASS);
  }
  const TW=villageTowerWalls();
  for(const p of villageTowerOpenings())if(p.kind==='slit'){
    const A=villageArch(p.a,p.w,p.y1,p.f);
    villageFan(TW[p.wall],villageArchShape(A,p.y0),0,TW[p.wall].n,clear,GLASS);
  }
}

// ---- The chapel as a whole: its colours, its kit, the small things round its doors, and
// in the world its walls, floors, stair, rooms and lights.
const villageChapelHouse=Object.assign({},villageNave,{x:villageChapel.x,z:villageChapel.z,turn:0});
function villageChapelPrepare(o){
  o.openings=villageNave.openings.map(([wall,a,y0,y1,w,kind])=>({wall,a,y0,y1,w,door:kind==='door'}));
  aside(farSeed('village/chapel/colours'),()=>{
    o.wallColour=villageColours.stone();
    o.dressed=mul(tint(0x8a857a),rnd(.9,1));
    o.doorColour=mul(tint(0x3a2c22),rnd(.9,1.1));
    o.frameColour=mul(villageColours.paint(),rnd(.8,1));
  });
  o.frame=villageFrame(o.x,o.z,o.ground,o.turn);
  o.doorAt=o.openings.find(p=>p.door&&p.wall==='front');
}
// The porch's lantern, on its bracket beside the arch: where its glass is.
const villageChapelPorchLamp=()=>{const P=villageChapelPorch;return [(P.x0+P.x1)/2+1.08,2.35-.02-.2,P.z1+.34]};
// The step and sill at the tower door, the lantern at the porch, a scraper; outside both
// doors a mat of trodden straw frozen into the frost.
function villageChapelOutside(o,lod){
  const t=villageSteeple,P=villageChapelPorch,xm=(P.x0+P.x1)/2;
  box(t.x0-.24,.075,0,.48,.15,1.5,mul(tint(0x67635b),rnd(.9,1.05)),ROCK);
  box(t.x0+t.T/2,o.F0/2,0,t.T,o.F0,1.1,mul(o.dressed,.85),ROCK);
  villageLanternGeometry({o:[xm,0,P.z1],u:X,n:Z},1.08,2.35,0);
  if(lod)return;
  const ground=villageGroundAt(o.x,o.z,o.ground);
  for(const [x,z,w,d] of [[t.x0-.859,0,.7,1.2],[xm,P.z1+.75,1.3,.6]])for(let i=0;i<40;i++){
    const u=x+rnd(-w/2,w/2),v=z+rnd(-d/2,d/2),a=rnd(TAU),l=rnd(.08,.22),j=u+cos(a)*l,k=v+sin(a)*l;
    tube([u,ground(u,v)+.005,v],[j,ground(j,k)+.003,k],.004,.004,mul(tint(0x8a7a4a),rnd(.6,1.1)),GRASS,3);
  }
  box(t.x0-.15,.08,.95,.05,.1,.3,tint(0x1c1b1a),IRON);
  aside(seed,()=>{
    for(const z of [.835,1.065])box(t.x0-.15,.021,z,.035,.144,.033,tint(0x1c1b1a),IRON);
  });
}
// Paired slopes meet the roof, so these little lead lanterns stand on the
// slates without cutting new holes into the vaulted nave. The cheeks stop
// at the pitch line instead of poking through the ceiling. Keep the large
// forms in the distant kit as they can be seen across the ash field.
function villageNaveLanterns(o,lod){
  const {R,tp}=villageRoofShape(o);
  const lead=tint(0x41454b),iron=tint(0x2c2929),trim=mul(o.dressed,1.09);
  for(const s of [-1,1])for(const x of s>0?[-4.33,0,4.33]:[-3.25,3.25]){
    const z=2.36,y=R-z*tp+.055,half=.65,shoulder=.86,crown=1.8;
    const W={o:[x,y,s*z],u:X,n:mul(Z,s)};
    const p=(u,v,k=0)=>villageAt(W,u,v,k);
    const valley=h=>-(h+.055)/tp;
    const polygon=[[-half,0],[half,0],[half,shoulder],[0,crown],[-half,shoulder]];
    villageFan(W,polygon,0,W.n,lead,SLATE);
    for(const e of [-1,1]){
      const cheek={o:p(e*half,0),u:W.n,n:mul(X,e)};
      villageFan(cheek,[[0,0],[0,shoulder],[valley(shoulder),shoulder]],0,cheek.n,lead,SLATE);
      const q=e*(half+.103),v=shoulder-.126;
      const A=p(q,v,.153),B=p(0,crown+.023,.153),C=p(0,crown+.023,valley(crown)),D=p(q,v,valley(v));
      if(e*s<0)villageSlab(A,B,C,D,.066,lead,SLATE,.98,1.25);
      else villageSlab(B,A,D,C,.066,lead,SLATE,.98,1.25);
      beam(A,B,.105,.121,trim,ROCK,W.n);
    }
    villageBlock(W,0,.156,.043,1.39,.128,.174,trim,ROCK);
    const arch=villageArch(0,.83,1.45,.89);
    villageFan(W,villageArchShape(arch,.203,4),.009,W.n,iron,IRON);
    if(!lod){
      const head=arch.curve(4),inset=.063;
      for(let i=1;i<head.length;i++)
        villageMember(W,...head[i-1],...head[i],.066,inset,0,trim,ROCK);
      for(const e of [-1,1]){
        villageBlock(W,e*.412,(arch.ys+.216)/2,.029,.068,arch.ys-.216,.07,trim,ROCK);
        villageBlock(W,e*.41,arch.ys,.045,.124,.071,.099,trim,ROCK);
      }
      tube(p(0,crown+.012,.145),p(0,crown+.393,.145),.052,0,iron,IRON,5);
      tube(p(0,crown+.054,.145),p(0,crown+.16,.145),.087,.054,agedGold,BRASS,6,true);
      villageDisc(p(0,1.133,.019),.11,8,tint(0x883539,.28),LAMP,W.n);
    }
    for(const e of [-1,1]){
      const little=villageArch(e*.193,.307,.985,.83);
      villageFan(W,villageArchShape(little,.26,3),.021,W.n,tint(0xe59051,.175),LAMP);
      if(!lod){
        villageBlock(W,e*.193,.513,.03,.31,.034,.024,iron,IRON);
        villageBlock(W,e*.193,.561,.029,.017,.606,.023,iron,IRON);
      }
    }
  }
  if(lod)return;
  // Cast ridge crest. Silhouette cutouts are two-sided sheets apart from
  // the turned finials seen edge-on from the churchyard.
  const W={o:[0,R+.18,0],u:X,n:Z},n=21;
  for(const h of [0,.285])villageBlock(W,-.095,h,0,12.83,.052,.06,iron,IRON);
  for(let i=0;i<n;i++){
    const x=mix(-6.5,6.31,(i+.5)/n),tip=i%3===1?.727:.497;
    const leaf=points=>{
      for(const e of [-1,1])villageFan(W,points.map(([u,v])=>[x+u,v]),e*.013,mul(Z,e),iron,IRON);
    };
    for(const e of [-1,1]){
      leaf([[0,.012],[.11*e,.21],[.286*e,.271],[.132*e,.095]]);
      leaf([[0,.28],[.081*e,.394],[.197*e,.42],[.126*e,.297]]);
    }
    leaf([[0,tip],[.056,.284],[0,.017],[-.056,.284]]);
    if(i%3===1)tube([x,R+.467,0],[x,R+.8,0],.046,.028,agedGold,BRASS,5);
  }
}

// A timber chancel arch springing from the two corbels at the last
// full truss. Its suspended spandrels stay entirely above the pulpit,
// the lectern and their walkable floor. Open in the middle for the rose.
function villageChancelArch(o){
  const {R}=villageRoofShape(o),beamY=R-2.5;
  const W={o:[3.2,0,0],u:Z,n:mul(X,-1)};
  const arch=villageArch(0,5.4,beamY-.31,.566),path=arch.curve(10);
  const dark=tint(0x341f1b),oak=tint(0x744735),gold=tint(0xd8a055);
  const p=(z,y,k)=>villageAt(W,z,y,k);
  for(const [i,[a,b]] of path.slice(1).entries()){
    const [u,v]=path[i];
    villageMember(W,u,v,a,b,.182,.211,-.09,dark);
    villageMember(W,u,v,a,b,.063,.043,.119,gold,BRASS);
    const mid=(a+u)/2,h=(v+b)/2;
    if(h<beamY-.51){
      villageBlock(W,mid,(beamY+h)/2,.032,.064,beamY-h,.069,oak);
      villageBlock(W,mid,h+.125,.036,.091,.061,.099,gold,BRASS);
    }
  }
  villageBlock(W,0,beamY-.041,.036,5.51,.163,.227,dark);
  villageBlock(W,0,beamY+.044,.038,5.61,.054,.258,gold,BRASS);
  villageBlock(W,0,beamY-.158,.024,5.435,.067,.222,oak);
  for(const s of [-1,1]){
    const a=s*2.699;
    villageBlock(W,a,3.9,.01,.2,1.22,.193,dark);
    villageBlock(W,a,4.009,.01,.341,.131,.26,oak);
    villageBlock(W,a,3.88,.01,.291,.083,.219,gold,BRASS);
    villageBlock(W,a,3.386,.01,.278,.117,.261,oak);
    villageBlock(W,a,4.204,.01,.233,.289,.212,oak);
    // Short pleated velvet pendants, gathered over a brass rod. Cut the
    // hem at the folds so there is no gap between the braid and the cloth.
    const center=s*2.264,y=5.626;
    tube(p(center-.443,y,.26),p(center+.443,y,.26),.032,.032,gold,BRASS,6,true);
    for(const e of [-1,1]){
      const z=center+e*.351;
      tube(p(z,y,.266),p(z,beamY,.103),.016,.016,dark,IRON,4);
    }
    const hem=t=>3.216+abs(t-.5)*.67;
    const fold=(t,v,d=0)=>p(center+(t-.5)*.691,v,.269+d+.04*sin(t*TAU*3)*(y-v)/(y-hem(t)));
    for(let i=0;i<12;i++){
      const l=i/12,r=(i+1)/12,A=fold(l,hem(l)),B=fold(r,hem(r));
      const C=fold(r,y),D=fold(l,y),velvet=mul(claret,.86+.16*cos(i*PI/2));
      for(const e of [-1,1])
        face(A,B,C,D,mul(W.n,e),velvet,BROCADE,1/12,1.88,l,0);
      tube(A,B,.021,.021,gold,BRASS,4);
      for(const v of [3.788,5.426])tube(fold(l,v,.009),fold(r,v,.009),.012,.012,gold,BRASS,4);
    }
    lathe(fold(.5,hem(.5)),[[0,-.213],[.067,-.19],[.021,-.092],[.046,-.046],[.018,0]],6,gold,CLOTH);
    // Embroidered saltire. Follow the folds rather than sinking through.
    for(const e of [-1,1])for(let i=2;i<10;i++){
      const point=t=>fold(t,4.634+e*(t-.5)*1.67,.012);
      beam(point(i/12),point((i+1)/12),.029,.017,gold,BRASS);
    }
    // An ornamental stop on the apex, keyed into the collar.
    villageMember(W,0,beamY-.19,s*.344,beamY-.49,.131,.09,.155,oak);
  }
  const c=p(0,beamY-.318,.171);
  tube(at(c,W.n,-.067),at(c,W.n,.106),.212,.183,agedGold,BRASS,10,true);
  villageDisc(at(c,W.n,.11),.122,10,tint(0x95212d,.24),LAMP,W.n);
}

// Brass and dark red cut glass under the old candle ring. The drops
// borrow the existing corona light and leave the headroom of the aisle.
function villageCoronaDress(c){
  const copper=tint(0xa66737),dark=tint(0x3c2925),ruby=tint(0xb22831,.29);
  const p=(a,r,h)=>add(c,[r*cos(a),h,r*sin(a)]);
  lathe(c,[[0,-.421],[.067,-.374],[.061,-.356],[.106,-.32],[.039,-.281],[.027,-.237],
    [.026,.529],[.095,.712],[.071,.793],[.031,.836],[0,.844]],8,copper,BRASS);
  for(let i=0;i<8;i++){
    const a=TAU*i/8,b=TAU*(i+1)/8,m=(a+b)/2;
    const foot=p(a,.55,-.086),root=p(a,0,-.307);
    const bend=p(a,.39,-.233);
    tube(root,bend,.034,.018,copper,BRASS,5);
    tube(bend,foot,.018,.024,copper,BRASS,5);
    lathe(foot,[[0,-.033],[.061,-.02],[.082,.063],[.082,.092],[.045,.095]],6,copper,BRASS);
    const drop=p(m,.509,-.167);
    for(const t of [a,b]){
      tube(p(t,.55,-.024),drop,.012,.012,agedGold,BRASS,4);
      tube(p(t,.55,.016),p(m,.509,.017),.013,.013,copper,BRASS,4);
    }
    lathe(drop,[[0,-.139],[.039,-.091],[.031,-.067],[.009,-.01]],5,ruby,LAMP);
    tube(drop,at(drop,Y,-.044),.023,.028,dark,IRON,5);
  }
}
// Copper plates over the memorials, with two surviving pairs of
// ruby sanctuary cups. The existing corona and altar candles supply
// the light in this room. Keep these dimmer than the eastern glass.
function villageSanctuaryCups(o){
  const walls=villageWalls(o),oak=tint(0x522f25),bronze=tint(0xaa8351);
  const iron=tint(0x2e2523),glass=tint(0x942128,.37);
  for(const side of ['front','back']){
    const w=walls[side],k=-o.T/2,n=mul(w.n,-1);
    for(const x of [-3.2,3.2]){
      const pt=(u,h,d)=>villageAt(w,x+u,h,k-d);
      const arch=villageArch(x,.327,3.786,.823);
      villagePlate(w,villageArchShape(arch,3.302,4),k-.051,k-.009,oak,WOOD);
      villageBlock(w,x,3.322,k-.051,.351,.061,.106,bronze,BRASS);
      villageDisc(pt(0,3.56,.053),.126,10,bronze,BRASS,n);
      villageDisc(pt(0,3.56,.056),.103,10,iron,IRON,n);
      const cup=pt(0,3.502,.323);
      tube(pt(0,3.442,.055),cup,.019,.017,iron,IRON,5);
      tube(pt(0,3.328,.083),pt(0,3.483,.237),.013,.012,bronze,BRASS,5);
      lathe(cup,[[0,-.102],[.038,-.046],[.024,-.019],[.084,.019],[.086,.046],[.07,.046]],6,bronze,BRASS);
      lathe(cup,[[.074,.04],[.097,.113],[.089,.17]],6,glass,LAMP);
      lathe(cup,[[.088,.151],[.101,.151],[.103,.171],[.077,.183],[0,.178]],6,bronze,BRASS);
      villageDisc(at(cup,Y,.184),.077,6,iron,IRON);
      tube(at(cup,Y,.18),at(cup,Y,.242),.018,0,tint(0xffac59,1.05),LAMP,5);
    }
  }
}
// A long runner leading from the tower screen to the altar. The cloth
// follows both steps, including the exposed face of each riser. Use a
// continuous distance for the weave, even on the vertical sections.
function villageFuneralRunner(o){
  const f=o.F0,thread=tint(0xa0815a),velvet=tint(0x641b29),dark=tint(0x321f27);
  // Cut the braid and velvet from the same sheet. The old plain rug
  // used to cover the entire pattern up to the first chancel step.
  const hem=.47;
  const folds=[[-5.918,f+.008],[3.393,f+.008],[3.393,f+.158],[5.193,f+.158],
    [5.193,f+.308],[5.494,f+.308]];
  // Mitre each edge where it turns up a step.
  const underside=(i,z)=>[folds[i][0]+(i>0&&i<folds.length-1?.017:0),folds[i][1]-.017,z];
  let length=0;
  for(let i=1;i<folds.length;i++){
    const [x0,y0]=folds[i-1],[x1,y1]=folds[i];
    const l=hypot(x1-x0,y1-y0),n=norm([y0-y1,x1-x0,0]);
    const band=(a,b,c,m=CLOTH)=>{
      face([x0,y0,a],[x1,y1,a],[x1,y1,b],[x0,y0,b],n,c,m,
        l/2.5,(b-a)/(2*hem),length/2.5,.5+a/(2*hem));
    };
    band(-.338,.338,claret,BROCADE);
    for(const s of [-1,1]){
      band(s*.338,s*.349,thread);
      band(s*.349,s*.435,dark);
      band(s*.435,s*.446,thread);
      band(s*.446,s*hem,velvet);
      const z=s*hem;
      face([x0,y0,z],[x1,y1,z],underside(i,z),underside(i-1,z),mul(Z,s),dark,CLOTH,l,.017);
    }
    length+=l;
  }
  // Narrow alternating diamonds down each border. Keep the middle
  // worn bare. Each pin in the pattern is a simple pair of triangles.
  for(const [a,b,y] of [[-5.816,3.273,f+.011],[3.519,5.14,f+.161]]){
    for(let i=0,x=a;x<=b;i++,x+=.181)for(const s of [-1,1]){
      const z=.392*s;
      face([x-.067,y,z],[x,y,z-.03],[x+.067,y,z],[x,y,z+.03],Y,i%3?velvet:thread,CLOTH,.134,.06);
    }
  }
  for(const [x,y] of [[3.379,f+.023],[5.179,f+.173]]){
    tube([x,y,-.54],[x,y,.54],.016,.016,agedGold,BRASS,7,true);
    for(const s of [-1,1])tube([x,y,.519*s],[x,y,.545*s],.032,.027,agedGold,BRASS,6,true);
  }
  for(let i=0;i<41;i++){
    const z=i*.022-.441,h=rnd(.029,.098);
    face([-5.914,f+.009,z],[-5.914-h,f+.004,z+.002],
      [-5.914-h,f+.004,z+.015],[-5.914,f+.009,z+.016],Y,i%2?velvet:thread,CLOTH,h,.016);
  }
  // Flush quatrefoils on the aisle ends of the pews. Use the end
  // panel's actual outside plane, above the seat and below its curve.
  for(const x of [-5.4,-4.45,-3.5,-.3,.65,1.6])for(const s of [-1,1]){
    const p=[x-.207,f+.709,s*.631],out=mul(Z,-s);
    villageDisc(at(p,out,.002),.092,10,thread,BRASS,out);
    villageDisc(at(p,out,.004),.079,10,dark,WOOD,out);
    for(let j=0;j<4;j++){
      const t=PI*j/2;
      villageDisc(at(at(p,out,.006),[cos(t),sin(t),0],.042),.029,6,thread,BRASS,out);
    }
  }
}

function villageChapelKit(o){
  return villageLevels('chapel',90,(lod,same)=>villageSpared(o,lod,()=>{
    villageChapelShell(o,lod,same);
    villageTowerShell(o,lod,same);
    villageChapelPorchGeometry(o,lod,same);
    same();
    villageChapelOutside(o,lod);
    aside(farSeed('village/chapel/lanterns'),()=>villageNaveLanterns(o,lod));
    if(lod===0){
      villageChapelInside(o);villageTowerInside(o);
      aside(farSeed('village/chapel/runner'),()=>villageFuneralRunner(o));
      aside(farSeed('village/chapel/tracery'),()=>villageChapelTracery(o));
      aside(farSeed('village/chapel/stonework'),()=>villageChapelDress(o));
      aside(farSeed('village/chapel/chancel'),()=>{
        villageChancelArch(o);
        villageCoronaDress(o.corona);
        villageSanctuaryCups(o);
      });
    }else aside(seed,()=>villageChapelTracery(o,lod));
  }));
}
// Pairs of blind lancets beside the belfry slits, carved pinnacles and
// a glazed wheel above the chancel. These details share the chapel mesh.
function villageChapelTracery(o,lod=0){
  const t=villageSteeple,T=villageTowerWalls(),W=villageWalls(o),stone=o.dressed;
  const shade=mul(o.wallColour,.37),trim=mul(stone,.92),pale=mul(stone,1.25);
  for(const name of ['front','left','back']){
    const wall=T[name],k=t.T/2;
    for(const s of [-1,1]){
      const x=s*1.057,A=villageArch(x,.68,8.58),shape=villageArchShape(A,4.41,lod?2:5);
      villageFan(wall,lod&&name==='back'?shape.reverse():shape,k+(lod?.009:.004),wall.n,shade,ROCK);
      if(lod)continue;
      const arch=A.curve(5);
      villageMoulding(wall,arch,.084,.127,k,trim,ROCK);
      skip(2*arch.length-2);
      for(const e of [-1,1]){
        const a=x+e*.34;
        villageMember(wall,a,4.36,a,A.ys,.072,.093,k,trim,ROCK);
        villageBlock(wall,a,A.ys,k+.056,.14,.11,.12,pale,ROCK);
      }
      villageBlock(wall,x,4.35,k+.065,.87,.136,.14,pale,ROCK);
      villageBlock(wall,x,4.22,k+.038,.71,.13,.095,trim,ROCK);
      for(let i=0;i<4;i++){
        const a=i*PI/2;
        villageDisc(villageAt(wall,x+cos(a)*.113,7.93+sin(a)*.113,k+.006),.078,8,stone,ROCK,wall.n);
      }
    }
  }
  // Keep the four pinnacles on the skyline even beyond the village.
  const profile=lod?[[.222,.1],[.186,.64],[0,1.65]]:
    [[.22,0],[.22,.23],[.255,.26],[.192,.34],[.17,.6],[.197,.67],[.04,1.47],[0,1.65]];
  for(const x of [t.x0,t.x1])for(const z of [-t.z,t.z])
    villageTurned([x,t.top,z],profile,lod?5:6,trim,ROCK);
  if(lod)return;
  // Opaque leading separates the ruby, blue and honey-coloured quarries.
  // Two shallow faces let the medallion read through the roof space and
  // from the churchyard without another transparent layer.
  for(const s of [-1,1]){
    const wall={o:[s>0?o.w/2:o.w/2-o.T,6.94,0],n:[s,0,0],u:Z};
    const at=(a,r,k)=>villageAt(wall,r*cos(a),r*sin(a),k);
    tube(wall.o,at(0,0,.057),1.122,1.065,trim,ROCK,24,true);
    villageDisc(at(0,0,.06),.976,24,tint(0x181516),IRON,wall.n);
    for(let i=0;i<12;i++){
      const a=TAU*i/12;
      const rose=mul(tint(i%3===0?0xd79e5d:i%2?0xb12e43:0x4462a1),s>0?.07:.13);
      const petal=[[.202,0],[.44,-.173],[.79,-.185],[.896,-.103],[.94,0],[.896,.103],[.79,.185],[.44,.173]];
      villageFan(wall,petal.map(([r,q])=>[r*cos(a+q),r*sin(a+q)]),.067,wall.n,rose,LAMP);
      tube(at(a+.262,.166,.073),at(a+.262,.97,.073),.027,.039,shade,ROCK,5);
      villageDisc(at(a,1.019,.063),.033,6,agedGold,BRASS,wall.n);
    }
    villageDisc(at(0,0,.101),.177,12,agedGold,BRASS,wall.n);
    villageDisc(at(0,0,.105),.13,12,tint(0xffb565,.133),LAMP,wall.n);
  }
  // A plinth and a band of projecting corbels break up the blank stone
  // runs between the buttresses and beneath the eaves.
  for(const side of ['front','back']){
    const wall=W[side];
    for(let a=-6.25;a<6.5;a+=.54)if(side!=='front'||abs(a+1.6)>1.19){
      villageBlock(wall,a,o.E-.37,o.T/2+.085,.17,.295,.185,mul(trim,rnd(.75,1.15)),ROCK);
      villageBlock(wall,a,o.E-.548,o.T/2+.051,.125,.086,.118,trim,ROCK);
    }
    villageBlock(wall,0,o.E-.192,o.T/2+.091,o.w,.126,.206,trim,ROCK);
    for(const [a,b] of side==='front'?[[-6.8,-3.1],[-.1,6.8]]:[[-6.8,6.8]]){
      villageBlock(wall,(a+b)/2,.51,o.T/2+.048,b-a,.55,.111,mul(stone,.65),ROCK);
      villageBlock(wall,(a+b)/2,.826,o.T/2+.072,b-a,.088,.151,trim,ROCK);
      for(let x=a+.17;x<b-.12;x+=rnd(.37,.82))villageWeeds(villageAt(wall,x,-.032,o.T/2+.25),rnd(.72,1.24));
      villageRunSnow(wall,a+.05,b-.05,.866,o.T/2+.147,o.T/2,.07);
    }
    for(const p of o.openings)if(p.wall===side&&!p.door)villageRunSnow(wall,p.a-p.w/2-.14,p.a+p.w/2+.14,p.y0+.006,o.T/2+.05,o.T/2-.17,.065,.18,.12);
  }
  skip(2); // The old rug, now part of villageFuneralRunner.
}
// A memorial in the blank bay below the clock, with scalloped coping,
// a metal chalice and paired canes. The west entrance remains unobstructed.
function villageChapelDress(o){
  const t=villageSteeple,W=villageTowerWalls().front,k=t.T/2;
  const stone=o.dressed,light=mul(stone,1.18),slate=tint(0x363637),carving=mul(stone,.76);
  const atWall=(a,y,d)=>villageAt(W,a,y,k+d);
  const arch=villageArch(0,1.48,3.344,.82);
  villagePlate(W,villageArchShape(arch,.736),k+.046,k,slate,SLATE);
  villageArchDress(W,arch,.738,k+.043,stone,false);
  villageBlock(W,0,.443,k+.044,3.68,.75,.12,carving,ROCK);
  villageBlock(W,0,.865,k+.104,2.21,.148,.224,light,ROCK);
  villageBlock(W,0,.987,k+.079,1.643,.093,.136,stone,ROCK);
  for(const s of [-1,1]){
    villageBlock(W,s*.827,(arch.ys+.926)/2,k+.088,.161,arch.ys-.922,.186,light,ROCK);
    villageBlock(W,s*.827,arch.ys,k+.12,.269,.143,.199,carving,ROCK);
    villageBlock(W,s*.827,1.001,k+.102,.233,.173,.225,stone,ROCK);
    // Three ears of gilt barley a side, on stalks bound at the foot.
    for(const [lean,top] of [[0,2.24],[.1,2.08],[-.055,1.98]]){
      const p=t=>[s*(.43+lean*t*t),mix(1.16,top,t)];
      for(let i=0;i<4;i++)villageMember(W,...p(i/4),...p((i+1)/4),.012,.012,k+.044,agedGold,BRASS);
      for(let j=0;j<5;j++)for(const e of [-1,1]){
        const [u,y]=p(.7+.075*j),r=.03-.003*j;
        villageFan(W,[[u,y-.012],[u+e*r,y+.022],[u+e*r*.55,y+.062]],k+.058,W.n,mul(agedGold,.8+.1*j),BRASS);
        villageFan(W,[[u+e*r*.4,y+.05],[u+e*r*.7,y+.05],[u+e*(r+.012),y+.135]],k+.0575,W.n,agedGold,BRASS);
      }
    }
    villageMember(W,.4*s,1.33,.47*s,1.335,.03,.022,k+.044,mul(agedGold,.7),BRASS);
    for(let j=1;j<4;j++){
      const a=s*(.703+j*.207);
      tube(atWall(a,13.87,-.01),atWall(a,13.87,.056),.071,.046,light,ROCK,6,true);
    }
  }
  // The cup in half relief: turned, and let into the slate to its middle.
  skip(2);
  villageWithout(q=>dot(q[0][1],W.n)+dot(q[1][1],W.n)<-.5,()=>lathe(atWall(0,1.2,.03),[[0,0],[.2,0],[.2,.03],[.15,.06],[.07,.12],[.034,.2],[.03,.31],[.062,.34],[.062,.37],[.03,.4],[.034,.5],[.09,.56],[.17,.66],[.215,.8],[.23,.95],[.212,.95],[.19,.88],[0,.86]],14,agedGold,BRASS));
  aside(seed,()=>tube(atWall(0,2.607,.041),atWall(0,2.607,.061),.209,.2,light,ROCK,16));
  villageDisc(atWall(0,2.607,.061),.2,16,light,ROCK,W.n);
  villageDisc(atWall(0,2.607,.063),.122,16,claret,CLOTH,W.n);
  villageBriar(W,-1.148,k+.096,.394,1.686);
  const ground=villageGroundAt(o.x,o.z,o.ground);
  villageDrift(W,-1.384,1.955,k+.084,ground,.674);
  // Narrow gilded rays between the clock surround and cornice.
  for(let i=0;i<16;i++){
    const a=TAU*i/16,r=i%2?.816:.94;
    tube(atWall(.69*cos(a),13.85+.69*sin(a),.032),atWall(r*cos(a),13.85+r*sin(a),.012),
      .041,.017,agedGold,BRASS,4);
  }
  const walls=villageWalls(o),depth=o.T/2;
  for(const side of ['front','back']){
    const wall=walls[side];
    for(const [a,b] of side==='front'?[[-6.3,-3.14],[-.016,2.82],[3.57,6.29]]:[[-6.3,6.29]])
      villageDrift(wall,a,b,depth+.054,ground,.56);
    for(const p of o.openings){
      if(p.wall!==side||p.door)continue;
      const A=villageArch(p.a,p.w,p.y1);
      for(const s of [-1,1]){
        const u=p.a+s*(p.w/2+.064);
        villageBlock(wall,u,(p.y0+A.ys)/2,depth+.023,.129,A.ys-p.y0,.08,stone,ROCK);
        villageBlock(wall,u,A.ys,depth+.05,.19,.09,.14,light,ROCK);
        villageBlock(wall,u,p.y0+.055,depth+.052,.166,.11,.159,light,ROCK);
      }
      villageBlock(wall,p.a,p.y0-.157,depth+.011,p.w+.55,.08,.143,stone,ROCK);
    }
  }
  villageNaveDress(o,walls);
}
// Oak dado, warm ochre hood moulds, and a low screen flanking the
// sanctuary. Cut the dado on both sides of the north door's reveal.
function villageNaveDress(o,walls){
  const oak=tint(0x4e3426),mahogany=tint(0x39231c),gilt=tint(0xb38b54),k=-o.T/2;
  for(const side of ['front','back']){
    const w=walls[side];
    for(const [a,b] of side==='front'?[[-6.36,-2.29],[-.912,6.36]]:[[-6.36,6.36]]){
      const mid=(a+b)/2,n=Math.ceil((b-a)/.64);
      villageBlock(w,mid,.853,k-.023,b-a,1.077,.023,mahogany);
      villageBlock(w,mid,1.38,k-.043,b-a,.083,.083,oak);
      villageBlock(w,mid,1.326,k-.051,b-a,.016,.05,gilt,BRASS);
      for(let j=0;j<=n;j++)villageBlock(w,mix(a,b,j/n),.851,k-.045,.052,.975,.03,oak);
    }
    villageBlock(w,0,5.255,k-.024,12.74,.262,.037,mul(claret,.82),CLOTH);
    for(const h of [5.104,5.406])villageBlock(w,0,h,k-.046,12.74,.046,.061,gilt,BRASS);
    for(let j=0;j<24;j++){
      const x=-6.095+j*.53;
      villageFan(w,[[x-.115,5.257],[x,5.344],[x+.115,5.257],[x,5.166]],k-.046,mul(w.n,-1),gilt,BRASS);
    }
  }
  for(const p of o.openings){
    const w=walls[p.wall],A=villageArch(p.a,p.w,p.y1,p.door?.78:1);
    const rim=villageArchOut(A,p.wall==='right'?.053:.081),curve=rim.curve(5);
    const colour=p.door?oak:tint(0x8b6a52),bottom=p.door?o.F0:p.y0;
    for(let i=1;i<curve.length;i++)
      villageMember(w,...curve[i-1],...curve[i],.071,.063,k-.071,colour,ROCK);
    for(const s of [-1,1]){
      const a=p.a+s*rim.w/2;
      villageBlock(w,a,(A.ys+bottom)/2,k-.028,.065,A.ys-bottom,.065,colour,ROCK);
      villageBlock(w,a,A.ys,k-.06,.129,.096,.112,gilt,ROCK);
    }
    if(!p.door)villageBlock(w,p.a,p.y0-.053,k-.054,rim.w+.194,.109,.161,colour,ROCK);
  }
  // Two vertical lengths of faded velvet either side of the altar.
  for(const s of [-1,1]){
    const w=walls.right,x=s*2.113,pt=(a,h,d)=>villageAt(w,a,h,k-d);
    tube(pt(x-.593,4.644,.143),pt(x+.593,4.644,.143),.031,.031,agedGold,BRASS,7,true);
    for(const e of [-1,1])tube(pt(x+e*.551,4.644,.154),pt(x+e*.551,4.644,0),.049,.023,agedGold,BRASS,6,true);
    const bottom=u=>1.261+.74*abs(u);
    const q=(i,h)=>pt(x+(i-5)*.087,h,.143+min(.03,(4.64-h)*.03)*sin(i*PI*.6));
    for(let i=0;i<10;i++){
      const a=bottom((i-5)*.087),b=bottom((i-4)*.087);
      villageQuad(q(i,a),q(i+1,b),q(i+1,4.632),q(i,4.632),mul(claret,.85+.15*sin(i)),BROCADE,.118,1.96);
      beam(q(i,a),q(i+1,b),.034,.031,agedGold,BRASS);
    }
    tube(q(5,1.27),q(5,1.115),.026,.056,gilt,CLOTH,6,true);
  }
}
function villageChapelWorld(o){
  const f=o.frame,T=o.T,hw=o.w/2,hd=o.d/2,xi=hw-T,zi=hd-T,F0=o.F0,E=o.E,tp=Math.tan(o.pitch*PI/180),R=E+hd*tp;
  const t=villageSteeple,S=villageTowerTreads(),{X0,X1,Z0,Z1,wx0,wx1,wz0,wz1}=S,Fb=t.Fb,TT=t.T,P=villageChapelPorch;
  // The nave's walls, the north door the only way through.
  const D=o.doorAt,top=E+.5;
  f.wall(-hw,hd-T/2,D.a-D.w/2-T/2,hd-T/2,T,-1,top);
  f.wall(D.a+D.w/2+T/2,hd-T/2,hw,hd-T/2,T,-1,top);
  f.wall(-hw,-hd+T/2,hw,-hd+T/2,T,-1,top);
  f.wall(-hw+T/2,-hd,-hw+T/2,hd,T,-1,R);
  f.wall(hw-T/2,-hd,hw-T/2,hd,T,-1,R);
  // Its buttresses.
  for(const x of [-3.2,0,3.2])f.box(x-.36,x+.36,-hd-.9,-hd,-1,5);
  f.box(2.84,3.56,hd,hd+.9,-1,5);
  for(const s of [-1,1]){
    const [za,zb]=s>0?[hd-.76,hd-.04]:[-hd+.04,-hd+.76],[zc,zd]=s>0?[hd,hd+.9]:[-hd-.9,-hd];
    f.box(hw,hw+.9,za,zb,-1,5);f.box(hw-.76,hw-.04,zc,zd,-1,5);
    f.box(-hw-.9,-hw,za,zb,-1,5);f.box(-hw+.04,-hw+.76,zc,zd,-1,5);
  }
  // The porch: its walls, its benches, its floor and the step out to the green.
  const pf=P.z1-P.T/2,xm=(P.x0+P.x1)/2;
  f.wall(P.x0+P.T/2,pf,xm-.7-P.T/2,pf,P.T,-1,4.5);
  f.wall(xm+.7+P.T/2,pf,P.x1-P.T/2,pf,P.T,-1,4.5);
  f.wall(P.x0+P.T/2,hd,P.x0+P.T/2,pf,P.T,-1,4.5);
  f.wall(P.x1-P.T/2,hd,P.x1-P.T/2,pf,P.T,-1,4.5);
  f.box(P.x0+P.T,P.x0+P.T+.42,hd+.05,P.z1-P.T-.05,F0,F0+.48);
  f.box(P.x1-P.T-.42,P.x1-P.T,hd+.05,P.z1-P.T-.05,F0,F0+.48);
  f.floor(P.x0+P.T,P.x1-P.T,hd-T,P.z1,()=>F0);
  f.floor(D.a-D.w/2,D.a+D.w/2,hd-T-.01,hd+.01,()=>F0);
  f.floor(xm-.85,xm+.85,P.z1,P.z1+.43,()=>.15);
  // The north door, standing open into the nave.
  f.wall(D.a-D.w/2+.03,hd-T+.1,D.a-D.w/2+.09,hd-T-D.w+.15,.07,F0,D.y1);
  // Floors: nave, chancel, sanctuary.
  f.floor(-xi,3.45,-zi,zi,()=>F0);
  f.floor(3.45,5.25,-zi,zi,()=>F0+.15);
  f.floor(5.25,xi,-zi,zi,()=>F0+.3);
  // Pews in their two blocks, the font, pulpit and its steps, lectern, harmonium and stool,
  // the chest and chair, the altar rail with its gap and the altar.
  for(const s of [-1,1]){
    const [z0,z1]=s>0?[.62,zi]:[-zi,-.62];
    f.box(-5.85,-3.25,z0,z1,F0,F0+1.05);
    f.box(-.75,1.85,z0,z1,F0,F0+1.05);
  }
  const pillar=(x,z,r,y0,y1)=>{const q=f.p(x,0,z);farPillar(q[0],q[2],r,f.y+y0,f.y+y1)};
  pillar(-1.9,-2.05,.6,F0,F0+1.8);
  pillar(2.75,2.35,.6,F0,F0+2.2);
  f.box(2.45,3.05,1.25,1.95,F0,F0+1.05);
  pillar(2.75,-2.1,.38,F0,F0+1.3);
  f.box(3.7,4.9,2.2,2.95,F0+.15,F0+1.6);
  f.box(4.03,4.57,1.68,2.05,F0+.15,F0+.6);
  f.box(3.48,4.42,-2.9,-2.4,F0+.15,F0+.7);
  pillar(4.25,-1.9,.24,F0+.15,F0+1.1);
  f.wall(5,-zi,5,-.45,.12,F0+.15,F0+1.05);
  f.wall(5,.45,5,zi,.12,F0+.15,F0+1.05);
  f.box(5.6,xi,-1.02,1.02,F0+.3,F0+2.4);
  // The tower: its walls with the west door, the stair's well railed at every flight, the
  // floor under the first flights closed off, the belfry floor and its hole.
  const lx=t.x0+TT/2,rx=t.x1-TT/2,fz=t.z-TT/2,ttop=t.top+.5;
  f.wall(lx,-fz,rx,-fz,TT,-1,ttop);f.wall(lx,fz,rx,fz,TT,-1,ttop);
  f.wall(rx,-fz,rx,fz,TT,-1,ttop);
  f.wall(lx,-fz,lx,-.55-TT/2,TT,-1,ttop);f.wall(lx,.55+TT/2,lx,fz,TT,-1,ttop);
  f.wall(lx,-.6,lx,.6,TT,2.7,ttop);
  for(const s of [-1,1]){
    const [za,zb]=s>0?[t.z-.81,t.z-.09]:[-t.z+.09,-t.z+.81],[zc,zd]=s>0?[t.z,t.z+.9]:[-t.z-.9,-t.z];
    f.box(t.x0-.9,t.x0,za,zb,-1,8);f.box(t.x0+.09,t.x0+.81,zc,zd,-1,8);
  }
  for(const s of [-1,1])f.wall(X0-.1,s*.58,X0+.45,s*.58,.06,F0,2.6);
  f.floor(t.x0-.5,X0,-.55,.55,(x)=>x<t.x0?.15:F0);
  f.floor(X0,X1,Z0,Z1,()=>F0);
  const lap=k=>{
    const list=S.treads.filter(s=>s.lap===k);
    f.floor(X0,X1,Z0,Z1,(x,z)=>{for(const s of list)if(x>=s.x0&&x<=s.x1&&z>=s.z0&&z<=s.z1)return S.height(s.n);return null});
  };
  lap(0);lap(1);
  f.floor(X0,X1,Z0,Z1,(x,z)=>(x<wx0&&z>wz0)||(x<S.hole&&z>wz1)?null:Fb);
  const flights={};
  for(const s of S.treads)if(!s.landing)(flights[s.lap+s.side]=flights[s.lap+s.side]||[]).push(s);
  const edge={E:[wx1,wz0,wx1,wz1],N:[wx1,wz1,wx0,wz1],W:[wx0,wz1,wx0,wz0],S:[wx0,wz0,wx1,wz0]};
  for(const fl of Object.values(flights)){
    const [ax,az,bx,bz]=edge[fl[0].side];
    f.wall(ax,az,bx,bz,.06,S.height(fl[0].n)-.3,S.height(fl[fl.length-1].n)+1);
  }
  for(const [x,z] of [[wx0,wz0],[wx1,wz0],[wx1,wz1],[wx0,wz1]])pillar(x,z,.07,F0,Fb+1.05);
  f.box(wx1,X1,wz0+.29,Z1,F0-.5,F0+.45);
  f.box(wx0,wx1,wz1,Z1,F0-.5,F0+.45);
  f.wall(wx0,wz1,S.hole,wz1,.08,Fb+.05,Fb+1);
  f.wall(S.hole,wz1,S.hole,Z1,.08,Fb+.05,Fb+1);
  f.box(wx0+.02,wx1-.02,wz0-.02,wz1+.02,Fb,Fb+2.6);
  pillar(X1-.18,Z0+.18,.1,Fb,Fb+.45);
  pillar(wx0+.32,-.48,.04,F0+1,Fb);
  f.box(-10.67,-9.63,wz1+.13,wz1+.77,F0,F0+.7);
  f.box(X0+.13,X0+1.37,Z0,Z0+.36,F0,F0+.5);
  // Indoors: the nave, the porch and the tower.
  f.room(-xi-.02,xi+.02,F0-.3,R+.018,-zi-.02,zi+.02,[0,tp]);
  const porchSlope=Math.tan(P.pitch*PI/180);
  f.room(P.x0+P.T,P.x1-P.T,F0-.3,P.E+(P.x1-P.x0)/2*porchSlope+.018,hd,P.z1-P.T/2,[porchSlope,0]);
  f.room(X0-.02,X1+.02,F0-.3,t.top,Z0-.02,Z1+.02);
  // Lamps: the altar candles, the corona, the lanterns in the tower and at the porch.
  const ax=xi-.42+.2,ay=F0+.3+1.16+.41;
  const altar=farLight(f.p(ax-.3,ay,0),[2.3,1.2,.42],8);
  const corona=farLight(f.p(-1.9,villageCoronaLevel+.1,0),[2.7,1.4,.48],9);
  f.light(X0+.34,2.17,-1.1,[2,1.05,.38],6);
  f.light(X1-.18,Fb+.2,Z0+.18,[1.5,.78,.28],4.5);
  const pl=villageChapelPorchLamp();
  f.light(pl[0],pl[1],pl[2],[2.1,1.15,.42],8.5);
  const mid=f.p(0,2,0);
  far.onFrame.push(({eye,region,dt,t})=>{
    if(region!==1||!dt||hypot(eye[0]-mid[0],eye[2]-mid[2])>60)return false;
    altar.gain=.9+.05*sin(t*5.3)+.04*sin(t*13.1+.7);
    corona.gain=.88+.06*sin(t*4.1+2)+.04*sin(t*11.7+.2)+.02*sin(t*23.9);
    return true;
  });
  farVillage.bell=f.p(t.cx,Fb+1.35,0);
  farVillage.doors.push({house:'chapel',p:f.p(D.a,F0,P.z1),out:[0,1],open:true,ajar:false});
  farVillage.doors.push({house:'tower',p:f.p(t.x0,F0,0),out:[-1,0],open:true,ajar:false});
}
function villageChapelBuild(){
  const o=villageChapelHouse;
  villageChapelPrepare(o);
  farPlace(villageChapelKit(o),o.x,o.z,{y:o.ground,turn:o.turn});
  farGlass(()=>villageIn(o.frame,()=>villageChapelGlass(o)));
  villageChapelWorld(o);
}
// The chapel's knoll, levelled a little above the ground it stands on.
function villageChapelShape(field){
  const o=villageChapelHouse;
  let sum=0,count=0;
  for(let x=-11;x<=7;x+=2)for(const z of [-3,0,3]){sum+=field.height(o.x+x,o.z+z);count++}
  o.ground=sum/count+.18;
  field.flatten(o.x-2,o.z+.5,11,o.ground,5);
}

// ---- Kits of the village's own, each from its own seed so that the kits other areas add
// before it cannot change it. A kit built at a world point can lay its things on the ground
// there: ground(x, z) is the height of the ground under a point given in its own metres.
function villageKit(name,build,near=60){
  const lod=k=>aside(farSeed('village/'+name),()=>build(k));
  return farKit([[lod,near],[lod,Infinity]]);
}
const villageGroundAt=(x0,z0,y0,turn=0)=>(lx,lz)=>{const c=cos(turn),s=sin(turn);return farGround(x0+c*lx-s*lz,z0+s*lx+c*lz)-y0};
// Wind-cut crowns on the two old trees. Finish the leaders on the
// actual last ring of bark and split the snags into crooked forks.
// The tree out on the green has two long, low limbs over the stalls.
function villageCrown(segs,ring,col,lod,green){
  const top=segs[segs.trunk-1][1],tip=add(top,[green?-.41:.32,.66,.13]);
  for(let j=1;j<ring.length;j++){
    const [,n,s,t]=ring[j-1];
    V(...ring[j-1]);V(tip,n,s+.66,t,col,BARK);V(...ring[j]);
  }
  const fork=(a,b,r)=>{
    const side=norm(cross(sub(b,a),Y)),d=at(lerp(a,b,.43),side,.106);
    if(lod===2){farTwig(a,b,r*2.2,col,.31,d);return}
    farSweep([a,d,b],[r,r*.71,0],3,col);
    for(const s of [-1,1]){
      const u=at(at(b,side,.27*s),Y,rnd(.13,.46));
      farTwig(d,u,r*.92,col,.35,at(lerp(d,u,.64),Y,-.083));
      if(!lod)farTwig(u,at(at(u,side,-.12*s),Y,.288),.018,col);
    }
  };
  fork(top,add(top,[.087,.378,-.435]),.029);
  const bough=(start,points,r)=>{
    const p=[segs[start][0],...points],k=p.length-1;
    farSweep(p,p.map((_,i)=>i===k?0:r*(1-.82*i/k)+(lod?.012:0)),lod?3:6,col);
    for(let i=2;i<=k;i++)aside(i*127,()=>{
      const a=p[i],d=sub(p[i],p[i-1]),left=i%2?1:-1;
      const b=add(at(a,d,.96),[left*rnd(.18,.5),rnd(.28,.76),rnd(-.688,.655)]);
      fork(a,b,.044-.015*i/k);
      if(!lod)farTwig(a,add(a,[-.187*left,.368,.147]),.023,col);
    });
  };
  if(green){
    bough(3,[[-.67,4.79,-.119],[-1.192,4.98,-.647],[-1.95,4.96,-.931],[-2.41,5.12,-1.49],[-3.21,5.86,-1.79]],.14);
    bough(4,[[.521,6.28,.56],[1.333,6.408,1.31],[2.217,6.633,1.668],[2.731,7.259,1.408],[3.31,7.69,1.638]],.106);
    bough(6,[[-.563,9.431,.247],[-1.293,9.818,.033],[-1.995,10.13,-.145],[-2.368,10.852,-.521]],.084);
  }else bough(3,[[-.694,4.314,.28],[-1.564,4.539,.242],[-2.391,4.689,.648],[-3.064,5.198,.249]],.133);
}
// A tree of the ruin's kinds, grown from the village's own seed.
function villageTreeKit(name,kind,tone){
  let segs=null,col=null,next;
  const build=lod=>aside(farSeed('village/'+name),()=>{
    // Every level goes on from the number the skeleton ended with.
    if(!segs){segs=farTreeSkeleton(kind);col=mul(tone,rnd(.8,1.15));next=seed}
    seed=next;
    const top=farTreeEmit(segs,lod,col);
    villageCrown(segs,top,col,lod,name==='green/tree');
  });
  return farKit([[build,24],[build,70],[build,Infinity]]);
}
// The village's lamp posts share one kit.
let villageLampKit=null;
function villageLamp(x,z){
  villageLampKit=villageLampKit||farLampKit(true);
  const y=farGround(x,z);
  farPlace(villageLampKit,x,z,{y,turn:0});
  farLight([x,y+2.82,z],[6,3.2,1.4],14);
  farPillar(x,z,.13,y-1,y+3);
}
const villageSnow=()=>mul(tint(0xd9dee2),rnd(.9,1.04));

// ---- The green: the well under its little roof, a trough, the old tree with a seat round
// it, the market cross on its steps, a bench toward the chapel, and the things children
// left out: a snowman gone hard as stone, a hoop and stick, a sled against the trough.
function villageWell(lod){
  const stone=villageColours.stone(),dressed=mul(tint(0x8a857a),rnd(.9,1)),oak=villageWood.oak(),dark=villageWood.dark(),k=lod?8:14;
  if(lod){villageTurned([0,-.2,0],[[1,0],[.98,1.02],[.66,1.02],[.66,.4],[0,.4]],k,stone,ROCK)}
  else{
    // The stones taper towards the shaft. A thin bed of mortar shows
    // through the joints and keeps the coping seated on the last course.
    const course=(n,i,r0,r1,y,h,c)=>{
      const a=i/n*TAU+.008,b=(i+1)/n*TAU-.008;
      const p=(r,t,h=0)=>[r*cos(t),y+h,r*sin(t)];
      const A=p(r0,a),B=p(r0,b),C=p(r1,b),D=p(r1,a);
      const E=p(r0,a,h),F=p(r0,b,h),G=p(r1,b,h),H=p(r1,a,h);
      const w=r1*(b-a),d=r1-r0,u=rnd(0,8),v=rnd(0,8);
      face(E,F,G,H,Y,c,ROCK,w,d,u,v);
      face(D,C,B,A,mul(Y,-1),mul(c,.68),ROCK,w,d,u,v);
      for(const [a,b,f,e] of [[D,C,G,H],[C,B,F,G],[B,A,E,F],[A,D,H,E]]){
        face(a,b,f,e,norm(cross(Y,sub(b,a))),c,ROCK,hypot(...sub(b,a)),h,u,v);
      }
    };
    villageTurned([0,-.12,0],[[.952,0],[.952,.939],[.694,.939],[.694,0]],26,mul(stone,.42),ROCK);
    for(let c=0;c<3;c++){
      const n=13,off=c*.5;
      for(let i=0;i<n;i++){
        course(n,i+off,.68,rnd(.992,1.017),-.1+c*.3,.289,mul(stone,rnd(.8,1.15)));
      }
    }
    for(let i=0;i<10;i++)course(10,i,.6,1.07,.8,.12,mul(dressed,rnd(.85,1.1)));
  }
  // Black at the bottom of the shaft, and a skin of ice over the water.
  lathe([0,.12,0],[[.7,0],[0,0]],k,tint(0x050505),CHAR);
  lathe([0,.3,0],[[.68,0],[0,.01]],k,tint(0x7f8a90),ICE);
  if(!lod)for(let i=0;i<5;i++){const a=rnd(TAU),l=rnd(.3,.6);tube([cos(a)*.1,.315,sin(a)*.1],[cos(a)*l,.315,sin(a)*l],.004,.004,tint(0x1a1c1e),CHAR,3)}
  // The posts, their braces, the roof.
  for(const s of [-1,1]){
    post(s*.88,1.05,0,.16,2.3,.16,oak,WOOD);
    if(!lod)for(const e of [-1,1])beam([s*.88,1.65,e*.05],[s*.88,2.05,e*.45],.08,.07,oak,WOOD,X);
  }
  beam([-.95,2.15,0],[.95,2.15,0],.14,.12,oak,WOOD);
  const tp=Math.tan(40*PI/180),R=2.18+.8*tp,col=villageColours.shingle();
  // The ridge is carried by two king posts. Keep the trusses even in
  // the distant silhouette.
  aside(1741,()=>{
    for(const x of [-.88,.88]){
      beam([x,2.1,-.89],[x,2.1,.89],.11,.13,oak,WOOD);
      post(x,(R+2.15)/2,0,.13,R-2.15,.13,dark,WOOD);
      if(lod)continue;
      for(const s of [-1,1]){
        beam([x,2.1,s*.79],[x,R-.064,0],.115,.092,oak,WOOD);
        beam([x,2.14,s*.43],[x,2.54,0],.045,.055,dark,WOOD);
      }
      const iron=tint(0x282321);
      box(x,2.1,0,.166,.16,.18,iron,IRON);
      tube([x,2.1,0],[x*1.13,2.1,0],.042,.025,agedGold,BRASS,6,true);
      box(x,1.3,0,.176,.24,.196,iron,IRON);
      tube([x,1.3,0],[x*1.13,1.3,0],.086,.062,agedGold,BRASS,8,true);
      lathe([x,R+.085,0],[[.065,0],[.075,.034],[.036,.08],[.052,.14],[0,.27]],6,iron);
    }
  });
  for(const s of [-1,1]){
    const n=norm([0,1,s*tp]),pt=(x,z,l)=>add([x,R-abs(z)*tp,z],mul(n,l));
    villageSlab(pt(-1.15*s,s,.03),pt(1.15*s,s,.03),pt(1.15*s,0,.03),pt(-1.15*s,0,.03),.04,lod?col:tint(0x2a2520),lod?SHINGLE:WOOD);
    if(lod){
      // The snow the near roof carries, as one flat sheet that stops short of the edges.
      face(pt(-1.12,s*.97,.09),pt(1.12,s*.97,.09),pt(1.12,s*.03,.09),pt(-1.12,s*.03,.09),n,col,SNOW,0,0,1,0);
      continue;
    }
    for(let h=0,i=0;h<.98;h+=.14,i++){
      const z0=s*(1.0-h),z1=s*max(0,1.0-h-.28);
      for(let x=-1.15+(i%2)*.1;x<1.15;x+=.2){
        const xa=max(-1.15,x),xb=min(1.15,x+.19),[a,b]=s>0?[xa,xb]:[xb,xa];
        villageQuad(pt(a,z0,.05),pt(b,z0,.05),pt(b,z1,.045),pt(a,z1,.045),mul(col,rnd(.7,1.2)),SHINGLE,.19,.36,x,i);
      }
    }
    beam(pt(-1.15,s*1.0,-.02),pt(-1.15,0,-.02),.04,.12,dark,WOOD,X);beam(pt(1.15,s*1.0,-.02),pt(1.15,0,-.02),.04,.12,dark,WOOD,X);
  }
  tube([-1.2,R+.04,0],[1.2,R+.04,0],.07,.07,mul(col,.8),SHINGLE,lod?4:6);
  // Snow lying on the roof, thicker on the north side.
  if(!lod){
    for(const s of [-1,1]){
      const n=norm([0,1,s*tp]),snow=(x,z)=>add([x,R-z*tp,s*z],mul(n,.055));
      villageSnowOn(snow(-1.17,1.02),snow(1.17,1.02),snow(1.17,.02),snow(-1.17,.02),s>0?.13:.09,{step:.26,lip:.07,seat:true,bare:.1});
    }
    villageRingSnow(.7,1.06,.918,.055,{k:30,bare:.4,id:4});
    skip(2);
  }
  // The windlass with its rope coiled on it, the crank, the bucket set on the coping.
  tube([-.8,1.3,0],[.8,1.3,0],.1,.1,mul(oak,.9),WOOD,lod?5:9,true,lod?0:-PI/2);
  const lantern=()=>villageHangingLantern([-.34,2.105,0],.355,true,lod);
  if(lod)return aside(seed,lantern);
  const iron=tint(0x1c1b1a),rope=tint(0x7a6c50);
  // A continuous helix. Each turn shares rings with the next, with
  // the underside seated against the nine flats of the windlass.
  const coil=(i,x=0,r=.118)=>{
    const a=i*TAU/9;
    return [-.4+i*.046/9+x,1.3+cos(a)*r,sin(a)*r];
  };
  const section=[[0,.139],[.021,.118],[0,.097],[-.021,.118]];
  let last=section.map(v=>coil(0,...v)),run=0;
  villageQuad(...last,mul(rope,.66),CLOTH,.03,.03);
  const wind=next=>{
    const l=hypot(...sub(next[1],last[1]));
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      villageQuad(last[j],next[j],next[k],last[k],rope,CLOTH,l,.03,run,j*.03);
    }
    last=next;run+=l;
  };
  for(let i=1;i<=81;i++)wind(section.map(v=>coil(i,...v)));
  skip(72*2); // Old segmented coil.
  wire([[.95,1.3,0],[1.05,1.3,0],[1.05,1.3,-.35],[1.2,1.3,-.35]],.02,iron,IRON,4);
  const bucket=[.45,.92,.55];
  lathe(bucket,[[0,0],[.15,0],[.18,.3],[.17,.3],[.14,.02],[0,.02]],10,mul(oak,.8),WOOD);
  for(const y of [.05,.25])lathe(add(bucket,[0,y,0]),[[.149+y*.1,0],[.156+y*.1,.003],[.151+y*.1,.025]],10,iron,IRON);
  // The rope reaches the crown of the bail from above the lip. Do not
  // let its slack cut through the staves or vanish inside the drum.
  const bail=i=>add(bucket,[.185*cos(i*PI/8),.274+.206*sin(i*PI/8),0]);
  for(const i of [0,8])tube(at(bail(i),X,i?.026:-.026),at(bail(i),X,i?-.013:.013),.023,.017,iron,IRON,6,true);
  aside(seed,()=>{
    wire(Array.from({length:9},(_,i)=>bail(i)),.009,iron,IRON,5);
    lathe(bail(4),[[0,-.026],[.026,-.013],[.024,.019],[0,.032]],6,rope,CLOTH);
    for(let i=0;i<10;i++){
      const p=r=>at(bucket,dir(TAU*i/10),r);
      tube(p(.152),at(p(.181),Y,.3),.003,.003,mul(oak,.39),WOOD,3);
    }
  });
  // Unwind a little way down the drum, then follow the sag. Keep
  // sharing the rings right up to the knot on the handle.
  wind(section.map(v=>coil(81.64,...v)));
  const start=coil(81.64),end=bail(4);
  for(let i=1;i<=7;i++){
    const t=i/7,q=at(lerp(start,end,t),Y,-.23*t*(1-t));
    const along=norm(at(sub(end,start),Y,.23*(2*t-1))),up=norm(cross(along,X)),right=cross(up,along);
    wind([at(q,up,.02),at(q,right,.02),at(q,up,-.02),at(q,right,-.02)]);
  }
  skip(6); // Old loose rope.
  lathe([.12,.92,-.7],[[0,0],[.045,0],[.05,.08],[.045,.08],[.04,.01],[0,.01]],8,tint(0x6a6e70),IRON);
  wire([[.16,.97,-.7],[.3,.8,-.78],[.4,.7,-.8]],.004,iron,IRON,3);
  aside(farSeed('village/well/lantern'),()=>{
    lantern();
    for(const s of [-1,1]){
      const z=s*.974;
      beam([-1.14,2.01,z],[1.14,2.01,z],.114,.08,dark,WOOD);
      for(let i=-9;i<=9;i++){
        const x=i*.115;
        if(rnd()<.62)tube([x,1.962,z],[x+.007,1.962-rnd(.041,.268),z],rnd(.011,.026),.002,tint(0xa7b2bd),ICE,5);
      }
      beam([s*.88,1.724,0],[s*.532,2.094,0],.066,.074,oak);
      box(s*.88,1.674,0,.175,.059,.169,iron,IRON);
    }
    // The trailing end winds down the back of the left upright.
    let p=[-.88,1.747,0];
    for(let i=0;i<=17;i++){
      const a=i*.57,q=[-.88+.121*cos(a),1.758-i*.02,.121*sin(a)];
      tube(p,q,.009,.009,claret,CLOTH,4);
      if(i%4===1){
        const hip=at(q,Y,-.057);
        tube(q,hip,.007,.004,oak,BARK,4);
        lump(hip,[.021,.034,.021],claret,CLOTH,5,2,.1);
      }
      p=q;
    }
  });
}
function villageTrough(lod){
  const stone=mul(tint(0x6a665f),rnd(.9,1.05));
  box(0,.06,0,1.7,.12,.65,stone,ROCK);
  for(const s of [-1,1]){box(0,.33,s*.27,1.7,.54,.11,stone,ROCK);box(s*.8,.33,0,.1,.54,.43,stone,ROCK)}
  box(0,.48,0,1.506,.02,.437,tint(0x86929a),ICE);
  if(lod)return;
  for(const e of [-1,1])villageSnowOn([-.84,.598,e*.33],[.84,.598,e*.33],[.84,.598,e*.215],[-.84,.598,e*.215],.05,{step:.2,lip:.02,bare:.5});
  villageSnowOn([-.74,.489,.2],[.74,.489,.2],[.74,.489,-.21],[-.74,.489,-.21],.06,{step:.2,lip:0,bare:.6});
  for(let i=0;i<7;i++){const x=rnd(-.75,.75),l=rnd(.08,.22);tube([x,.6,.33],[x,.6-l,.335],.012,.002,tint(0xa8b8c0),ICE,4)}
  // Lean the sled against the near lip. The slats bear on the backs
  // of both runners and the turned toes face out into the green.
  const wood=villageWood.pine();
  villageIn(villageTilt(0,0,.747,0,-.6),()=>{
    const sled={o:[0,0,0],u:X,n:Z};
    for(const e of [-1,1]){
      const red=mul(tint(0x6a1e1a),rnd(.9,1.1));
      villageMember(sled,e*.28,-.014,e*.3,.765,.035,.05,0,red);
      aside(seed,()=>{
        const toe=[e*.3,.763,.027],tip=[e*.303,.844,.112];
        beam(toe,tip,.044,.036,red,WOOD);
        beam(tip,[e*.303,.85,.184],.039,.036,red,WOOD);
      });
    }
    for(let i=0;i<5;i++)villageBlock(sled,0,.15+i*.14,-.01,.7,.09,.02,wood);
    // A loop of cord through the tips, slack on the slats.
    aside(seed,()=>{
      const pull=[];
      for(let i=-5;i<=5;i++){
        const t=i/5;
        pull.push([.303*t,.466+.384*t*t,.084+.059*t*t]);
      }
      farSweep(pull,pull.map(()=>.009),4,tint(0xa08b61),CLOTH);
      for(const s of [-1,1])tube([s*.303,.822,.143],[s*.303,.881,.143],.024,.023,agedGold,BRASS,5,true);
    });
  });
}
function villageTreeSeat(lod){
  const oak=villageWood.oak(),n=8;
  for(let i=0;i<n;i++){
    const a0=i/n*TAU,a1=(i+1)/n*TAU,p=r=>[cos(a0)*r,.45,sin(a0)*r],q=r=>[cos(a1)*r,.45,sin(a1)*r];
    villageSlab(q(1.35),p(1.35),p(.95),q(.95),.05,mul(oak,rnd(.85,1.1)),WOOD);
    villageSlab(p(.96),q(.96),[cos(a1)*.88,.92,sin(a1)*.88],[cos(a0)*.88,.92,sin(a0)*.88],.04,mul(oak,.9),WOOD);
    const m=(a0+a1)/2;
    if(lod){
      aside(seed,()=>post(cos(m)*1.08,.169,sin(m)*1.08,.079,.49,.079,mul(oak,.85),WOOD));
      continue;
    }
    for(const r of [.95,1.18])post(cos(m)*r,.173,sin(m)*r,.06,.49,.06,mul(oak,.85),WOOD);
    if(i%3===0)skip(1);
  }
  if(!lod)villageRingSnow(.97,1.35,.452,.075,{k:28,bare:.22,id:9});
}
// The cross itself is missing. An iron saddle and two later memorial
// lamps are clamped to its shaft. Hang them above the tallest step,
// leaving the old pin, the broken head and every walkable ledge alone.
function villageCrossLights(lod){
  const iron=tint(0x322d2a),copper=tint(0x795639),gilt=tint(0xbc8c52);
  const W={o:[0,0,0],u:[.707107,0,.707107],n:[-.707107,0,.707107]};
  const pt=(x,h,y=0)=>villageAt(W,x,h,y);
  if(!lod)for(const h of [3.203,3.721]){
    lathe([0,h,0],[[.144,0],[.181,.019],[.187,.078],[.155,.094]],8,iron,IRON);
    lathe([0,h,0],[[.188,.038],[.189,.059]],8,gilt,BRASS);
  }
  for(const s of [-1,1]){
    const c=pt(s*.889,3.213),lit=s===-1;
    const col=lit?tint(0xffc474,.91):tint(0x4e3833),mat=lit?LAMP:IRON;
    // A curved rising arm, with the cast fillet returning to the shaft.
    const arm=t=>pt(s*(.148+t*.833),3.77+.036*sin(PI*t));
    if(lod){
      tube(arm(0),arm(1),.034,.034,iron,IRON,3);
      lathe(c,[[.05,-.3],[.137,-.172]],4,iron);lathe(c,[[.125,-.16],[.161,.14]],4,col,mat);lathe(c,[[.19,.16],[.04,.33]],4,iron);
      continue;
    }
    for(let i=0;i<6;i++){
      const a=i/6,b=(i+1)/6;
      tube(arm(a),arm(b),.034,.034,iron,IRON,6);
    }
    const scroll=t=>pt(s*(.151+.597*(1-cos(PI*t/2))),3.257+.525*sin(PI*t/2));
    for(let i=0;i<8;i++)tube(scroll(i/8),scroll((i+1)/8),.02,.02,copper,IRON,5);
    beam(pt(s*.133,3.615),arm(.263),.033,.045,iron,IRON);
    tube(arm(.92),at(c,Y,.284),.011,.011,gilt,BRASS,5);
    tube(arm(.976),pt(s*1.102,3.768),.059,0,gilt,BRASS,6,true);
    // A six-sided lamp with ruby transom lights and narrowing panes.
    lathe(c,[[0,-.337],[.058,-.25],[.042,-.214],[.137,-.172],[.146,-.148],[.12,-.148]],6,iron);
    lathe(c,[[.125,-.149],[.161,.116],[.158,.14]],6,col,mat);
    lathe(c,[[.161,.111],[.167,.166]],6,lit?tint(0xa93423,.59):claret,mat);
    lathe(c,[[.161,.159],[.195,.159],[.199,.192],[.076,.249],[.046,.316],[0,.353]],6,iron);
    for(let j=0;j<6;j++){
      const a=j*PI/3,d=dir(a);
      const q=(r,h)=>at(at(c,d,r),Y,h);
      tube(q(.135,-.157),q(.177,.17),.012,.014,iron,IRON,4);
      tube(q(.18,.169),q(.18,.206),.018,.016,gilt,BRASS,5);
      tube(q(.174,.18),q(.037,.307),.011,.006,copper,BRASS,4);
    }
  }
  if(lod)return;
  // Pressed flowers in a little brass cup, sheltered under the capital.
  // Restrain the stems close to the plinth, inside its collision radius.
  const root=pt(-.012,1.249,.276);
  lathe(root,[[.045,0],[.052,.054],[.039,.102],[.025,.127],[.027,.165],[.036,.181],[0,.185]],7,copper,BRASS);
  for(let i=0;i<7;i++){
    const end=add(root,[rnd(-.089,.06),rnd(.318,.594),rnd(-.078,.058)]);
    const a=at(root,Y,.181),stem=lerp(a,end,.64);
    tube(a,end,.005,.003,tint(0x6e653d),BARK,3);
    const d=dir(i*2.4);
    const tip=at(at(stem,d,.071),Y,.032);
    const normal=norm(cross(d,Y));
    for(const s of [-1,1]){
      const n=mul(normal,s);
      for(const q of [stem,tip,at(stem,Y,.026)])V(q,n,q[0],q[1],tint(0x675737),GRASS);
    }
    if(i%2===0)lump(end,[.026,.032,.025],i===4?gilt:claret,CLOTH,5,3,.19);
  }
}
// One round step of the cross, its top at y: n wedges of worn stone with open joints between,
// each a little higher or lower than the next, its nose rubbed down where people sat.
function villageStepRing(r,y,h,inner,n,col){
  villageTurned([0,y-h,0],[[r-.05,0],[r-.05,h-.035],[inner,h-.035]],n*2,mul(col,.3),ROCK);
  aside(farSeed('village/step'+n),()=>{
    for(let i=0;i<n;i++){
      const a0=(i+.018)/n*TAU,a1=(i+.982)/n*TAU,c=mul(col,rnd(.78,1.16)),up=rnd(-.007,.003),wear=rnd(.012,.045),u=rnd(8),v=rnd(8);
      const line=[[inner,up,0],[r-.1-wear,up,1],[r-.03,up-wear*.45,1],[r+rnd(-.008,.004),up-.03-wear*.8,2],[r+rnd(-.006,.006),-h,2]];
      for(let k=0;k<2;k++)for(let j=1;j<line.length;j++){
        const at=(q,a)=>[q[0]*cos(a),y+q[1],q[0]*sin(a)],s=mix(a0,a1,k/2),e=mix(a0,a1,(k+1)/2),p=line[j-1],q=line[j];
        const slope=[p[1]-q[1],q[0]-p[0]],nm=a=>norm([slope[0]*cos(a),slope[1],slope[0]*sin(a)]);
        const run=j<2?q[0]-p[0]:.05,w=r*(e-s),uv=(a,b)=>[u+(k+a)*w,v+j*.3+b*(j<4?run:h)];
        const A=at(p,s),B=at(p,e),C=at(q,e),D=at(q,s),n0=nm(s),n1=nm(e);
        for(const [x,m,t] of [[A,n0,uv(0,0)],[B,n1,uv(1,0)],[C,n1,uv(1,1)],[A,n0,uv(0,0)],[C,n1,uv(1,1)],[D,n0,uv(0,1)]])V(x,m,...t,c,ROCK);
      }
    }
  });
}
function villageMarketCross(lod){
  const stone=mul(tint(0x77736b),rnd(.9,1.05)),k=lod?8:20;
  for(const [r,y,n,inner] of [[1.5,0,13,1.04],[1.1,.25,10,.69],[.75,.5,7,.3]]){
    const c=mul(stone,rnd(.85,1.05));
    if(lod)villageTurned([0,y-.25,0],[[r,0],[r,.47],[r-.027,.5],[0,.5]],k,c,ROCK);
    else villageStepRing(r,y+.25,y?.25:.5,inner,n,c);
  }
  box(0,1.0,0,.52,.5,.52,stone,ROCK);
  villageTurned([0,1.25,0],[[.17,0],[.15,1.6],[.13,3.0],[.1,3.08],[.06,3.12],[0,3.14]],8,mul(stone,1.05),ROCK);
  aside(farSeed('village/green/memorial'),()=>villageCrossLights(lod));
  if(lod)return;
  // A worn plinth, chipped mouldings and the rusted pin of the missing cross.
  villageTurned([0,1.25,0],[[.285,0],[.285,.05],[.201,.14],[.223,.18],[.184,.22],[.19,.27],[.156,.31]],8,mul(stone,.84),ROCK);
  villageTurned([0,3.84,0],[[.128,0],[.182,.035],[.175,.09],[.208,.13],[.2,.195],[.125,.223]],8,mul(stone,.9),ROCK);
  aside(1772,()=>{
    beam([0,4.32,0],[.032,4.56,-.01],.043,.043,tint(0x492b1e),IRON);
    for(let i=0;i<4;i++){
      const n=dir(i*PI/2),W={o:[0,1,0],u:cross(Y,n),n};
      for(const s of [-1,1]){
        villageMember(W,.15*s,-.18,.15*s,.05,.032,.032,.259,stone,ROCK);
        villageMember(W,.15*s,.05,0,.185,.032,.032,.259,stone,ROCK);
      }
    }
  });
  // The head broke off long ago; what is left of it lies in the grass by the steps.
  lump([1.9,.1,.6],[.22,.12,.3],mul(stone,.9),ROCK,6,4,.25);
  for(let i=0;i<14;i++){const a=rnd(TAU),y=rnd(1.3,3.8),q=[cos(a)*.155,y,sin(a)*.155];lump(q,[.03,.025,.03],tint(0x6a7a52),ROCK,4,3,.3)}
  villageRingSnow(1.1,1.5,.244,.075,{k:46,bare:.33,id:2,lip:.03});
  villageRingSnow(.76,1.1,.494,.075,{k:38,bare:.36,id:6,lip:.03});
  villageRingSnow(.3,.75,.744,.07,{k:28,bare:.38,id:13,lip:.025});
}
// Three rolled balls packed into one body, so the necks between them are filled in. axis and
// girth give the middle of the body and its radius at a height.
const villageSnowmanShape={
  girth:y=>[[.4,.5,.46],[1.01,.355,.335],[1.46,.228,.218]].reduce((s,[c,r,h])=>s+(r*sqrt(max(0,1-((y-c)/h)**2)))**4.5,0)**(1/4.5),
  axis:y=>[.012+.03*smooth(.3,1.5,y)+.012*sin(y*4),.02*sin(y*2.3)]
};
function villageSnowman(lod){
  const {girth,axis}=villageSnowmanShape,K=lod?7:20,J=lod?7:22;
  const lumpy=(a,y)=>1+.13*(farFbm(cos(a)*1.7+y*1.9,sin(a)*1.7+3,3)-.44);
  // The point on the body at angle a (+z is his front) and height y, k out from it.
  const skin=(a,y,k=0)=>{const r=girth(y)*lumpy(a,y)+k,[x,z]=axis(y);return [x+r*sin(a),y,z+r*cos(a)]};
  const P=[],D=[];
  for(let i=0;i<K;i++){
    P.push([]);D.push([]);
    for(let j=0;j<=J;j++){P[i].push(skin(i/K*TAU,mix(-.03,1.67,(1-cos(PI*mix(.12,1,j/J)))/2)));D[i].push(1)}
  }
  // Rolled up off the green, he is a little grey with it about the base.
  const grime=[.2,.2,.2];
  villageSheet(P,D,{round:true,mid:[0,.8,0],paint:(i,j)=>[grime,SNOW,.42+.58*smooth(.0,.42,P[i][j][1]+.2*farNoise(i*.7,j*.6))]});
  if(lod)return;
  villageMound(0,.03,.86,.74,.15,.3,()=>0,15);
  const coal=tint(0x100f0e),stud=(a,y,r)=>lump(skin(a,y,-r*.25),[r,r,r*.75],coal,CHAR,6,4,.2);
  for(const e of [-1,1])stud(e*.36,1.525,.029);
  for(let i=-3;i<=3;i++)stud(i*.145,1.372+abs(i)**1.6*.012,.0155);
  for(const [y,a] of [[.83,.03],[.985,-.02],[1.13,.04]])stud(a,y,.033);
  // The carrot, shrunk and gone soft at the tip.
  const n0=skin(.02,1.462,-.03),n1=add(n0,[.012,-.004,.15]),n2=add(n1,[.03,-.05,.1]),carrot=tint(0xa8561f);
  tube(n0,n1,.034,.024,carrot,CLOTH,8);tube(n1,n2,.024,.003,mul(carrot,.85),CLOTH,8);
  for(const t of [.35,.62,.86])lathe(add(lerp(n0,n1,t),[0,-.001,0]),[[.0295-t*.004,-.0015],[.031-t*.004,.0015]],7,mul(carrot,.45),CLOTH);
  // Hazel sticks for arms, forked at the ends.
  const stick=tint(0x43352a),twig=(pts,r)=>{for(let i=1;i<pts.length;i++)tube(pts[i-1],pts[i],r*(1-.22*(i-1)),r*(1-.22*i),stick,BARK,5)};
  twig([skin(1.5,1.1,-.08),[.55,1.24,.06],[.78,1.47,.02],[.83,1.62,.05]],.019);
  twig([[.68,1.37,.036],[.86,1.44,.1],[.95,1.5,.09]],.011);twig([[.78,1.47,.02],[.76,1.6,-.05],[.8,1.67,-.09]],.009);
  twig([skin(-1.6,1.08,-.08),[-.52,.98,.08],[-.7,.76,.17],[-.74,.62,.2]],.019);
  twig([[-.63,.85,.135],[-.8,.72,.13],[-.86,.63,.1]],.011);twig([[-.7,.76,.17],[-.69,.63,.28]],.009);
  // A knitted scarf, wound once with both ends hanging stiff.
  const red=tint(0x7a2220),cream=tint(0x9a8a70),SK=18,SP=[],SD=[];
  for(let i=0;i<SK;i++){
    const a=i/SK*TAU,y=1.245+.018*sin(a+.6),c=skin(a,y,.026);
    SP.push([]);SD.push([]);
    for(let j=0;j<=8;j++){
      const t=j/8*TAU,k=.038*cos(t)*(1+.1*sin(i*2.1)),h=.058*sin(t)*(1+.12*sin(i*1.3+1));
      SP[i].push([c[0]+k*sin(a),c[1]+h,c[2]+k*cos(a)]);SD[i].push(1);
    }
  }
  villageSheet(SP,SD,{round:true,mid:[.04,1.245,.01],paint:()=>[red,CLOTH]});
  for(const [a,w,len,k0] of [[.62,.115,.5,.055],[.36,.105,.34,.07]]){
    const T=9,Q=[],R=[];
    for(let i=0;i<=3;i++){
      Q.push([]);R.push([]);
      for(let j=0;j<=T;j++){
        const y=1.262-len*j/T,s=(i/3-.5)*w*(1-.12*sin(j/T*PI)),p=skin(a+.1*j/T,max(y,.7),k0*.62+.014*sin(j*1.5+i)+.012);
        Q[i].push([p[0]+s*cos(a),y,p[2]-s*sin(a)]);R[i].push(1);
      }
    }
    villageSheet(Q,R,{mid:[0,1,0],paint:(i,j)=>[j===T-1||j===T-3?cream:red,CLOTH]});
    for(let i=0;i<6;i++){const p=lerp(Q[0][T],Q[3][T],i/5);tube(add(p,[0,.004,0]),add(p,[rnd(-.008,.008),-rnd(.045,.07),rnd(-.004,.01)]),.007,.004,i%2?cream:red,CLOTH,4)}
  }
  // And an old pail for a hat, knocked over one ear and snowed on.
  const zinc=tint(0x5c5f62),rust=tint(0x4a3428);
  villageIn(villageTilt(.045,1.6,.012,.4,-.05,-.17),()=>{
    lathe([0,0,0],[[.176,0],[.182,.012],[.17,.02],[.143,.21],[.139,.225],[0,.222]],16,zinc,IRON);
    for(const y of [.05,.165])lathe([0,y,0],[[.168-y*.16,-.006],[.1725-y*.16,0],[.168-y*.16,.006]],16,rust,IRON);
    for(const e of [-1,1])tube([e*.165,.035,0],[e*.186,.035,0],.014,.01,rust,IRON,6,true);
    const bail=t=>[.186*cos(t),.035-.155*sin(t)*.55,-.17*sin(t)];
    for(let i=0;i<9;i++)tube(bail(i/9*PI),bail((i+1)/9*PI),.0045,.0045,rust,IRON,4);
    villageMound(.01,0,.135,.13,.062,0,()=>.226,10,0);
  });
}
function villageHoop(){
  const iron=tint(0x2a2826),r=.36,c=[0,.009,0];
  for(let i=0;i<16;i++){const a0=i/16*TAU,a1=(i+1)/16*TAU;tube(add(c,[cos(a0)*r,.0,sin(a0)*r]),add(c,[cos(a1)*r,0,sin(a1)*r]),.012,.012,iron,IRON,4)}
  tube([.2,.01,-.5],[.9,.007,-.2],.012,.01,villageWood.pine(),WOOD,4);
}
function villageGreenKit(G){
  const ground=villageGroundAt(G[0],G[1],G[2]);
  return villageKit('green',lod=>{
    const put=(x,z,turn,build)=>villagePut(x,z,turn,ground(x,z),build);
    put(.2,-.6,.3,()=>villageWell(lod));
    put(2.6,-2.4,-.5,()=>villageTrough(lod));
    put(3.4,3.9,.2,()=>villageTreeSeat(lod));
    put(-3.6,3.0,.1,()=>villageMarketCross(lod));
    put(-1.8,-5.0,PI+.5,()=>villageBench(1.8,villageWood.oak()));
    aside(farSeed('village/apothecary'),()=>put(apothecary.x,apothecary.z,0,()=>villageApothecary(ground,lod)));
    put(1.6,2.3,-.4,()=>villageSnowman(lod));
    if(lod)return;
    put(-.9,3.4,0,()=>villageHoop());
    // Frost pools have irregular shallows and a dark centre. Fit the
    // rim to the ground, leaving the ridges poking through the ice.
    const point=(x,z,h=0)=>[x,ground(x,z)+h,z];
    for(const [x,z,r] of [[-1.6,-2.2,.6],[3.4,-.4,.45],[-2.6,-.4,.5],[1.4,-3.8,.4]]){
      const rim=[],c=point(x,z,.018),blue=tint(0x495667);
      const P=[],D=[];
      for(let i=0;i<14;i++){
        const a=TAU*i/14,w=r*rnd(.68,1.26);
        rim.push(point(x+cos(a)*w,z+sin(a)*w*.7,.008));
        // The snow stops short of the ice in a soft bank.
        const out=.2+.3*farNoise(cos(a)*1.5+x,sin(a)*1.5+z);
        P.push([-.035,.02,.12,.24,out+.12].map((q,j)=>point(x+cos(a)*(w+q),z+sin(a)*(w*.7+q),[-.004,.03,.052,.038,-.02][j])));
        D.push([-.004,.03,.05,.035,-.02]);
      }
      villageSheet(P,D,{round:true,ground:1});
      for(let i=0;i<14;i++){
        const a=rim[i],b=rim[(i+1)%14],col=mul(tint(0x839398),rnd(.6,1.03));
        V(c,Y,x,z,blue,ICE);V(b,Y,b[0],b[2],col,ICE);V(a,Y,a[0],a[2],col,ICE);
        if(i%4===1)villageWeeds(add(b,[0,-.035,0]),rnd(.43,.78));
      }
    }
    // Thaw rings around the stone and timber footings.
    for(const [x,z,r] of [[.2,-.6,1.05],[2.6,-2.4,.91],[3.4,3.9,1.4],[-3.6,3,1.5],[1.6,2.3,.52]]){
      for(let i=0;i<13;i++){
        const a=rnd(0,TAU),w=r+rnd(0,.23);
        const p=point(x+cos(a)*w,z+sin(a)*w,-.025);
        villageWeeds(p,rnd(.54,.98));
      }
    }
    // Banks the wind has left on the open side of things.
    for(const [x,z,rx,rz,h,t] of [[-.2,.9,1.25,.5,.17,.2],[4.5,-3.1,.8,.4,.15,-.9],[-4.7,3.3,.55,1.2,.16,.2],[3.6,2.3,1.3,.5,.14,.1],
      [-2.2,-4.3,1.3,.6,.12,.5],[4.5,.9,.6,.9,.1,.2],[-4.2,-.9,.7,1.1,.11,.4],[-.6,5.0,1.1,.35,.1,-.1],[2.2,-4.5,1.2,.5,.12,-.3]])
      villageMound(x,z,rx,rz,h,t,ground);
    for(let i=0;i<50;i++){
      const x=rnd(-4.7,4.7),z=rnd(-5,4.7);
      if(hypot(x,z)<5.4)villageWeeds(point(x,z,-.028),rnd(.42,.77));
    }
  },70);
}
// A shutterless apothecary's stall at the market edge of the green.
// The boards, velvet and glass all live in the existing near green kit.
// Local z faces the baker. The counter is accessible on both sides.
const apothecary={x:.14,z:5.55,w:2.687,d:1.016};
function villageApothecary(ground,lod){
  const oak=tint(0x5c4034),ebony=tint(0x342733),iron=tint(0x312828),gold=tint(0xc39662);
  const pale=tint(0xc4a673),claret=tint(0x79213d),paper=tint(0xb49e82);
  const groundAt=(x,z)=>ground(apothecary.x+x,apothecary.z+z)-ground(apothecary.x,apothecary.z);
  box(0,.928,0,2.781,.13,1.046,oak);
  box(0,.854,0,2.683,.064,.981,ebony);
  for(const d of [-1,1]){
    const x=d*1.276;
    for(const s of [-1,1]){
      const z=s*.439,y0=groundAt(x,z)-.149;
      post(x,(2.398+y0)/2,z,.104,2.398-y0,.109,oak);
      box(x,.161,z,.132,.286,.13,iron,IRON);
      beam([x,1.854,z],[x*.661,2.303,z],.061,.064,ebony);
      if(!lod)for(const y of [.315,1.077,1.828,2.267]){
        box(x,y,z,.123,.049,.122,gold,BRASS);
      }
    }
    box(0,2.327,d*.439,2.991,.077,.092,ebony);
    box(0,.229,d*.439,2.568,.11,.093,oak);
    box(x,2.327,0,.133,.116,1.343,ebony);
    post(x,2.568,0,.098,.493,.1,ebony);
    for(const s of [-1,1])beam([x,2.816,0],[x,2.294,s*.77],.073,.083,oak);
    tube([x,2.791,0],[x,2.88,0],.094,.094,gold,BRASS,6,true);
    lathe([x,2.874,0],[[.065,0],[.091,.068],[.045,.119],[0,.242]],6,ebony,IRON);
  }
  box(0,2.815,0,3.169,.08,.071,ebony);
  // Stripes, scalloped ends and alternating dark velvet drapes.
  // Common samples along each seam avoid slits where the fabric sags.
  const roof=(t,z)=>{
    const x=3.095*(t-.5);
    return [x,2.871-.522*abs(z)-.063*sin(t*PI)+.018*cos(t*TAU*11),.769*z];
  };
  const valance=(t,s)=>at(roof(t,s),Y,-.167-.068*sin(t*PI*11)**2);
  for(let i=0;i<11;i++)for(const s of [-1,1]){
    const col=i%2?pale:claret;
    const count=lod?1:4;
    for(let j=0;j<count;j++){
      const t=(i+j/count)/11,v=(i+(j+1)/count)/11;
      const a=roof(t,s),b=roof(v,s),c=roof(v,0),d=roof(t,0);
      const n=mul(norm(cross(sub(b,a),sub(d,a))),s);
      face(a,b,c,d,n,col,CLOTH,.281/count,.927);
      face(a,b,valance(v,s),valance(t,s),mul(Z,s),mul(col,.782),CLOTH,.281/count,.214);
    }
  }
  const lantern=()=>villageHangingLantern([.057,2.298,.441],.371,true,lod);
  if(lod)return aside(seed,lantern);
  // Lower fabric panels, draped between the four legs.
  for(const s of [-1,1]){
    const cloth=(i,t)=>{
      const x=(i/32-.5)*2.429;
      return [x,.853-t*(.511+.092*sin(i*PI/32)),s*(.455+.029*t*cos(i*PI/2))];
    };
    for(let i=0;i<32;i++){
      const a=cloth(i,0),b=cloth(i+1,0),c=cloth(i+1,1),d=cloth(i,1);
      const n=mul(norm(cross(sub(d,a),sub(b,a))),s);
      face(a,b,c,d,n,claret,BROCADE,.076,.546,i*.076);
      const left=at(d,Z,.004*s),right=at(c,Z,.004*s);
      face(left,right,at(right,Y,.025),at(left,Y,.025),n,gold,BRASS,.076,.025);
    }
  }
  const top=.993;
  // Brass balance with one loaded pan. The chains follow the tilted
  // beam and join the rims at equal angular intervals.
  const pivot=[-.659,top+.786,.132];
  lathe([-.659,top,.132],[[.147,0],[.133,.051],[.054,.071],[.024,.156],[.019,.793],[.056,.853],[0,.947]],8,gold,BRASS);
  const tip=s=>add(pivot,[.35*s,.055*s,0]);
  beam(tip(-1),tip(1),.032,.046,gold,BRASS);
  for(const s of [-1,1]){
    const p=tip(s),dish=at(p,Y,-.481);
    for(let j=0;j<3;j++)tube(p,at(dish,dir(TAU*j/3),.168),.006,.007,iron,IRON,4);
    lathe(dish,[[0,-.069],[.099,-.047],[.178,0],[.163,.007],[0,-.053]],10,gold,BRASS);
    if(s<0)tube(at(dish,Y,-.05),at(dish,Y,.037),.042,.031,iron,IRON,7,true);
  }
  // Tinted flasks. One luminous draught remains in the ruby decanter.
  box(.516,top+.093,-.261,1.048,.183,.312,oak);
  box(.516,top+.201,-.261,1.102,.04,.338,ebony);
  const bottle=(x,z,y,r,h,col,glow)=>{
    const body=[x,y,z];
    const glass=tint(col);
    lathe(body,[[r*.82,0],[r,.039],[r,h*.65],[r*.417,h*.79],[r*.417,h*.955],[r*.529,h],[0,h]],14,glass,GLASS);
    tube(at(body,Y,h),at(body,Y,h+.042),r*.383,r*.425,pale,WOOD,10,true);
    if(glow)tube(at(body,Y,h*.061),at(body,Y,h*.434),r*1.014,r*1.013,[.272,.009,.031],LAMP,14);
    tube(at(body,Y,h*.445),at(body,Y,h*.608),r*1.022,r*1.02,paper,CLOTH,14);
    const seal=[x,y+h*.527,z+r*1.022];
    tube(at(seal,Z,-.007),at(seal,Z,.006),h*.049,h*.054,claret,CLOTH,7,true);
    villageDisc(at(seal,Z,.008),h*.023,6,gold,BRASS,Z);
  };
  for(const [x,r,h,c] of [[.125,.104,.389,0x495553],[.345,.079,.351,0x5c343d],[.605,.14,.531,0x45305d],[.887,.112,.508,0x74452e]]){
    bottle(x,-.263,top+.221,r,h,c,false);
  }
  bottle(.127,.224,top,.12,.452,0x541831,true);
  bottle(.414,.18,top,.095,.365,0x3a635d,false);
  box(.887,top+.115,.167,.531,.23,.31,ebony);
  box(.887,top+.264,.167,.578,.067,.339,oak);
  for(const s of [-1,1])box(.887+s*.213,top+.151,.33,.049,.289,.039,gold,BRASS);
  box(.887,top+.155,.331,.082,.127,.035,gold,BRASS);
  lantern();
}

function villageGreenBuild(){
  const [gx,gz]=villageGreen,gy=farGround(gx,gz);
  farPlace(villageGreenKit([gx,gz,gy]),gx,gz,{y:gy});
  {
    const {x,z,w,d}=apothecary;
    const a=gx+x,b=gz+z,y=farGround(a,b);
    farBox(a-w/2,a+w/2,b-d/2,b+d/2,y-1,y+2.795);
    farLight([a+.057,y+1.897,b+.458],[.857,.371,.129],3.1);
  }
  farPlace(villageTreeKit('green/tree','crook',tint(0x3d342c)),gx+3.4,gz+3.9,{turn:1.1});
  const at=(x,z)=>[gx+x,gz+z];
  {const [x,z]=at(.2,-.6);farPillar(x,z,1.08,gy-1,gy+3)}
  {const [x,z]=at(2.6,-2.4);const c=cos(-.5),s=sin(-.5);farWall(x-c*.8,z-s*.8,x+c*.8,z+s*.8,.66,gy-1,gy+.7)}
  {const [x,z]=at(3.4,3.9);farPillar(x,z,1.36,gy-1,gy+1)}
  {const [x,z]=at(1.6,2.3);farPillar(x,z,.48,gy-1,gy+1.8)}
  {const [x,z]=at(-1.8,-5.0);const t=PI+.5,c=cos(t),s=sin(t);farWall(x-c*.8,z-s*.8,x+c*.8,z+s*.8,.34,gy-1,gy+.5)}
  // The cross's steps can be climbed.
  const [cx,cz]=at(-3.6,3.0),cy=farGround(cx,cz);
  farFloor((x,z)=>{const d=hypot(x-cx,z-cz);return d>1.5?null:cy+(d<.75?.75:d<1.1?.5:.25)},[cx-1.5,cx+1.5,cz-1.5,cz+1.5]);
  farPillar(cx,cz,.38,cy+.7,cy+4.5);
  villageLamp(gx-3.4,gz-3.4);
  const well=villageFrame(gx+.2,gz-.6,farGround(gx+.2,gz-.6),.3);
  well.light(-.34,1.75,0,[2.12,1.11,.43],5.3);
}

// ---- The lanes: worn into the ground, then laid with setts that the frost has lifted and
// the snow lies between, edged with kerbs; flagged paths from the doors to the lanes; a
// fingerpost where the path from the cabin comes in.
const villageLaneList=()=>[villageLanes.ring,villageLanes.entry,villageLanes.chapel,villageLanes.east];
function villageLaneDistance(x,z,points){
  let best=Infinity;
  for(let i=1;i<points.length;i++){
    const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz));
    best=min(best,hypot(x-ax-dx*t,z-az-dz*t));
  }
  return best;
}
// The lane resampled every step metres: points with their heading.
function villageAlong(points,step){
  const out=[];
  let carry=0;
  for(let i=1;i<points.length;i++){
    const [ax,az]=points[i-1],[bx,bz]=points[i],L=hypot(bx-ax,bz-az),d=[(bx-ax)/L,(bz-az)/L];
    for(let s=carry;s<L;s+=step)out.push({x:ax+d[0]*s,z:az+d[1]*s,d});
    carry=(carry-L)%step;if(carry<0)carry+=step;
  }
  // Blend the heading over more than the road width so that consecutive
  // kerbs on the inside of a bend keep their order.
  const closed=points===villageLanes.ring,N=out.length;
  const sample=i=>out[closed?(i+N)%N:clamp(i,0,N-1)];
  return out.map((p,i)=>{
    const a=sample(i-11),b=sample(i+11),dx=b.x-a.x,dz=b.z-a.z,l=hypot(dx,dz)||1;
    return {x:p.x,z:p.z,d:l>.01?[dx/l,dz/l]:p.d};
  });
}
// How deep the snow lies against the kerb on side e of a lane at (x, z), and how far it
// reaches in over the setts.
function villageLaneSnow(x,z,e){
  const a=farFbm(x*.33+e*7,z*.33-e*5,3)*1.14,b=farNoise(x*.9-e*3,z*.9);
  return {deep:(a-.3)*.24+.02*b,reach:max(.1,.12+1.35*(a-.26)+.3*(b-.5))};
}
function villageSettKit(rows,origin,skip,mouth,next){
  const [x0,z0,y0]=origin,lift=.028,w=villageLaneWidth/2-.3;
  const at=(x,z,up=lift)=>[x-x0,farGround(x,z)-y0+up,z-z0];
  return villageKit('setts/'+x0.toFixed(1)+','+z0.toFixed(1),lod=>{
    const stone=[tint(0x5f5c57),tint(0x58544f),tint(0x66625c),tint(0x534f4b)],snow=villageSnow();
    rows.forEach((r,i)=>{
      const s=[-r.d[1],r.d[0]],d=r.d;
      // Three rows per kerbstone. Fit the two ends independently to the
      // lane, including the slope and the tighter radius of the inside edge.
      if(i%3===1)for(const e of [-1,1]){
        const c=[r.x+s[0]*e*(w+.17),r.z+s[1]*e*(w+.17)];
        if(mouth(c[0],c[1]))continue;
        const end=t=>{
          const p=rows[clamp(i+t,0,rows.length-1)];
          const x=p.x-p.d[1]*e*(w+.17),z=p.z+p.d[0]*e*(w+.17);
          return at(mix(c[0],x,1.436),mix(c[1],z,1.436),.028);
        };
        beam(end(-1),end(1),.18,.2,mul(tint(0x6a665f),rnd(.8,1.1)),ROCK);
        if(!lod)aside(seed,()=>{
          const x=c[0]+s[0]*e*.153,z=c[1]+s[1]*e*.153;
          if(rnd()<.3)villageWeeds(at(x,z,-.024),rnd(.57,.96));
        });
      }
      if(lod)return;
      // The cart track carries on from the lane through the village.
      // Darker wheelings bend a little on the turns, clear of the pale
      // hoar left on the crowns of the setts between them.
      const track=.17*(farNoise(.41*r.x,.41*r.z)-.5);
      const half=w-rnd(0,.18),off=(i%2)*.095;
      for(let a=-half+off;a<half;a+=.19){
        const cx=r.x+s[0]*a+d[0]*rnd(-.012,.012),cz=r.z+s[1]*a+d[1]*rnd(-.012,.012);
        const sd=a<0?-1:1,bank=abs(a)>half*.35&&villageLaneSnow(cx,cz,sd);
        if(skip(cx,cz)||rnd()<.04||bank&&bank.deep>.05&&w-abs(a)<bank.reach*.62-.12)continue;
        const hx=.088,hz=.083,ex=[d[0]*hx,d[1]*hx],ez=[s[0]*hz,s[1]*hz],up=lift+rnd(-.008,.01);
        const q=(i0,j0)=>at(cx+ex[0]*i0+ez[0]*j0,cz+ex[1]*i0+ez[1]*j0,.005);
        const edge=abs(a)>half-.5,frost=rnd()<(edge?.55:.18);
        const rime=smooth(.4,.75,farFbm(cx*.55+4,cz*.55,2)*1.33);
        const worn=1-smooth(.085,.27,abs(abs(a-track)-.664));
        const col=mul(frost?lerp(pick(stone),snow,rnd(.24,.65)*rime):mul(pick(stone),rnd(.75,1.2)),1+.31*rime-.58*worn);
        // Four facets instead of a floating square. Darken the joint
        // around a frost-heaved crown and tilt each facet into the light.
        const u=rnd(0,8),v=rnd(0,8),low=mul(col,.61),high=at(cx,cz,up);
        const p=[q(-1,-1),q(-1,1),q(1,1),q(1,-1)];
        for(let j=0;j<4;j++){
          const A=p[j],B=p[(j+1)%4],n=norm(cross(sub(A,high),sub(B,high)));
          V(high,Y,u,v,col,ROCK);
          V(A,n,u+A[0]-high[0],v+A[2]-high[2],low,ROCK);
          V(B,n,u+B[0]-high[0],v+B[2]-high[2],low,ROCK);
        }
      }
      // Snow lodged in the gaps and drifted at the edges.
      if(i%9===4){
        const a=rnd(-.6,.6)*w,x=r.x+s[0]*a,z=r.z+s[1]*a,f=farFbm(x*.4+3,z*.4,2);
        if(!skip(x,z)&&f>.36)villageMound(x-x0,z-z0,rnd(.4,.85),rnd(.14,.3),.045,atan2(d[1],d[0]),(u,v)=>farGround(u+x0,v+z0)-y0+.022,9);
      }
    });
    if(lod)return;
    // A bank against each kerb, over it in places and feathering out across the setts.
    for(const e of [-1,1]){
      const P=[],D=[];
      const line=rows.filter((_,i)=>i%2===0).concat(next||rows[rows.length-1]);
      for(const r of line){
        const n=[-r.d[1]*e,r.d[0]*e],q=[r.x+n[0]*w,r.z+n[1]*w],lie=villageLaneSnow(q[0],q[1],e);
        // Scour bare patches off the crown, break up the toe into
        // small tongues. Sample in world metres to meet the next kit.
        const scour=farNoise(q[0]*.678+e*2,q[1]*.678);
        const lip=farNoise(q[0]*2.51+e*9,q[1]*2.51)-.5;
        const deep=mouth(q[0]+n[0]*.17,q[1]+n[1]*.17)?-.16:lie.deep-.136*smooth(.38,.88,scour);
        const h=deep+.035*smooth(0,.025,deep),reach=lie.reach*(1.11+lip*.74),p=[],d=[];
        // Across from the verge: its height with none lying, how much of h it gains, and
        // the ground, kerb or setts underneath.
        for(const [k,v0,gain,under] of [[.56+.4*reach,-.02,0,0],[.4+.11*lip,0,.75,0],[.275,.05,.85,0],[.23,.105,.96+lip*.18,.128],[.11,.105,1-lip*.2,.128],[.06,.065,.89,.02],[-reach*.45,.02,.43-lip*.26,.02],[-reach,.006,0,.02]]){
          const v=v0+(h<0?h*max(.5,gain):h*gain);
          p.push(at(q[0]+n[0]*k,q[1]+n[1]*k,v));d.push(v-under);
        }
        P.push(p);D.push(d);
      }
      villageSheet(P,D,{ground:1});
    }
  },40);
}
function villageLanesBuild(){
  const lanes=villageLaneList();
  lanes.forEach((points,k)=>{
    // The entry's setts begin a few metres in, clear of the lamp where the track ends.
    const earlier=lanes.slice(0,k),rows=villageAlong(points,.19).slice(points===villageLanes.entry?13:0);
    const skip=(x,z)=>earlier.some(p=>villageLaneDistance(x,z,p)<villageLaneWidth/2-.12);
    // Neither kerb nor bank runs across the mouth of another lane.
    const mouth=(x,z)=>lanes.some(p=>p!==points&&villageLaneDistance(x,z,p)<villageLaneWidth/2-.12);
    for(let i=0;i<rows.length;i+=63){
      const part=rows.slice(i,i+63),o=part[0],y=farGround(o.x,o.z);
      farPlace(villageSettKit(part,[o.x,o.z,y],skip,mouth,rows[i+63]),o.x,o.z,{y});
    }
  });
}
// The way in is a cart track: two bare wheelings with snow left along the middle and thrown
// up on either side, and dead grass standing where no wheel runs.
function villageCartTrack(){
  const rows=villageAlong([...farTracks.village.slice(15),[61.6,-73.97]],.4),o=rows[rows.length>>1],y=farGround(o.x,o.z);
  farPlace(villageKit('track',lod=>{
    for(const e of [-1,0,1]){
      const P=[],D=[],wide=e?.42:.3;
      rows.forEach((r,i)=>{
        if(lod&&i%3)return;
        const n=[-r.d[1],r.d[0]],m=e*1.28+.3*(farNoise(i*.11,e*3+5)-.5),ends=smooth(0,7,i)*smooth(0,4,rows.length-1-i);
        const lie=(farFbm(i*.29+e*9,4,3)*1.5-.5)*ends-.12*(1-ends),full=smooth(-.06,.22,lie);
        const p=[],d=[],rag=j=>.75+.7*farNoise(i*.9+j*9,e*7);
        for(const [q,k] of [[-1.35,-.022],[-1,.04],[-.55,.42],[-.05,1],[.5,.5],[.95,.06],[1.25,-.022]]){
          const reach=q*wide*(.25+1.2*full)*rag(q<0?1:2),x=r.x+n[0]*(m+reach),z=r.z+n[1]*(m+reach);
          const film=max(-.02,.006+lie*.24),v=k<0?k:lie<0?film*(film<0?1:k):(.012+.056*full)*k*(.6+.8*farNoise(i*1.3+q*3,e+q));
          p.push([x-o.x,farGround(x,z)-y+v,z-o.z]);d.push(v);
        }
        P.push(p);D.push(d);
        if(!e&&!lod&&i%4===1&&rnd()<.6*ends)villageWeeds([r.x+n[0]*(m+rnd(-.2,.2))-o.x,farGround(r.x,r.z)-y-.03,r.z+n[1]*m-o.z],rnd(.4,.8));
      });
      villageSheet(P,D,{ground:1});
    }
  },45),o.x,o.z,{y});
}
// Flags from each door's step to the nearest lane.
function villageDoorPaths(){
  for(const door of farVillage.doors){
    const [px,pz]=[door.p[0]+door.out[0]*.75,door.p[2]+door.out[1]*.75];
    let best=null;
    for(const points of villageLaneList())for(let i=1;i<points.length;i++){
      const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az,t=clamp(((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz));
      const qx=ax+dx*t,qz=az+dz*t,dd=hypot(px-qx,pz-qz);
      if(!best||dd<best.d)best={d:dd,x:qx,z:qz};
    }
    const L=best.d-villageLaneWidth/2+.1;
    if(L<.4)continue;
    const dir=[(best.x-px)/best.d,(best.z-pz)/best.d],y=farGround(px,pz),name=door.house;
    farPlace(villageKit('path/'+name,lod=>{
      const side=[-dir[1],dir[0]];
      for(let t=0;t<L;){
        const l=min(L-t,rnd(.42,.62)),wide=rnd(.75,.95),c=[px+dir[0]*(t+l/2),pz+dir[1]*(t+l/2)];
        for(const e of [-1,1]){
          const cw=wide/2-.02,cc=[c[0]+side[0]*e*cw/2,c[1]+side[1]*e*cw/2];
          const g=(a,b)=>{const x=cc[0]+dir[0]*a+side[0]*b,z=cc[1]+dir[1]*a+side[1]*b;return [x-px,farGround(x,z)-y+.035,z-pz]};
          const ha=l/2-min(.02,l*.18),hb=cw/2-.015,col=rnd()<.25?lerp(tint(0x5f5b55),villageSnow(),.22):mul(tint(0x5f5b55),rnd(.8,1.15));
          const p=[g(-ha,-hb),g(ha,-hb),g(ha,hb),g(-ha,hb)];
          face(...p,Y,col,ROCK,l,cw,rnd(0,8),rnd(0,8));
          // Bed the flags into the track even on a sloping plot.
          if(!lod)for(let i=0;i<4;i++){
            const a=p[i],b=p[(i+1)%4],d=sub(b,a);
            face(a,b,at(b,Y,-.084),at(a,Y,-.084),norm(cross(Y,d)),mul(col,.66),ROCK,hypot(...d),.084);
          }
        }
        t+=l;
      }
    },30),px,pz,{y});
  }
}
// The fingerpost at the head of the entry lane. The letters have
// weathered away, leaving only the chapel, gable and market emblems.
function villageFingerpost(x,z){
  const y=farGround(x,z);
  farPlace(villageKit('fingerpost',lod=>{
    const oak=mul(villageWood.oak(),.85),paint=tint(0x8d8474),iron=tint(0x32292c),ink=tint(0x50332b);
    post(0,1.2,0,.12,2.8,.12,oak,WOOD);
    lathe([0,2.6,0],[[.09,0],[.1,.04],[.05,.12],[0,.16]],8,oak,WOOD);
    for(const [a,y1,mark] of [[-.75,2.3,'cross'],[2.2,2.05,'gable'],[-.05,1.82,'wheel']]){
      const u=[cos(a),0,sin(a)],W={o:[0,y1,0],u,n:[-u[2],0,u[0]]};
      villagePlate(W,[[.041,-.08],[.78,-.08],[.9,0],[.78,.08],[.041,.08]],.02,-.02,paint,WOOD);
      skip(2);
      if(lod)continue;
      aside(seed,()=>{
        villageBlock(W,.088,0,0,.13,.054,.055,iron,IRON);
        tube(villageAt(W,.123,0,-.034),villageAt(W,.123,0,.034),.015,.015,agedGold,BRASS,6,true);
        for(const s of [-1,1]){
          const face={...W,n:mul(W.n,s)};
          const stroke=(x,h,b,t)=>villageMember(face,x,h,b,t,.012,.003,.019,ink,WOOD);
          stroke(.21,-.047,.567,-.047);
          stroke(.207,.047,.583,.047);
          if(mark==='cross'){
            stroke(.704,-.053,.704,.055);
            stroke(.663,.017,.745,.017);
          }else if(mark==='gable'){
            for(const e of [-1,1])stroke(.704,.046,.704+e*.069,-.026);
            stroke(.736,.011,.736,.04);
          }else{
            villageDisc(villageAt(face,.704,0,.022),.051,8,ink,WOOD,face.n);
            villageDisc(villageAt(face,.704,0,.024),.035,8,paint,WOOD,face.n);
            villageDisc(villageAt(face,.704,0,.026),.013,6,ink,WOOD,face.n);
          }
        }
      });
    }
  },40),x,z,{y});
  farPillar(x,z,.12,y-1,y+3);
}

// ---- The churchyard. A dry-stone wall closes the chapel's south and east sides, from the
// tower's buttress round to the chancel's; the way in is the lych-gate off the lane. The
// graves stand in two rows facing the path, with a yew gone grey in the corner.
const villageYard={
  walls:[[77,-103.85,77,-104.72],[77,-106.48,77,-112.2],[77,-112.2,100.8,-112.2],[100.8,-112.2,100.8,-98.4],[100.8,-98.4,97.45,-98.4]],
  gate:[76.2,-105.6],
  path:[[77.4,-105.6],[78.4,-106.4],[79.4,-107.5],[90,-107.6],[97.6,-107.5]],
  yew:[80,-111.05],
  origin:[88.4,-109.6]
};
// A frame that leans: tipped forward by fwd (about its own x) and sideways by side (about
// its own z), then turned and set down at (x, y, z).
function villageTilt(x,y,z,turn,fwd=0,side=0){
  const ct=cos(turn),st=sin(turn),cf=cos(fwd),sf=sin(fwd),cs=cos(side),ss=sin(side);
  const d=([a,b,c])=>{
    const x1=a*cs-b*ss,y1=a*ss+b*cs;
    const y2=y1*cf-c*sf,z2=y1*sf+c*cf;
    return [ct*x1-st*z2,y2,st*x1+ct*z2];
  };
  return {p:(a,b,c)=>add([x,y,z],d([a,b,c])),d};
}
// A dry-stone wall along local x from 0 to L, the ground under it given by ground(x, z):
// courses of rough stones narrowing upward, a coping of stones set on edge, snow along it.
function villageDryWall(L,ground,lod){
  const stones=[tint(0x6d6961),tint(0x5f5b54),tint(0x77736b),tint(0x57534d),tint(0x66625a)],H=1.0,B=.64,Tp=.44;
  skip(1); // Keeps what follows where it is.
  if(lod){
    for(let a=0;a<L-.01;a+=1.2){
      const l=min(1.2,L-a),g=ground(a+l/2,0);
      block([a+l/2,g+H/2-.1,0],[l,0,0],[0,H+.2,0],[0,0,(B+Tp)/2],mul(stones[0],.9),ROCK);
      block([a+l/2,g+H+.12,0],[l,0,0],[0,.26,0],[0,0,Tp],mul(stones[1],.85),ROCK);
    }
    return;
  }
  // A core of dark rubble behind the two battered faces. Follow the
  // bank at both ends of each stretch so no daylight crosses a joint.
  const fill=mul(stones[1],.48),spans=Math.ceil(L/.88);
  const section=x=>{
    const g=ground(x,0);
    return [[x,g-.18,-.241],[x,g-.18,.241],[x,g+1.093,.16],[x,g+1.093,-.16]];
  };
  let prev=section(.026);
  face(...prev,mul(X,-1),fill,ROCK);
  for(let i=1;i<=spans;i++){
    const p=section(mix(.026,L-.026,i/spans));
    for(let j=1;j<4;j++)villageQuad(prev[j],p[j],p[(j+1)%4],prev[(j+1)%4],fill,ROCK,p[j][0]-prev[j][0],j===2?.32:1.27);
    prev=p;
  }
  face(...prev,X,fill,ROCK);
  let y=-.12;
  for(const h of [.24,.21,.2,.19,.18,.16]){
    const th=mix(B,Tp,clamp((y+h/2)/H));
    let a=-rnd(0,.25);
    while(a<L){
      const l=rnd(.24,.5),a0=max(0,a),a1=min(L,a+l);
      if(a1-a0>.06){
        const c=(a0+a1)/2,g=ground(c,0);
        block([c,g+y+h/2,rnd(-.02,.02)],[a1-a0-.018,rnd(-.025,.025),0],[0,h-.012,rnd(-.02,.02)],[0,0,th+rnd(-.03,.05)],mul(pick(stones),rnd(.78,1.15)),ROCK);
      }
      a+=l;
    }
    y+=h;
  }
  for(let a=.05;a<L-.04;a+=rnd(.09,.13)){
    const g=ground(a,0),hh=rnd(.22,.3);
    block([a,g+y+hh/2-.03,0],[rnd(.06,.09),0,0],[rnd(-.04,.04),hh,0],[0,0,Tp+rnd(0,.08)],mul(pick(stones),rnd(.75,1.05)),ROCK);
  }
  // The wind has filled the angle at the wall's foot in some bays and swept it in others.
  aside(seed,()=>{
    for(const e of [-1,1])for(let a=.1;a<L-1;a+=3.1)
      if(farHash(floor(a*3)+e,floor(L*10))<.6)villageDrift({o:[0,0,0],u:X,n:[0,0,e]},a,min(L-.1,a+2.9),B/2-.02,ground,.42);
  });
  const cope=[],nc=max(3,Math.ceil(L/.27));
  for(let i=0;i<=nc;i++){const a=mix(.03,L-.03,i/nc);cope.push([a,ground(a,0)+y+.222,0])}
  villageCapSnow(cope,Z,Tp/2+.02,.1,{lip:.02,bare:.35});
  for(let a=.3;a<L-.2;a+=rnd(.6,1.1))skip(9);
  for(let a=rnd(0,3);a<L;a+=rnd(2.5,5)){
    const s=rnd()<.5?-1:1,g=ground(a,s*.6);
    lump([a,g+.06,s*.6],[rnd(.12,.2),rnd(.07,.1),rnd(.1,.16)],mul(pick(stones),rnd(.8,1)),ROCK,6,3,.15);
  }
}
function villageYardWalls(){
  villageYard.walls.forEach(([ax,az,bx,bz],i)=>{
    const L=hypot(bx-ax,bz-az),turn=Math.atan2(bz-az,bx-ax),y=farGround(ax,az),ground=villageGroundAt(ax,az,y,turn);
    farPlace(villageKit('yard/wall'+i,lod=>villageDryWall(L,ground,lod),45),ax,az,{y,turn});
    let lo=1e9,hi=-1e9;
    for(let t=0;t<=1.001;t+=.1){const g=farGround(mix(ax,bx,t),mix(az,bz,t));lo=min(lo,g);hi=max(hi,g)}
    farWall(ax,az,bx,bz,.64,lo-1,hi+1.4);
  });
}
// Slates in courses down a slope from the ridge (r0, r1) to the eaves (e0, e1).
function villageSlates(r0,r1,e0,e1,col,lod){
  const n0=norm(cross(sub(r1,r0),sub(e0,r0))),up=n0[1]<0?mul(n0,-1):n0;
  if(lod){face(r0,r1,e1,e0,up,col,SLATE);return}
  const len=hypot(...sub(e0,r0)),courses=Math.ceil(len/.12),pieces=Math.ceil(hypot(...sub(r1,r0))/.24);
  for(let i=0;i<courses;i++){
    const t0=i/courses,t1=min(1,(i+1.5)/courses),lift=mul(up,.014),lift2=mul(up,.004);
    const a0=lerp(r0,e0,t0),b0=lerp(r1,e1,t0),a1=lerp(r0,e0,t1),b1=lerp(r1,e1,t1),off=i%2?.5:0;
    for(let j=-1;j<pieces;j++){
      const s0=clamp((j+off)/pieces),s1=clamp((j+1+off)/pieces);
      if(s1-s0<.01)continue;
      face(add(lerp(a0,b0,s0),lift2),add(lerp(a0,b0,s1),lift2),add(lerp(a1,b1,s1),lift),add(lerp(a1,b1,s0),lift),up,mul(col,rnd(.75,1.2)),SLATE,(s1-s0)*.24,.18);
    }
  }
}
// A lantern hanging on a chain from top.
function villageHangingLantern(top,drop,lit=true,lod=0){
  const iron=tint(0x1f1d1b),c=[top[0],top[1]-drop,top[2]];
  if(lod){
    // The chain thins to a line, but the lamp is still visible
    // through the lanes and under the lych-gate.
    tube(top,at(c,Y,.21),.009,.009,iron,IRON,4);
    villageLanternBody(c,lit,lod);
    return c;
  }
  for(let y=top[1];y>c[1]+.23;y-=.06)tube([c[0],y,c[2]],[c[0],y-.06,c[2]],.007,.007,iron,IRON,4);
  villageLanternBody(c,lit);
  skip(14);
  return c;
}
// The lych-gate: oak posts on low stone walls, a slate roof, a lantern under it, its two
// leaves standing open into the churchyard. Built about the middle of its passage, which
// runs along x; the churchyard wall's line is x = .8.
const villageGateSize={P:.8,Q:.85,E:2.15,R:3.15,open:[1.75,1.92]};
function villageGateLeaf(s){
  const {P,Q}=villageGateSize,phi=villageGateSize.open[s>0?0:1],d=[sin(phi),0,-s*cos(phi)];
  return {hinge:[P+.252,s*(Q-.08)],d,len:Q-.08};
}
function villageLychGate(lod,ground){
  const {P,Q,E,R}=villageGateSize,oak=mul(villageWood.oak(),.8),dark=villageWood.dark(),stone=tint(0x6d6961),dressed=tint(0x847f75),slate=tint(0x3b3e43),snow=villageSnow(),iron=tint(0x1f1d1b);
  // The low walls under its sides, coped, an oak seat along each.
  for(const s of [-1,1]){
    const g=ground(0,s*Q);
    aside(seed,()=>{
      const low=min(g-.155,ground(-P-.16,s*Q)-.099,ground(P+.16,s*Q)-.099);
      box(0,(low+g+.473)/2,s*Q,2*P+.286,g+.473-low,.253,mul(stone,.48),ROCK);
    });
    for(const [y,h] of [[-.1,.32],[.22,.24]])for(let a=-P-.16;a<P+.16-.01;){
      const l=min(rnd(.26,.4),P+.16-a);
      block([a+l/2,g+y+h/2,s*Q],[l-.015,0,0],[0,h-.012,0],[0,0,.3+rnd(-.02,.03)],mul(stone,rnd(.8,1.12)),ROCK);
      a+=l;
    }
    block([0,g+.5,s*Q],[2*P+.42,0,0],[0,.07,0],[0,0,.38],dressed,ROCK);
    block([0,g+.555,s*(Q-.04)],[2*P-.1,0,0],[0,.04,0],[0,0,.28],oak,WOOD);
  }
  // Posts, plates, tie beams, king posts and the ridge.
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const g=ground(0,sz*Q);
    post(sx*P,(g+.5+E)/2,sz*Q,.16,E-g-.5,.16,oak,WOOD);
    beam([sx*P,E-.5,sz*Q],[sx*P,E+.04,sz*(Q-.42)],.1,.08,oak,WOOD);
  }
  for(const sx of [-1,1])block([sx*P,E+.06,0],[0,0,2*Q+.56],[0,.12,0],[.18,0,0],oak,WOOD);
  for(const sz of [-1,1]){
    block([0,E+.14,sz*Q],[2*P+.42,0,0],[0,.14,0],[0,0,.16],oak,WOOD);
    post(0,(E+.21+R)/2,sz*Q,.12,R-E-.21,.12,oak,WOOD);
    for(const sx of [-1,1]){
      plumbBeam([sx*(P+.45),E+.02,sz*(Q+.322)],[0,R+.1,sz*(Q+.322)],.2,.044,dark,WOOD);
      plumbBeam([sx*(P-.05),E+.21,sz*Q],[0,R-.05,sz*Q],.1,.08,oak,WOOD);
    }
  }
  block([0,R,0],[0,0,2*Q+.62],[0,.16,0],[.1,0,0],oak,WOOD);
  const pitch=(R+.12-E)/(P+.48),height=x=>R+.12-pitch*abs(x);
  for(let z=-Q-.2;z<=Q+.2;z+=.42)for(const sx of [-1,1]){
    const x=sx*(P+.4);
    plumbBeam([x,height(x)-.123,z],[0,height(0)-.123,z],.08,.05,oak,WOOD);
  }
  // The roof, its ridge tiles and the snow lying on it.
  for(const sx of [-1,1]){
    const r0=[0,R+.12,-Q-.32],r1=[0,R+.12,Q+.32],e0=[sx*(P+.48),E,-Q-.32],e1=[sx*(P+.48),E,Q+.32];
    const corners=sx>0?[r0,r1,e1,e0]:[r1,r0,e0,e1];
    villageSlab(...corners,.054,lod?slate:mul(oak,.6),lod?SLATE:WOOD,2.34,1.7);
    if(lod)continue;
    villageSlates(r0,r1,e0,e1,slate,lod);
    const at=([x,y,z])=>[x*(x?1:0),y+.033,z],E0=at(e0),E1=at(e1),R0=at(r0),R1=at(r1);
    villageSnowOn(E0,E1,R1,R0,.12,{step:.32,seat:true,bare:.34});
    for(let z=-Q;z<=Q;z+=.5)skip(9);
  }
  tube([0,R+.176,-Q-.34],[0,R+.176,Q+.34],.081,.081,mul(slate,.8),SLATE,6,true);
  villageHangingLantern([0,R-.05,0],.62,true,lod);
  if(lod)return;
  // Two dried roses left on the oak seat. One end of the ribbon
  // hangs down across the coping under it.
  aside(1775,()=>villageIn(villageFrame(0,Q-.04,ground(0,Q)+.575,0),()=>{
    const stem=tint(0x837545),leaf=tint(0x756b38),ribbon=tint(0x932436);
    for(const s of [-1,1]){
      const a=[-.021,.017,.023*s],b=[-.188+.045*s,.023,.053*s];
      farSweep([[.33,.004,.029*s],[.118,.008,.004*s],a,b],[.005,.005,.004,.004],4,stem,CLOTH);
      villageQuad(a,[-.077,.008,.069*s],[-.143,.011,.097*s],[-.068,.036,.049*s],leaf,CLOTH);
      driedRose(b,.058);
    }
    tube([.099,.009,0],[.137,.009,0],.016,.014,ribbon,CLOTH,6,true);
    const knot=[[.112,.021,-.009],[.143,.003,-.143],[.142,-.043,-.158],[.191,-.16,-.166]];
    for(let i=1;i<knot.length;i++){
      const a=knot[i-1],b=knot[i];
      villageQuad(at(a,X,-.014),at(a,X,.014),at(b,X,.014),at(b,X,-.014),ribbon,CLOTH);
    }
  }));
  // Flags under it, and a run of them from the lane round to its mouth.
  const flag=(x,z,l,w,turn=0)=>{
    const c=cos(turn),s=sin(turn),g=(a,b)=>{const px=x+c*a-s*b,pz=z+s*a+c*b;return [px,ground(px,pz)+.035,pz]};
    villageSlab(g(-l/2,w/2),g(l/2,w/2),g(l/2,-w/2),g(-l/2,-w/2),.079,rnd()<.25?lerp(dressed,snow,.6):mul(dressed,rnd(.75,1.1)),ROCK,l,w);
    skip(2);
  };
  for(let x=-P+.02;x<P-.05;x+=.4)for(const z of [-.34,.34])flag(x+.2,z+rnd(-.014,.014),.38,.64);
  const run=[[-1.2,2.6],[-1.5,1.5],[-1.5,.45],[-.95,0]];
  for(let k=1;k<run.length;k++){
    const [ax,az]=run[k-1],[bx,bz]=run[k],L=hypot(bx-ax,bz-az),turn=Math.atan2(bz-az,bx-ax);
    for(let t=.25;t<L;t+=.52){
      const corner=k===run.length-1;
      if(corner)flag(-1.226,.125,.626,.682,rnd(-.018,.018));
      else flag(mix(ax,bx,t/L),mix(az,bz,t/L),.46,.756,turn+rnd(-.018,.018));
    }
  }
  // The two leaves of the gate, open.
  for(const s of [-1,1]){
    const {hinge,d,len}=villageGateLeaf(s),n=[-d[2],0,d[0]],g=ground(hinge[0],hinge[1]);
    const W={o:[hinge[0],g,hinge[1]],u:d,n};
    for(let a=.06;a<len-.02;a+=.105)block(villageAt(W,a,.62,0),mul(d,.075),[0,1.02,0],mul(n,.024),mul(oak,rnd(.85,1.05)),WOOD);
    for(const y of [.28,.98])block(villageAt(W,len/2,y,.028),mul(d,len),[0,.08,0],mul(n,.036),oak,WOOD);
    villageMember(W,.06,.32,len-.06,.94,.07,.036,.028,oak,WOOD);
    for(const y of [.28,.98])block(villageAt(W,.137,y,-.015),mul(d,.289),[0,.035,0],mul(n,.011),iron,IRON);
    block(villageAt(W,len-.069,.68,.029),mul(d,.036),[0,.103,0],mul(n,.04),iron,IRON);
    aside(seed,()=>{
      // Carry the pintles past the coping before starting the leaves.
      // The lower hinge returns to masonry, the upper one to the post.
      for(const y of [.28,.98]){
        const start=y<.5?P+.117:P+.023;
        beam([start,g+y,s*(Q-.048)],villageAt(W,0,y,0),.06,.069,iron,IRON);
        tube(villageAt(W,0,y-.066,0),villageAt(W,0,y+.066,0),.033,.033,iron,IRON,6,true);
        for(const a of [.079,.219])tube(villageAt(W,a,y,-.013),villageAt(W,a,y,-.032),.014,.012,agedGold,BRASS,5,true);
      }
      villageBlock(W,len-.071,.674,.055,.111,.029,.022,iron,IRON);
    });
  }
  // A drift against the north wall, footprints none.
  villageMound(-.2,.66,.75,.16,.12,0,ground);
  skip(9);
}
function villageLychGateBuild(){
  const [x,z]=villageYard.gate,y=farGround(x,z),ground=villageGroundAt(x,z,y),{P,Q,R}=villageGateSize;
  farPlace(villageKit('yard/lychgate',lod=>villageLychGate(lod,ground),50),x,z,{y});
  for(const s of [-1,1]){
    farWall(x-P-.16,z+s*Q,x+P+.16,z+s*Q,.32,y-1,y+.62);
    const {hinge,d,len}=villageGateLeaf(s),hx=x+hinge[0],hz=z+hinge[1];
    farWall(hx+d[0]*.05,hz+d[2]*.05,hx+d[0]*len,hz+d[2]*len,.08,y-1,y+1.2);
  }
  const lantern=[x,y+R-.05-.62,z];
  const light=farLight(lantern,[2.2,1.15,.42],8);
  far.onFrame.push(({eye,region,dt,t})=>{
    if(region!==1||!dt||hypot(eye[0]-x,eye[2]-z)>60)return false;
    light.gain=.92+.05*sin(t*2.3+sin(t*7.1)*.6)+.03*sin(t*12.7);
    return true;
  });
}

// ---- The graves: two rows of stones facing the path, three more behind the chancel. The
// layout is drawn once from its own seed, so the kit and the walls round each stone agree.
function villageGraveLayout(){
  let out;
  aside(farSeed('village/yard/layout'),()=>{
    out=[];
    const special={A:{2:'fallen',4:'cross',7:'tomb',8:null,13:'fresh'},B:{0:null,1:null,6:'child',10:'rails',11:null,14:'broken'}};
    const tops=['round','round','point','shoulder','flat'],greys=[0x77736b,0x6a675f,0x807b71,0x5d5a54,0x8a857a];
    const add1=(x,z,turn,kind)=>{
      const lean=rnd()<.3?rnd(.06,.2)*(rnd()<.5?-1:1):rnd(-.04,.04);
      out.push({kind,x,z,turn,fwd:lean,side:rnd(-.05,.05)+(rnd()<.15?rnd(-.12,.12):0),
        w:kind==='child'?.38:rnd(.46,.74),h:kind==='child'?.46:rnd(.62,1.05),t:rnd(.07,.12),
        top:pick(tops),col:mul(tint(pick(greys)),rnd(.85,1.08)),plinth:rnd()<.3,kerb:rnd()<.38,
        letters:Math.floor(rnd(2,6)),flowers:rnd()<.18});
    };
    for(const [row,z0] of [['A',-108.45],['B',-110.3]])for(let i=0;i<17;i++){
      const s=special[row];
      let kind=i in s?s[i]:(rnd()<.13?null:'stone');
      if(!kind)continue;
      add1(79.4+i*1.2+rnd(-.1,.1),z0+rnd(-.07,.07),rnd(-.06,.06),kind);
    }
    for(const z of [-100.9,-102.5,-104.1])add1(97.3+rnd(-.05,.05),z+rnd(-.08,.08),PI/2+rnd(-.05,.05),'stone');
  });
  return out;
}
function villageHeadstoneShape(g){
  const {w,h}=g,hw=w/2,b=-.15;
  if(g.top==='round'){const p=[[-hw,b],[hw,b],[hw,h-hw]];for(let i=1;i<8;i++){const a=i/8*PI;p.push([hw*cos(a),h-hw+hw*sin(a)])}p.push([-hw,h-hw]);return p}
  if(g.top==='point')return [[-hw,b],[hw,b],[hw,h*.74],[hw*.62,h*.9],[0,h],[-hw*.62,h*.9],[-hw,h*.74]];
  if(g.top==='shoulder')return [[-hw,b],[hw,b],[hw,h*.8],[hw*.72,h*.84],[hw*.6,h*.93],[hw*.3,h*.985],[0,h],[-hw*.3,h*.985],[-hw*.6,h*.93],[-hw*.72,h*.84],[-hw,h*.8]];
  return [[-hw,b],[hw,b],[hw,h*.9],[-hw,h*.9]];
}
// One stone, in its own metres: its foot at the origin, its face toward +z.
function villageHeadstone(g,lod,poly=villageHeadstoneShape(g)){
  const W={o:[0,0,0],u:X,n:Z},{w,h,t,col}=g,bevel=lod?0:.014;
  skip(1);
  villagePlate(W,poly,t/2-bevel,-t/2,col,ROCK);
  if(bevel){
    // The arris worn off round the face, and a sunk border just inside it.
    const c=[0,h*.45],inset=d=>poly.map(([a,b])=>{const q=[c[0]-a,c[1]-b],l=hypot(...q);return [a+q[0]*d/l,b+q[1]*d/l]});
    const a=inset(.02),b=inset(.062),p=([x,y],z)=>[x,y,z];
    for(let i=0;i<poly.length;i++){
      const k=(i+1)%poly.length,e=norm([poly[k][1]-poly[i][1],poly[i][0]-poly[k][0],0]);
      face(p(poly[i],t/2-bevel),p(poly[k],t/2-bevel),p(a[k],t/2),p(a[i],t/2),norm(add(e,[0,0,1.2])),mul(col,1.12),ROCK,hypot(...sub(p(poly[k],0),p(poly[i],0))),.03,poly[i][0]+poly[i][1],0);
      face(p(a[i],t/2),p(a[k],t/2),p(b[k],t/2-.004),p(b[i],t/2-.004),norm(add(mul(e,-.5),[0,0,1])),mul(col,.92),ROCK,hypot(...sub(p(a[k],0),p(a[i],0))),.05,a[i][0]+a[i][1],.3);
    }
    villageFan(W,b,t/2-.004,Z,col,ROCK);
  }
  const top=max(...poly.map(q=>q[1]));
  if(g.top==='flat'&&poly.length===4){
    block([0,top+.04,0],[w+.07,0,0],[0,.08,0],[0,0,t+.05],mul(col,.95),ROCK);
    villagePlate(W,[[-w*.3,top+.08],[w*.3,top+.08],[0,top+.2]],t/2-.01,-t/2+.01,col,ROCK);
  }
  if(g.plinth)block([0,.03,0],[w+.16,0,0],[0,.16,0],[0,0,t+.18],mul(col,.88),ROCK);
  if(lod)return;
  const ink=mul(col,.5);
  for(let i=0;i<g.letters;i++){
    const y=min(top-.16,h*.68)-i*.075,ww=w*(i===0?.42:rnd(.3,.72));
    if(y<.12)break;
    // Broken strokes of an inscription, lost in patches beneath the lichen.
    const count=Math.round(ww/.027);
    for(let j=0;j<count;j++){
      const wear=farHash(j+floor(w*1000),i*23+floor(h*1000));
      if(wear<.18)continue;
      const x=ww*(j/count-.5),b=x+.014*wear+.003,yy=y+.014+.017*wear,z=t/2+.003;
      villageQuad([x,y,z],[b,y,z],[b,yy,z],[x,yy,z],mul(ink,1.37-wear*.65),ROCK,.017,.03,x,y);
    }
  }
  const lichen=[tint(0x9a9a62),tint(0x7d8a6a),tint(0xb0a878)];
  for(let i=0;i<3;i++)villageDisc([rnd(-w*.296,w*.296),rnd(.097,top*.635),t/2+.004+i*.0008],min(w*.116,rnd(.025,.07)),7,pick(lichen),ROCK,Z);
  if(!g.laid){
    const flat=g.top==='flat'&&poly.length===4,line=flat?[[w/2+.035,top+.08],[w*.32,top+.08],[w*.16,top+.14],[0,top+.2],[-w*.16,top+.14],[-w*.32,top+.08],[-w/2-.035,top+.08]]:poly.slice(2);
    villageCapSnow(line.map(([a,b])=>[a,b,0]),Z,t/2+(flat?.01:0),.085,{lip:.014});
  }
  skip(8);
}
// The plot behind a stone: kerbs round snow, or a mound under it.
function villageGravePlot(g,len){
  const kerb=mul(g.col,.95),soil=tint(0x4a4038);
  skip(1);
  const head=g.kind==='cross'?.584:.141,tail=head+len;
  if(g.kerb){
    for(const s of [-1,1])block([s*.42,.032,-head-(len-.04)/2],[.08,0,0],[0,.196,0],[0,0,len-.04],kerb,ROCK);
    block([0,.032,-tail],[.92,0,0],[0,.196,0],[0,0,.08],kerb,ROCK);
    const lie=rnd(.4,.9);
    aside(seed,()=>box(0,.004,-head-len/2,.765,.15,len-.035,soil,SOIL));
    villageSnowOn([-.385,.079,-head],[.385,.079,-head],[.385,.079,-head-len+.03],[-.385,.079,-head-len+.03],.11,{step:.26,lip:0,bare:.95-lie});
  }else{
    villageMound(0,-head-len/2,.44,len*.52,.17,0,()=>0,12);
    skip(18);
  }
  if(g.flowers){
    const jar=[rnd(-.2,.2),g.kerb?.078:.018,-head-.156];
    lathe(jar,[[.045,-.043],[.05,.12],[.04,.15],[0,.15]],7,tint(0x5d6a66,.9),GLASS);
    for(let i=0;i<5;i++){
      const tip=add(jar,[rnd(-.12,.12),rnd(.3,.42),rnd(-.1,.1)]);
      tube(add(jar,[0,.12,0]),tip,.005,.003,tint(0x5a4a30),GRASS,3);
      if(i%2===0)lathe(tip,[[0,-.011],[.019,.006],[.015,.026],[0,.039]],4,tint(0x9a6145),CLOTH);
    }
  }
}
function villageTallCross(col,lod){
  skip(1);
  for(const [y,s,h] of [[.06,1.15,.24],[.28,.82,.2],[.46,.52,.18]]){
    block([0,y,0],[s,0,0],[0,h,0],[0,0,s],mul(col,rnd(.9,1.05)),ROCK);
    const top=y+h/2,in0=y<.4?s/2-.165:.09;
    if(!lod)for(const e of [-1,1])villageSnowOn([-s/2,top,e*s/2],[s/2,top,e*s/2],[s/2,top,e*in0],[-s/2,top,e*in0],.075,{step:.2,lip:.02,bare:.12,seat:true});
    skip(7);
  }
  block([0,1.384,0],[.17,0,0],[0,1.692,0],[0,0,.15],col,ROCK);
  block([0,1.86,0],[.66,0,0],[0,.16,0],[0,0,.14],col,ROCK);
  for(let i=0;i<12&&!lod;i++){const a0=i/12*TAU,a1=(i+1)/12*TAU,r=.22;tube([r*cos(a0),1.86+r*sin(a0),0],[r*cos(a1),1.86+r*sin(a1),0],.03,.03,col,ROCK,5)}
  skip(7);
  if(lod)return;
  villageCapSnow([-.09,-.03,.03,.09].map(x=>[x,2.23,0]),Z,.075,.075);
  for(const e of [-1,1])villageCapSnow([.09,.15,.22,.29,.33].map(x=>[e*x,1.94,0]),Z,.07,.07);
}
const villageTombLength=1.576;
function villageTableTomb(col){
  const dressed=mul(col,1.05),z=-villageTombLength/2;
  skip(1);
  block([0,.04,z],[1.22,0,0],[0,.2,0],[0,0,villageTombLength],mul(col,.85),ROCK);
  block([0,.45,z],[.94,0,0],[0,.62,0],[0,0,1.36],col,ROCK);
  for(const s of [-1,1]){
    const side={o:[s*.47,0,z],u:Z,n:mul(X,s)};
    for(const a of [-.402,0,.402]){
      const arch=villageArch(a,.306,.641);
      villagePlate(side,villageArchShape(arch,.24,3),.019,-.004,mul(col,.735),ROCK);
    }
    for(const zz of [z+.68,z-.68])villageTurned([s*.47,.14,zz],[[.06,0],[.05,.1],[.07,.3],[.05,.55],[.06,.62],[0,.62]],8,dressed,ROCK);
  }
  aside(seed,()=>box(0,.757,z,1.085,.073,1.486,mul(col,.854),ROCK));
  block([0,.83,z+.39],[1.14,0,0],[0,.1,0],[0,0,.766],dressed,ROCK);
  block([.026,.835,z-.39],[1.14,rnd(-.02,.02),0],[0,.1,0],[0,0,.766],mul(dressed,.95),ROCK);
  villageSnowOn([-.56,.882,z+.77],[.56,.882,z+.77],[.56,.882,z-.77],[-.56,.882,z-.77],.105,{step:.24,lip:.025,bare:.45});
  skip(27);
}
function villageRailedPlot(col,lod){
  const iron=tint(0x23211f),X0=-1.0,X1=1.0,Z0=-1.55,Z1=0;
  skip(1);
  const side=(ax,az,bx,bz)=>{
    const L=hypot(bx-ax,bz-az),n=Math.round(L/.12);
    for(let i=1;i<n&&!lod;i++){
      if(rnd()<.06)continue;
      const x=mix(ax,bx,i/n),z=mix(az,bz,i/n),bend=rnd()<.08?[rnd(-.12,.12),0,rnd(-.12,.12)]:[0,0,0];
      tube([x,0,z],add([x,.95,z],bend),.011,.011,iron,IRON,4);
      lathe(add([x,.95,z],bend),[[.024,0],[0,.08]],4,iron,IRON);
    }
    for(const y of [.14,.86])tube([ax,y,az],[bx,y,bz],.013,.013,iron,IRON,4);
  };
  side(X0,Z1,X1,Z1);side(X1,Z1,X1,Z0);side(X1,Z0,X0,Z0);side(X0,Z0,X0,Z1);
  for(const [x,z] of [[X0,Z0],[X1,Z0],[X0,Z1],[X1,Z1]]){tube([x,0,z],[x,1.02,z],.03,.025,iron,IRON,5);lump([x,1.06,z],[.045,.05,.045],iron,IRON,6,3,0)}
  const c=[0,0,-.75];
  block(add(c,[0,.05,0]),[.78,0,0],[0,.24,0],[0,0,.78],mul(col,.9),ROCK);
  block(add(c,[0,.44,0]),[.56,0,0],[0,.56,0],[0,0,.56],col,ROCK);
  block(add(c,[0,.75,0]),[.64,0,0],[0,.07,0],[0,0,.64],mul(col,1.05),ROCK);
  villageTurned(add(c,[0,.78,0]),[[.2,0],[.14,1.5],[0,1.72]],4,col,ROCK);
  if(!lod){
    villageSnowOn([-.31,.785,-.44],[.31,.785,-.44],[.31,.785,-.6],[-.31,.785,-.6],.06,{step:.2,lip:.02,seat:true});
    villageMound(0,-.75,1.0,.78,.12,0,()=>0,14);
  }
  skip(24);
}
function villageFreshGrave(){
  const soil=tint(0x3a2c22),pine=villageWood.pine(),frost=villageSnow();
  lump([0,.04,-.844],[.46,.26,.713],lerp(soil,frost,.18),SOIL,9,4,.116);
  for(let i=0;i<6;i++){
    const x=rnd(-.314,.314),z=rnd(-1.299,-.438),d=hypot(x/.46,(z+.844)/.713);
    const h=.282-.11*min(.7,d)-.64*max(0,d-.7);
    lump([x,h,z],[rnd(.06,.12),.062,rnd(.05,.1)],lerp(soil,frost,.38),SOIL,5,2,.3);
  }
  post(0,.46,-.04,.06,1.02,.045,pine,WOOD);
  block([0,.76,-.009],[.42,0,0],[0,.06,0],[0,0,.032],pine,WOOD);
  aside(seed,()=>{
    const bolt=tint(0x72553a);
    box(0,.6,-.014,.14,.08,.013,tint(0x2a2622),IRON);
    for(const y of [.575,.625,.763])tube([0,y,-.024],[0,y,y>.7?.012:-.003],.009,.007,bolt,BRASS,6,true);
  });
  // A wreath leaning on it, gone brown.
  const leaf=[tint(0x3b3a26),tint(0x4a3a24),tint(0x2f3324)];
  for(let i=0;i<14;i++){const a=i/14*TAU;lump([cos(a)*.17,.212+sin(a)*.17,.069-sin(a)*.058],[.053,.055,.041],pick(leaf),CLOTH,5,2,.36)}
  for(const a of [.3,2.1,4.0]){
    const p=[cos(a)*.17,.212+sin(a)*.17,.088-sin(a)*.058];
    lump(p,[.03,.025,.02],tint(0x6a2a26),CLOTH,5,2,.3);
    aside(seed,()=>driedRose(p,.038));
  }
  // The spade still in the earth, the boards set aside.
  tube([.28,.213,-1.35],[.348,1.029,-1.307],.016,.016,pine,WOOD,5);
  aside(seed,()=>{
    const iron=tint(0x4a4844);
    tube([.28,.199,-1.35],[.294,.355,-1.343],.024,.02,iron,IRON,6);
    for(const s of [-1,1]){
      const arm=[.354+s*.062,1.076,-1.304];
      farSweep([[.343,.976,-1.311],arm,[.36+s*.052,1.17,-1.3]],[.018,.012,.014],5,iron,IRON);
    }
  });
  block([.36,1.17,-1.3],[.12,0,0],[0,.03,0],[0,0,.03],pine,WOOD);
  villageQuad([.19,-.05,-1.39],[.37,-.03,-1.36],[.39,.26,-1.34],[.21,.24,-1.37],tint(0x4a4844),IRON);
  for(const j of [0,1])block([.599+j*.052,.009+j*.03,-.83],[.174,0,0],[0,.03,0],[.045*j,0,1.47],mul(pine,rnd(.7,.9)),WOOD);
}
function villageBarrow(){
  const iron=tint(0x4a3a30),wood=villageWood.pine();
  skip(1); // Keeps what follows where it is.
  const pan=[[-.26,.3,.1],[.26,.3,.1],[.3,.3,-.55],[-.3,.3,-.55]];
  const rim=[[-.32,.55,.22],[.32,.55,.22],[.36,.55,-.6],[-.36,.55,-.6]];
  villageQuad(...pan,iron,IRON);
  aside(seed,()=>{
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      villageQuad(pan[i],pan[j],rim[j],rim[i],iron,IRON);
      tube(rim[i],rim[j],.011,.011,iron,IRON,5);
    }
    tube([-.238,.188,.38],[.238,.188,.38],.022,.022,iron,IRON,6);
    for(const z of [-.426,.052])box(0,.267,z,.56,.071,.052,wood,WOOD);
  });
  villageLatheX([-.03,.188,.38],[[0,0],[.2,0],[.2,.06],[0,.06]],10,tint(0x2a2826),IRON);
  for(const s of [-1,1]){
    const elbow=[s*.246,.286,-.55];
    tube([s*.2,.188,.38],elbow,.024,.024,wood,WOOD,5);
    tube([s*.24,.28,-.45],[s*.24,-.021,-.5],.018,.018,wood,WOOD,4);
    aside(seed,()=>tube(elbow,[s*.275,.544,-1.05],.024,.021,wood,WOOD,5));
  }
  villageTuft([0,.311,-.2],[.22,.08,.28],8);
}
function villageGravesKit(list,O){
  const ground=villageGroundAt(O[0],O[1],O[2]);
  return villageKit('yard/graves',lod=>{
    for(const g of list){
      const lx=g.x-O[0],lz=g.z-O[1],y=ground(lx,lz);
      // The east end climbs the bank. Bed each kerb on its own slope without
      // forcing the upright headstones to tilt with it. Keep the plots clear
      // of the stones in the row behind and the foot of the churchyard wall.
      const c=cos(g.turn),s=sin(g.turn),bed=(x,z)=>ground(lx+x*c-z*s,lz+x*s+z*c);
      const pitch=Math.atan2(bed(0,-1.46)-y,1.46),roll=Math.atan2(bed(.42,-.73)-bed(-.42,-.73),.84);
      const flat=villageTilt(lx,y,lz,g.turn,pitch,roll),lean=villageTilt(lx,y,lz,g.turn,g.fwd,g.side);
      const len=g.kind==='child'?.95:g.kind==='cross'?.856:1.298;
      if(g.kind==='stone'||g.kind==='child'){
        villageIn(lean,()=>villageHeadstone(g,lod));
        if(!lod)villageIn(flat,()=>villageGravePlot(g,len));
      }else if(g.kind==='fallen'){
        villageIn(flat,()=>{
          villageIn(villageTilt(0,(lod?0:.092)+g.t/2,-.258,0,-PI/2+.02),()=>villageHeadstone({...g,plinth:false,laid:true},lod));
          if(!lod)villageTuft([g.w*.16,.092+g.t,-.258-g.h*.62],[g.w*.3,.045,g.h*.26]);
          block([0,.02,0],[g.w+.12,0,0],[0,.12,0],[0,0,g.t+.14],mul(g.col,.85),ROCK);
          if(!lod)villageGravePlot({...g,kerb:true,flowers:false},len);
        });
      }else if(g.kind==='broken'){
        const cut=g.h*.45,lower=[[-g.w/2,-.15],[g.w/2,-.15],[g.w/2,cut-.03],[g.w*.2,cut+.05],[-g.w*.1,cut-.02],[-g.w/2,cut+.04]];
        villageIn(lean,()=>villageHeadstone(Object.assign({},g,{letters:0}),lod,lower));
        const fragment={...g,plinth:false,laid:true,h:g.h-cut};
        villageIn(flat,()=>{
          villageIn(villageTilt(.06,g.t/2+(lod?0:.059),-.351,-.196,-PI/2+.027),()=>
            villageHeadstone(fragment,lod,villageHeadstoneShape(fragment).map(([a,b])=>[a,max(0,b)])));
          if(!lod)villageGravePlot(g,len);
        });
      }else if(g.kind==='cross')villageIn(flat,()=>{villageTallCross(g.col,lod);if(!lod)villageGravePlot({...g,kerb:true,flowers:true},len)});
      else if(g.kind==='tomb')villageIn(villageTilt(lx+.6,y,lz,g.turn),()=>villageTableTomb(g.col));
      else if(g.kind==='rails')villageIn(villageTilt(lx+.6,y,lz,g.turn),()=>villageRailedPlot(g.col,lod));
      else if(g.kind==='fresh')villageIn(flat,()=>villageFreshGrave());
    }
    // A bench against the nave between its buttresses, and the sexton's barrow by the wall.
    const bx=87.8-O[0],bz=-106.45-O[1];
    villageIn(villageTilt(bx,ground(bx,bz),bz,0),()=>villageBench(1.6,mul(villageWood.oak(),.8)));
    const rx=99.6-O[0],rz=-107.2-O[1],turn=2.6,c=cos(turn),s=sin(turn);
    const wheel=ground(rx-.38*s,rz+.38*c),foot=x=>ground(rx+.5*s+x*c,rz-.5*c+x*s);
    const pitch=Math.atan2((foot(-.24)+foot(.24))*.5-wheel,.88),roll=Math.atan2(foot(.24)-foot(-.24),.48);
    villageIn(villageTilt(rx,wheel+.38*sin(pitch),rz,turn,pitch,roll),()=>villageBarrow());
    if(!lod){
      const sx=100.2-O[0],sz=-108.6-O[1],sy=ground(sx,sz);
      tube([sx,sy,sz],[sx+.12,sy+1.1,sz+.04],.016,.016,villageWood.pine(),WOOD,5);
      villageQuad([sx-.1,sy-.041,sz-.02],[sx+.1,sy-.041,sz+.02],[sx+.08,sy+.3,sz+.03],[sx-.12,sy+.3,sz-.01],tint(0x4a4844),IRON);
    }
  },45);
}
function villageGravesBuild(){
  const list=villageGraveLayout(),O=[...villageYard.origin,farGround(...villageYard.origin)];
  farPlace(villageGravesKit(list,O),O[0],O[1],{y:O[2]});
  for(const g of list){
    const y=farGround(g.x,g.z),f=villageTilt(g.x,y,g.z,g.turn);
    const wall=(ax,az,bx,bz,t,h)=>{const a=f.p(ax,0,az),b=f.p(bx,0,bz);farWall(a[0],a[2],b[0],b[2],t,y-1,y+h)};
    if(g.kind==='stone'||g.kind==='child'||g.kind==='broken')wall(-g.w/2+.03,0,g.w/2-.03,0,g.t+.1,g.kind==='broken'?g.h*.45:g.h);
    else if(g.kind==='cross')farPillar(g.x,g.z,.6,y-1,y+2.3);
    else if(g.kind==='tomb'){const a=f.p(.6,0,0);farBox(a[0]-.61,a[0]+.61,g.z-villageTombLength,g.z+.02,y-1,y+1)}
    else if(g.kind==='rails'){const c=f.p(.6,0,0);for(const [ax,az,bx,bz] of [[-1,0,1,0],[1,0,1,-1.55],[1,-1.55,-1,-1.55],[-1,-1.55,-1,0]])farWall(c[0]+ax,c[2]+az,c[0]+bx,c[2]+bz,.08,y-1,y+1.05)}
    else if(g.kind==='fresh'){farBox(g.x-.5,g.x+.5,g.z-1.617,g.z-.05,y-1,y+.62);farPillar(g.x,g.z-.04,.08,y-1,y+1)}
  }
  {const y=farGround(87.8,-106.45);farWall(87.05,-106.45,88.55,-106.45,.32,y-1,y+.5)}
  {const y=farGround(99.6,-107.2);farPillar(99.6,-107.5,.5,y-1,y+.8)}
  const [tx,tz]=villageYard.yew;
  farPlace(villageTreeKit('yard/yew','crook',tint(0x34302b)),tx,tz,{turn:.7,scale:.9});
  farPillar(tx,tz,.38,farGround(tx,tz)-1,farGround(tx,tz)+4);
}
function villageYardShape(field){
  const p=villageYard.path;
  for(let k=1;k<p.length;k++){
    const [ax,az]=p[k-1],[bx,bz]=p[k],L=hypot(bx-ax,bz-az);
    for(let t=0;t<=L;t+=.6)field.paint(mix(ax,bx,t/L),mix(az,bz,t/L),1.0,'stone',.85);
  }
  field.paint(88.5,-109.8,9,'snow',.35);
}

// ---- The yards. Behind and beside each house, the things of a life stopped mid-winter:
// wood stacked for a fire nobody lights, washing frozen on the line, the garden gone to
// stalks, a cart left in the yard. Each house's yard is one kit in the house's own metres.
function villageWoodpile(len,h,lod){
  const bark=tint(0x3e342b),end=tint(0x9a8264),dark=villageWood.dark();
  if(lod){block([0,h/2,0],[len,0,0],[0,h,0],[0,0,.56],mul(bark,1.1),BARK);return}
  for(let y=.08,row=0;y<h;y+=.15,row++){
    for(let x=-len/2+.08+(row%2)*.07;x<len/2-.06;x+=rnd(.15,.19)){
      const r=rnd(.089,.092),yy=.115+row*.137+rnd(-.001,.001);
      const a=[x,yy,-.28],b=[x+rnd(-.005,.005),yy,.28+rnd(-.03,.03)],n=norm(sub(b,a));
      tube(a,b,r,r,mul(bark,rnd(.8,1.2)),BARK,6);
      villageDisc(b,r,6,mul(end,rnd(.75,1.15)),WOOD,n);
    }
  }
  // Uprights at the ends, a lid of boards, snow on it.
  for(const s of [-1,1]){post(s*(len/2+.03),h/2+.08,-.2,.07,h+.24,.07,dark,WOOD);post(s*(len/2+.03),h/2+.08,.2,.07,h+.24,.07,dark,WOOD)}
  for(let x=-len/2-.1;x<len/2+.1;x+=.24)block([x+.12,h+.24,0],[.22,0,0],[0,.025,.05],[0,0,.78],mul(dark,rnd(.8,1.1)),WOOD);
  aside(7407,()=>{
    for(const s of [-1,1]){
      box(0,h+.191,s*.208,len+.125,.091,.082,dark);
      box(0,-.019,s*.161,len+.024,.135,.099,dark);
      beam([s*(len/2+.028),.114,-.182],[s*(len/2+.028),h+.151,.182],.041,.046,dark);
    }
  });
  villageSnowOn([-len/2-.08,h+.247,.37],[len/2+.08,h+.247,.37],[len/2+.08,h+.247,-.37],[-len/2-.08,h+.247,-.37],.09,{step:.3,bare:.3});
  skip(11);
}
function villageChoppingBlock(lod){
  const bark=tint(0x3e342b),top=tint(0x8a7458);
  lathe([0,0,0],[[.26,0],[.24,.42],[.22,.46],[0,.47]],9,bark,BARK);
  villageDisc([0,.471,0],.21,9,top,WOOD);
  if(lod)return;
  // The axe left in it.
  tube([.02,.47,.02],[.36,.86,.18],.018,.016,villageWood.pine(),WOOD,5);
  block([.02,.5,.02],[.04,0,0],[0,.13,.04],[0,0,.16],tint(0x34302c),IRON);
  for(let i=0;i<7;i++){const a=rnd(0,TAU),d=rnd(.35,.8);block([cos(a)*d,.02,sin(a)*d],[rnd(.18,.32),0,0],[0,.035,0],[0,0,.05],mul(tint(0x8a7458),rnd(.7,1.1)),WOOD)}
}
// A privy: a plank hut with a pent roof, its door on a latch, a moon cut in it.
function villagePrivy(lod){
  const c=villageColours.board(),dark=villageWood.dark(),W=.95,D=1.1,H=2.05,L=1.8;
  const Wf={o:[0,0,D/2],u:X,n:Z},Wb={o:[0,0,-D/2],u:X,n:[0,0,-1]},Wl={o:[-W/2,0,0],u:Z,n:[-1,0,0]},Wr={o:[W/2,0,0],u:Z,n:X};
  villagePlate(Wb,[[-W/2,-.152],[W/2,-.152],[W/2,L+.059],[-W/2,L+.059]],.02,-.02,c,WOOD);
  for(const w of [Wl,Wr])villagePlate(w,[[-D/2,-.152],[D/2,-.152],[D/2,H],[-D/2,L+.059]],.02,-.02,c,WOOD);
  villagePlate(Wf,[[-W/2,H],[W/2,H],[W/2,H-.4],[-W/2,H-.4]],.02,-.02,c,WOOD);
  // The door, shut, with its moon.
  const moon=[];for(let i=0;i<=8;i++){const a=-PI/2+i/8*PI;moon.push([.08*cos(a)*.9,1.55+.08*sin(a)])}
  villagePlate(Wf,[[-W/2+.04,0],[W/2-.04,0],[W/2-.04,H-.4],[-W/2+.04,H-.4]],.04,.015,mul(c,.85),WOOD);
  aside(seed,()=>{
    for(const s of [-1,1])villageBlock(Wf,s*(W/2-.023),.932,.018,.059,2.122,.076,dark);
    villageBlock(Wf,0,-.066,.019,W,.132,.103,dark);
    if(lod)return;
    villageBlock(Wf,-.319,.89,.048,.152,.037,.02,tint(0x242323),IRON);
    villageBlock(Wf,-.277,.867,.072,.035,.115,.041,tint(0x242323),IRON);
    for(const y of [.3,1.3])villageBlock(Wf,.4,y,.079,.123,.052,.029,tint(0x242323),IRON);
    villageMember(Wf,-.36,.346,.36,1.251,.073,.031,.039,dark);
  });
  if(!lod){villagePlate(Wf,moon,.045,.04,tint(0x0c0b0a),IRON);for(const y of [.3,1.3])block(villageAt(Wf,0,y,.054),[W-.12,0,0],[0,.1,0],[0,0,.032],dark,WOOD)}
  villageSlab([-W/2-.12,H+.06,D/2+.22],[W/2+.12,H+.06,D/2+.22],[W/2+.12,L+.06,-D/2-.18],[-W/2-.12,L+.06,-D/2-.18],.04,villageColours.shingle(),SHINGLE);
  if(!lod)villageSnowOn([-W/2-.1,L+.06,-D/2-.16],[W/2+.1,L+.06,-D/2-.16],[W/2+.1,H+.06,D/2+.18],[-W/2-.1,H+.06,D/2+.18],.1,{step:.3});
  skip(10);
}
// Posts, a line and frozen washing pegged to it: two shirts, a sheet, a child's smock.
function villageWashing(L,lod,ground){
  const pine=villageWood.pine(),line=tint(0x8a8678),y=1.82;
  for(const x of [0,L]){
    const y0=ground(x,0)-.069;
    post(x,(1.9+y0)/2,0,.08,1.9-y0,.08,pine,WOOD);
    block([x,1.834,0],[.05,0,0],[0,.05,0],[0,0,.5],pine,WOOD);
  }
  for(const z of [-.2,.2])tube([0,y,z],[L,y,z],.005,.005,line,CLOTH,3);
  const prop=1.881;
  tube([prop,ground(prop,.45)-.074,.45],[prop,y+.05,.2],.02,.02,pine,WOOD,4);
  if(lod)return;
  const W={o:[0,0,.2],u:X,n:Z},clothes=[[.524,'shirt',tint(0xb8b2a2)],[1.441,'sheet',tint(0xc9c4b8)],[2.443,'shirt',tint(0x6a7480)],[3.319,'smock',tint(0x8a5a50)]];
  for(const [a,kind,col] of clothes){
    if(a>L-.3)continue;
    const yy=y,k=rnd(-.005,.005);
    if(kind==='sheet'){
      const w=.338;
      const fold=(t,v,d)=>villageAt(W,a+w*(2*t-1),yy-v*((d>0?1.15:.28)+.018*sin(10*t)),k+v*(d+.026*cos(t*19)));
      for(const d of [.07,-.039])for(let i=0;i<14;i++){
        const f=i/14,t=(i+1)/14;
        for(const [u,v] of [[0,.91],[.91,.936],[.936,1]])
          villageQuad(fold(f,u,d),fold(f,v,d),fold(t,v,d),fold(t,u,d),mul(col,u===.91?.45:1),CLOTH,w/7,(v-u)*(d>0?1.15:.28));
      }
    }else{
      const s=kind==='smock'?.65:1;
      const waist=kind==='shirt'?.185:.266;
      villagePlate(W,[[a-waist*s,yy-.711*s],[a,yy-.74*s],[a+waist*s,yy-.711*s],[a+.212*s,yy],[a-.212*s,yy]],k+.006,k-.006,col,CLOTH);
      for(const e of [-1,1]){
        villagePlate(W,[[a+e*.202*s,yy],[a+e*.427*s,yy-.323*s],[a+e*.341*s,yy-.391*s],[a+e*.174*s,yy-.187*s]],k+.009,k-.009,mul(col,.95),CLOTH);
        const face={...W,n:mul(Z,e)};
        villagePlate(face,[[a-.088*s,yy],[a+.088*s,yy],[a,yy-.113*s]],k*e+.012,k*e+.005,mul(col,.72),CLOTH);
        for(let i=0;i<4;i++)villageDisc(villageAt(W,a,yy-(.147+.082*i)*s,k+e*.007),.009,5,mul(col,.41),CLOTH,face.n);
      }
    }
    for(const e of [-.18,.18])block(villageAt(W,a+e*(kind==='smock'?.68:1),yy+.01,k),[.018,0,0],[0,.07,0],[0,0,.028],tint(0x6a5a46),WOOD);
    lump(villageAt(W,a,yy+.011,k),[.12,.015,.03],villageSnow(),PLASTER,5,2,.2);
  }
}
// A garden bed gone to stalks under the frost, with its edge boards.
function villageGardenBed(w,d,lod){
  const board=villageWood.dark(),soil=tint(0x3a2e24),stalk=tint(0x5a4c36);
  for(const s of [-1,1]){block([0,.06,s*d/2],[w,0,0],[0,.14,0],[0,0,.04],board,WOOD);block([s*w/2,.06,0],[.04,0,0],[0,.14,0],[0,0,d],board,WOOD)}
  villageQuad([-w/2+.02,.1,d/2-.02],[w/2-.02,.1,d/2-.02],[w/2-.02,.1,-d/2+.02],[-w/2+.02,.1,-d/2+.02],soil,SOIL);
  if(lod)return;
  for(let z=-d/2+.22;z<d/2-.1;z+=.34)for(let x=-w/2+.15;x<w/2-.1;x+=rnd(.14,.24)){
    if(rnd()<.25)continue;
    const top=[x+rnd(-.06,.06),.1+rnd(.25,.7),z+rnd(-.05,.05)];
    tube([x,.1,z],top,.008,.004,mul(stalk,rnd(.7,1.2)),GRASS,3);
    if(rnd()<.4)lump(top,[.025,.03,.025],mul(stalk,.8),GRASS,5,2,.3);
    else if(rnd()<.3)lump([x,.14,z],[.08,.05,.08],tint(0x4a5038),GRASS,6,2,.4);
  }
}
function villageBeanPoles(lod){
  const pole=tint(0x6a5a44),vine=tint(0x4a4232),top=[0,1.95,0];
  for(let i=0;i<6;i++){const a=i/6*TAU+rnd(-.1,.1),b=[cos(a)*.42,0,sin(a)*.42];tube(b,add(top,[cos(a)*.04,rnd(-.05,.05),sin(a)*.04]),.014,.01,pole,WOOD,4);
    if(!lod){const pts=[];for(let t=0;t<=1;t+=.08){const q=lerp(b,top,t*.85);pts.push(add(q,[cos(t*20+a)*.03,0,sin(t*20+a)*.03]))}wire(pts,.004,vine,GRASS,3)}}
  for(const a of [0,TAU/3])tube(add(top,[0,.02,0]),add(top,[cos(a)*.12,.16,sin(a)*.12]),.012,.01,pole,WOOD,4);
  lathe([0,1.879,0],[[.065,0],[.066,.032],[.052,.088],[.027,.108],[0,.115]],8,tint(0x90805c),CLOTH);
}
function villageScarecrow(lod){
  const pole=tint(0x5a4a38),coat=tint(0x3a3a34),hat=tint(0x2a2622),sack=tint(0x8a7a5a);
  post(0,.9,0,.06,2,.06,pole,WOOD);
  block([0,1.45,0],[1.2,0,0],[0,.05,0],[0,0,.05],pole,WOOD);
  const W={o:[0,0,0],u:X,n:Z};
  const hem=[[.71,.275,.154],[.948,.219,.12],[1.268,.249,.113],[1.46,.302,.123],[1.523,.129,.084]];
  const ring=(j,a)=>{
    const [h,w,d]=hem[j],crease=.012*sin(7*a)*(1-j*.22);
    return [(w+crease)*sin(a),h+(j===0?.055*cos(6*a):0),(d+crease)*cos(a)];
  };
  const sides=lod?8:16;
  for(let j=1;j<hem.length;j++)for(let i=0;i<sides;i++){
    const a=TAU*i/sides,b=TAU*(i+1)/sides;
    villageQuad(ring(j-1,a),ring(j-1,b),ring(j,b),ring(j,a),coat,CLOTH,1.34/sides,hem[j][0]-hem[j-1][0],i*1.34/sides,hem[j-1][0]);
  }
  aside(seed,()=>{
    for(const s of [-1,1]){
      tube([s*.221,1.397,0],[s*.597,1.438,0],.116,.068,mul(coat,.87),CLOTH,7,true);
      tube([s*.564,1.434,0],[s*.608,1.438,0],.081,.074,mul(coat,.61),CLOTH,7,true);
    }
  });
  lump([0,1.74,0],[.15,.17,.14],sack,CLOTH,8,4,.1);
  lathe([0,1.86,0],[[.074,0],[.25,0],[.25,.02],[.13,.03],[.12,.18],[0,.19]],9,hat,CLOTH);
  for(const s of [-1,1])for(let i=0;i<4;i++)tube([s*.6,1.42,0],[s*rnd(.66,.74),rnd(1.3,1.45),rnd(-.06,.06)],.006,.003,tint(0x9a8a5a),GRASS,3);
  // Tie the head into the coat. A scrap of the market awning has
  // been knotted round the collar and a line of stitches closes the sack.
  aside(566,()=>{
    const red=tint(0x79213d),flax=tint(0x927354);
    lathe([0,1.479,0],[[.147,0],[.166,.037],[.117,.082],[.107,.131],[.117,.156]],8,red,CLOTH);
    lathe([0,1.86,0],[[.144,.028],[.14,.075],[.122,.077]],9,red,CLOTH);skip(2);
    if(lod)return;
    for(const s of [-1,1]){
      villagePlate(W,[[s*.038,1.517],[s*.182,1.49],[s*.157,1.316],[s*.044,1.127]],.13,.076,mul(coat,1.242),CLOTH);
      wire([[.114,1.532,s*.028],[.228,1.353,.183+.052*s],[.273,.976+.141*s,.19+.12*s]],.044,red,CLOTH,4);
      for(let j=0;j<4;j++){
        const a=s*j*TAU/sides,b=s*(j+1)*TAU/sides;
        const p=ring(0,a),q=ring(0,b);
        const tail=add(lerp(p,q,.5),[s*.022,rnd(-.218,-.063),.023]);
        villageQuad(p,q,add(tail,[s*.024,.011,0]),tail,coat,CLOTH,.098,.171);
      }
    }
    const seam=j=>[j*.031,1.684+.006*j*j,.136-.003*j*j];
    for(let j=-3;j<=3;j++){
      if(j<3)tube(seam(j),seam(j+1),.006,.006,hat,CLOTH,4);
      const a=seam(j);
      tube(add(a,[-.009,-.017,.002]),add(a,[.009,.016,.001]),.004,.004,flax,CLOTH,4);
    }
    for(const y of [.81,.946,1.082])tube([0,y,.088],[0,y,.139+.044*(1.08-y)],.016,.014,agedGold,BRASS,6,true);
  });
}
function villagePicket(pts,ground,lod,col=mul(villageWood.scrubbed(),.7)){
  for(let k=1;k<pts.length;k++){
    const [ax,az]=pts[k-1],[bx,bz]=pts[k],L=hypot(bx-ax,bz-az),d=[(bx-ax)/L,0,(bz-az)/L];
    const bays=Math.ceil(L/1.8),end=i=>{
      const x=mix(ax,bx,i/bays),z=mix(az,bz,i/bays);
      return [x,ground(x,z),z];
    };
    for(let i=0;i<=bays;i++){
      const p=end(i);
      if(i||k===1)post(p[0],p[1]+.45,p[2],.073,1,.073,col);
      // Both rails run to the centres of the posts.
      if(i)for(const y of [.28,.72])beam(at(end(i-1),Y,y),at(p,Y,y),.06,.025,col,WOOD,Y,0,JOINT.ends);
    }
    if(lod)continue;
    aside(seed,()=>{
      for(let a=0;a<L-.8;a+=2.6)if(farHash(floor(a*3)+k,floor(L*10))<.62){
        const e=farHash(floor(L*7)+k,floor(a*5))<.5?-1:1;
        villageDrift({o:[ax,0,az],u:d,n:[-d[2]*e,0,d[0]*e]},a,min(L,a+2.5),-.09,ground,.5);
      }
    });
    for(let t=.09;t<L-.05;t+=.13){
      if(rnd()<.05)continue;
      if(abs(t-Math.round(t*bays/L)*L/bays)<.087)continue;
      const n=cross(d,Y),x=ax+d[0]*t+n[0]*.021,z=az+d[2]*t+n[2]*.021;
      const g=ground(x,z),h=rnd(.88,.95),lean=rnd()<.08?rnd(-.034,.034):0;
      // Each paling is one board. The grain runs up into its point.
      // Only the bevels show end grain. Leave out the overlapping caps
      // and the foot buried in the earth.
      const c=mul(col,rnd(.85,1.1)),u=rnd(0,8),v=rnd(0,8);
      const p=(i,j,k)=>at(at([x,g-.044+j,z],d,j?lean+i:i),n,k*.0095);
      for(const s of [-1,1]){
        const out=mul(n,s),a=.035*s,tip=p(0,h+.077,s);
        face(p(-a,0,s),p(-a,h,s),p(a,h,s),p(a,0,s),out,c,WOOD,h,.07,u,v);
        V(p(a,h,s),out,u+h,v+.07,c,WOOD);
        V(tip,out,u+h+.077,v+.035,c,WOOD);
        V(p(-a,h,s),out,u+h,v,c,WOOD);
        const edge=mul(d,s);
        face(p(a,0,-1),p(a,h,-1),p(a,h,1),p(a,0,1),norm(at(mul(edge,h),Y,-s*lean)),c,WOOD,h,.019,u,v);
        face(p(a,h,-1),p(0,h+.077,-1),p(0,h+.077,1),p(a,h,1),
          norm(at(mul(edge,.077),Y,.035)),col,END_GRAIN,.085,.019,(u-4)*.035,(v-4)*.035);
      }
    }
  }
}
// A hand cart, its shafts down, sacks in it.
function villageHandcart(lod){
  const wood=villageWood.pine(),iron=tint(0x2a2826),sack=tint(0x9a8a6a);
  block([0,.55,0],[.9,0,0],[0,.05,0],[0,0,1.2],wood,WOOD);
  for(const s of [-1,1]){block([s*.45,.68,0],[.04,0,0],[0,.22,0],[0,0,1.2],wood,WOOD);tube([s*.32,.56,.6],[s*.28,.015,1.55],.025,.02,wood,WOOD,5,true)}
  for(const s of [-1,1])block([0,.68,s*.6],[.9,0,0],[0,.22,0],[0,0,.04],wood,WOOD);
  for(const s of [-1,1]){
    const c=[s*.52,.38,-.1];
    if(!lod)for(let i=0;i<10;i++){const a=i/10*TAU;tube(c,add(c,[0,cos(a)*.352,sin(a)*.352]),.012,.012,wood,WOOD,4)}
    for(let i=0;i<14;i++){const a0=i/14*TAU,a1=(i+1)/14*TAU;tube(add(c,[0,cos(a0)*.37,sin(a0)*.37]),add(c,[0,cos(a1)*.37,sin(a1)*.37]),.028,.028,iron,IRON,4)}
  }
  tube([-.55,.38,-.1],[.55,.38,-.1],.025,.025,iron,IRON,5);
  post(0,.262,-.5,.05,.539,.05,wood,WOOD);
  aside(872,()=>{
    for(const s of [-1,1]){
      box(s*.321,.459,-.1,.079,.173,.131,wood);
      tube([s*.464,.38,-.1],[s*.578,.38,-.1],.049,.037,iron,IRON,7,true);
      if(!lod){
        box(s*.45,.793,0,.052,.026,1.239,mul(wood,.7),WOOD);
        for(const e of [-1,1]){
          box(s*.455,.671,e*.531,.042,.266,.042,iron,IRON);
          box(s*.372,.673,e*.606,.037,.245,.038,iron,IRON);
        }
        tube([s*.287,.095,1.411],[s*.28,.022,1.54],.029,.027,mul(wood,.52),WOOD,6,true);
      }
    }
  });
  if(lod)return;
  for(const [x,z,w,d] of [[-.207,-.24,.212,.312],[.207,-.24,.212,.301],[0,.3,.412,.263]])
    lump([x,.739,z],[w,.185,d],mul(sack,rnd(.85,1.1)),CLOTH,8,4,.083);
  villageTuft([0,.874,0],[.361,.074,.461],10);
}
// The baker's oven in the yard: a dome of clay on a stone base, its mouth stopped with a
// board, a flue at the back.
// Snow on the crown of a dome of radii r about p, its edge slumped lower on some sides.
function villageDomeSnow(p,r){
  const P=[],D=[],n=18;
  for(let i=0;i<n;i++){
    const a=i/n*TAU,edge=.42+.55*farNoise(cos(a)*1.3+4,sin(a)*1.3+p[1]);
    P.push([]);D.push([]);
    for(const [q,t] of [[.02,-.06],[0,.035],[.07,.085],[.3,.1],[.65,.095],[1,.085]]){
      const b=mix(edge,1.46,q);
      P[i].push([p[0]+(r[0]+t)*cos(b)*cos(a),p[1]+(r[1]+t)*sin(b),p[2]+(r[2]+t)*cos(b)*sin(a)]);D[i].push(t);
    }
  }
  villageSheet(P,D,{round:true});
  const c=P.map(q=>q[5]);
  for(let i=0;i<n;i++)for(const q of [[p[0],c[0][1]+.004,p[2]],c[(i+1)%n],c[i]])V(q,Y,1,0,villageUnder,SNOW);
}
function villageOven(lod){
  const stone=villageColours.stone(),clay=tint(0x6a5446),dark=tint(0x1c1816);
  block([0,.316,0],[1.9,0,0],[0,.768,0],[0,0,1.9],lod?stone:mul(stone,.5),ROCK);
  if(!lod)aside(farSeed('village/oven/base'),()=>{
    for(const [u,n] of [[X,Z],[X,[0,0,-1]],[Z,X],[Z,[-1,0,0]]])villageCourses({o:[0,0,0],u,n,face0:.95},-.95,.95,-.04,.655,[],stone,{brick:[.2,.28,.26]});
    villageFlags(-.985,.985,-.985,.985,.712,mul(stone,1.08));
  });
  lump([0,.7,0],[.85,.62,.85],clay,PLASTER,12,6,.05);
  const W={o:[0,0,.8],u:X,n:Z},mouth=[[-.3,.72],[.3,.72],[.3,.98]];
  for(let i=1;i<8;i++){const a=i/8*PI;mouth.push([.3*cos(a),.98+.22*sin(a)])}mouth.push([-.3,.98]);
  villagePlate(W,mouth,.166,-.354,dark,IRON);
  villagePlate(W,mouth.map(([a,b])=>[a*.92,b-.018]),.2,.162,villageWood.dark(),WOOD);
  tube([0,1.076,-.5],[0,1.75,-.62],.11,.09,mul(stone,.9),ROCK,7,true);
  if(lod)return;
  villageDomeSnow([0,.7,0],[.87,.63,.87]);
  skip(22);
  block([.74,.719,.75],[.4,0,0],[0,.04,0],[0,0,.3],villageWood.dark(),WOOD);
  aside(seed,()=>{
    const brick=tint(0x734c43),iron=tint(0x28211d);
    // Arched brick jambs run back into the dome behind the iron door.
    villageBlock(W,0,.682,.029,.964,.071,.468,stone,ROCK);
    for(const s of [-1,1])villageBlock(W,s*.364,.836,-.014,.131,.289,.446,brick,ROCK);
    const arc=(a,d)=>[(.301+d)*cos(a),.98+(.219+d)*sin(a)];
    for(let i=0;i<9;i++){
      const a=i*PI/9+.011,b=(i+1)*PI/9-.011;
      villagePlate(W,[arc(a,0),arc(a,.128),arc(b,.128),arc(b,0)],.217,-.498,mul(brick,rnd(.82,1.17)),ROCK);
    }
    for(const y of [.794,.989]){
      villageBlock(W,-.176,y,.214,.317,.043,.025,iron,IRON);
      villageBlock(W,-.3,y,.222,.042,.081,.029,iron,IRON);
    }
    tube(villageAt(W,.166,.886,.188),villageAt(W,.166,.886,.266),.018,.028,iron,IRON,7,true);
    villageTurned([0,1.694,-.61],[[.093,0],[.115,.018],[.119,.083],[.075,.083]],8,brick,ROCK);
  });
}
function villageCrate(s,col=villageWood.pine()){
  block([0,s/2,0],[s,0,0],[0,s,0],[0,0,s*.9],mul(col,.8),WOOD);
  for(const y of [.15,.5,.85])for(const e of [-1,1])block([0,s*y,e*s*.46],[s+.01,0,0],[0,s*.16,0],[0,0,.015],col,WOOD);
}
// One axle line, including on the loose wheels leaning against yard walls.
// Use the same angular divisions on both edges of the tyre and the rim.
function villageWheel(r,lod,wood=villageWood.oak()){
  const iron=tint(0x2a2826),c=[0,r,0],k=lod?10:16;
  tube(at(c,Z,-.108),at(c,Z,.108),.079,.079,wood,WOOD,8,true);
  for(const s of [-1,1])tube(at(c,Z,s*.077),at(c,Z,s*.096),.083,.083,iron,IRON,8,true);
  const pt=(a,h,d)=>[cos(a)*h,r+sin(a)*h,d];
  for(let i=0;i<12;i+=lod?2:1)tube(c,pt(i/12*TAU,r-.043,0),.025,.016,wood,WOOD,4);
  for(let i=0;i<k;i++){
    // Start at the contact patch even on the ten-sided distant wheel.
    const a=TAU*i/k-PI/2,b=TAU*(i+1)/k-PI/2;
    const normal=[cos((a+b)/2),sin((a+b)/2),0];
    for(const s of [-1,1]){
      const d=.039*s;
      face(pt(a,r,d),pt(b,r,d),pt(b,r-.063,d),pt(a,r-.063,d),mul(Z,s),wood,WOOD,2*PI*r/k,.063);
    }
    face(pt(a,r,-.039),pt(b,r,-.039),pt(b,r,.039),pt(a,r,.039),normal,iron,IRON);
    face(pt(a,r-.063,-.039),pt(b,r-.063,-.039),pt(b,r-.063,.039),pt(a,r-.063,.039),mul(normal,-1),wood,WOOD);
  }
}
function villageHarrow(){
  const wood=villageWood.oak(),iron=tint(0x2a2826);
  for(const z of [-.6,-.2,.2,.6])block([0,.12,z],[1.5,0,0],[0,.08,0],[0,0,.08],wood,WOOD);
  for(const x of [-.6,0,.6])block([x,.2,0],[.08,0,0],[0,.08,0],[0,0,1.4],wood,WOOD);
  for(const z of [-.6,-.2,.2,.6])for(const x of [-.5,-.17,.17,.5])tube([x,.12,z],[x+.02,-.04,z+.03],.012,.004,iron,IRON,3);
  villageTuft([0,.25,0],[.6,.03,.6],10);
}
function villageGrindstone(){
  const wood=villageWood.oak(),stone=tint(0x8a8274);
  for(const s of [-1,1]){post(.3*s,.35,-.35,.08,.7,.08,wood,WOOD);post(.3*s,.35,.35,.08,.7,.08,wood,WOOD);block([.3*s,.7,0],[.08,0,0],[0,.08,0],[0,0,.8],wood,WOOD)}
  villageLatheX([-.09,.72,0],[[0,0],[.38,0],[.4,.04],[.4,.14],[.38,.18],[0,.18]],14,stone,ROCK);
  tube([-.4,.72,0],[.45,.72,0],.02,.02,tint(0x2a2826),IRON,4);
  tube([.45,.72,0],[.45,.55,.12],.015,.015,tint(0x2a2826),IRON,4);
  block([0,.228,0],[.5,0,0],[0,.059,0],[0,0,.366],wood,WOOD);
  aside(seed,()=>{
    for(const s of [-1,1]){
      box(s*.26,.214,0,.072,.076,.777,mul(wood,.85),WOOD);
      box(s*.225,.313,0,.051,.114,.364,wood,WOOD);
      box(0,.313,s*.166,.401,.114,.034,wood,WOOD);
      box(0,.42,s*.35,.617,.065,.039,wood,WOOD);
    }
    tube([.45,.55,.12],[.574,.55,.12],.024,.024,wood,WOOD,7,true);
    box(0,.274,0,.398,.033,.293,tint(0x848c92),ICE);
  });
}
function villageMillstone(lod){
  const stone=tint(0x8a857a),dark=mul(stone,.44),r=.62;
  villageTurned([0,0,0],[[.09,0],[r,0],[r,.213],[r-.023,.24],[.09,.24],[.09,0]],16,stone,ROCK);
  villageDisc([0,.241,0],.09,16,tint(0x141210),IRON);
  if(lod)return;
  // Eight sets of furrows sweep out from the eye. The middle and
  // outer cuts of each set stop partway in from the dressed edge.
  for(let i=0;i<8;i++){
    const a=i*PI/4,d=dir(a),u=cross(d,Y);
    const p=(t,k,y)=>at(at([0,y,0],d,t),u,k);
    for(const [t,k,w] of [[.101,-.049,.013],[.218,.048,.008],[.356,.148,.007]]){
      const l=sqrt(.578*.578-k*k);
      face(p(t,k-w,.242),p(t,k+w,.242),p(l,k+w,.242),p(l,k-w,.242),Y,dark,ROCK,w*2,l-t);
    }
  }
}
function villageSacks(n,lod){
  const sack=tint(0x9a8a6a),cord=tint(0x594430);
  for(let i=0;i<n;i++){
    const y=floor(i/3)*.286+.146,z=rnd(-.05,.05),x=(i%3-1)*.42+rnd(-.03,.03);
    const col=mul(sack,rnd(.85,1.12));
    lump([x,y,z],[.21,.176,.307],col,CLOTH,lod?6:8,lod?3:4,.12);
    if(lod)continue;
    // Pull the neck out of the shoulder, cinch it with a cord and
    // turn back the gathered edge. The upper row settles into the lower.
    const lean=rnd(-1,1),lip=.038+.015*abs(lean);
    if(lean<0)skip(2);
    villageIn(villageTilt(x,y+(i<3?.047:.087),z-.184,0,(i<3?-1.21:-.705)+z,lean*.46),()=>{
      lathe([0,0,0],[[.092,0],[.063,.072],[.019,.113],[lip,.167],[0,.134]],6,mul(col,1.15),CLOTH);
      lathe([0,0,0],[[.031,.092],[.04,.097],[.035,.123],[.024,.129]],5,cord,CLOTH);
    });
  }
}
// Thin ice over three different dyes. The liquid meets the inside
// of each stave below the lip. Ice has crept a little way up the wood.
function villageTub(r,col,lod){
  const oak=villageWood.dark(),rim=r-.029,level=.437;
  lathe([0,0,0],[[r*.885,-.074],[r,.5],[rim,.5],[rim-.006,level-.021]],11,oak,WOOD);
  for(const y of [.1,.42]){
    const b=r*mix(.9,1,y/.5);
    lathe([0,y,0],[[b-.004,0],[b+.009,.003],[b+.012,.041],[b,.044]],11,tint(0x302b25),IRON);
  }
  const edge=rim-.004;
  villageDisc([0,level,0],edge,11,mul(col,1.68),ICE);
  if(lod)return;
  lathe([0,level,0],[[edge+.003,.023],[edge-.017,.009],[edge-.043,-.003]],11,lerp(col,tint(0xacbac4),.33),ICE);
  // The coarse grain of the staves and their stained joints follow
  // the taper of the tub under the iron bands.
  for(let i=0;i<11;i++){
    const n=dir(i*TAU/11),u=cross(Y,n);
    const p=(s,h)=>at(at([0,h,0],n,r*(.9+.2*h)+.001),u,s*.005);
    face(p(-1,-.031),p(1,-.031),p(1,.498),p(-1,.498),n,mul(oak,.28),WOOD,.01,.529);
  }
}
function villageDryingRack(L,lod,ground){
  const pole=villageWood.pine(),wools=[tint(0x7a2a26),tint(0x2e3a5a),tint(0x9a7a32),tint(0x4a5a3a),tint(0xb0a890)];
  for(const x of [0,L])for(const s of [-1,1])tube([x,ground(x,s*.35)-.042,s*.35],[x,1.75,0],.03,.025,pole,WOOD,5);
  tube([-.064,1.72,0],[L+.064,1.72,0],.025,.025,pole,WOOD,5,true);
  if(lod)return;
  // Each hank loops over the pole and turns under itself at the
  // bottom, twisting between the two places where it was bound.
  for(let x=.25;x<L-.15;x+=rnd(.18,.28)){
    const col=mul(pick(wools),rnd(.8,1.05)),z=rnd(-.03,.03);
    const y=1.02+rnd(-.05,.05),d=z+rnd(-.04,.04);
    skip(2);
    const skew=rnd(-.02,.02),dz=d+rnd(-.02,.02);
    // Splice each loop along the straight drop, clear of the crown.
    const loop=[[x+.036,1.582,z*.5+.0475],[x+.039,1.438,z+.044],[x+.016,y+.134,d+.012],
      [x+.055,y+skew,dz+.037],[x+.027,y-.06,dz+.015],[x-.027,y-.06,dz-.015],[x-.055,y-skew,dz-.037],[x-.016,y+.134,d-.012],
      [x-.039,1.438,z-.044],[x-.033,1.711,-.051],[x,1.771,0],[x+.033,1.711,.051],[x+.036,1.567,z*.5+.0475]];
    farSweep(loop,[.034,.035,.023,.027,.025,.025,.027,.023,.034,.032,.035,.033,.034],4,col,CLOTH);
    aside(seed,()=>tube([x,y+.12,d],[x,y+.148,d],.048,.045,lerp(col,tint(0xb0945c),.72),CLOTH,5,true));
  }
}
function villageSkeps(lod){
  const wood=villageWood.dark(),straw=tint(0x8a744a);
  block([0,.45,0],[1.5,0,0],[0,.06,0],[0,0,.45],wood,WOOD);
  for(const x of [-.6,.6])post(x,.22,0,.08,.44,.32,wood,WOOD);
  for(const x of [-.45,.05,.5]){
    // Coils of straw taper in close together at the crown.
    const sides=lod?[[.2,0],[.21,.12],[.18,.26],[.1,.36],[0,.39]]:[[.2,0]];
    if(!lod){
      for(const [r,h] of [[.207,.064],[.212,.125],[.201,.184],[.18,.252],[.143,.31],[.098,.358]]){
        sides.push([r+.009,h-.028],[r-.011,h]);
      }
      sides.push([.058,.382],[0,.39]);
    }
    lathe([x,.48,0],sides,10,mul(straw,rnd(.85,1.1)),CLOTH);
    if(!lod)villagePlate({o:[x,0,.17],u:X,n:Z},[[-.044,.48],[.044,.48],[.036,.531],[0,.549],[-.036,.531]],.049,0,tint(0x141210),IRON);
    villageMound(x,0,.122,.122,.043,0,(u,v)=>{
      const r=hypot(u-x,v);
      return .874-.34*r-.68*max(0,r-.1);
    },9,0);
    skip(8);
  }
}
function villageBirdbath(){
  const stone=tint(0x8a857a);
  villageTurned([0,0,0],[[.2,-.034],[.16,.08],[.08,.12],[.07,.7],[.12,.74],[.34,.82],[.36,.86],[.309,.87],[.297,.829]],10,stone,ROCK);
  villageDisc([0,.842,0],.305,10,tint(0x9aa6ac),ICE);
  villageTurned([0,.64,0],[[.061,0],[.087,.016],[.083,.037],[.068,.052]],10,mul(stone,.82),ROCK);
}
function villageRoses(w,h,lod){
  const stem=tint(0x3a2e26),hip=tint(0x7a2a22);
  for(let i=0;i<(lod?3:9);i++){
    const x=rnd(-w/2,w/2),pts=[[x,-.045,rnd(-.08,.08)]];
    for(let k=1;k<6;k++)pts.push(add(pts[k-1],[rnd(-.15,.15),h/5,rnd(-.06,.1)]));
    wire(pts,.008,stem,WOOD,3);
    if(!lod)for(let k=2;k<6;k+=2)if(rnd()<.6)lump(pts[k],[.018,.02,.018],hip,CLOTH,5,2,.2);
  }
}
function villageMountingBlock(){
  const stone=villageColours.stone();
  block([0,.2,0],[.9,0,0],[0,.4,0],[0,0,.75],stone,ROCK);
  block([0,.6,-.19],[.9,0,0],[0,.4,0],[0,0,.37],mul(stone,.95),ROCK);
  villageSnowOn([-.45,.8,-.005],[.45,.8,-.005],[.45,.8,-.375],[-.45,.8,-.375],.07,{step:.24,lip:.02});
  villageSnowOn([-.45,.4,.375],[.45,.4,.375],[.45,.4,0],[-.45,.4,0],.08,{step:.24,lip:.02,seat:true});
  skip(16);
}
function villageHitchRail(L){
  const wood=villageWood.oak();
  for(const x of [0,L])post(x,.55,0,.12,1.1,.12,wood,WOOD);
  beam([-.1,1.02,0],[L+.1,1.02,0],.1,.1,wood,WOOD);
  villageLatheX([L*.4,.95,0],[[.04,0],[.04,.02],[0,.02]],6,tint(0x2a2826),IRON);
  for(let i=0;i<10;i++){const a=i/10*TAU;tube([L*.4+.01,.98+cos(a)*.05,sin(a)*.05],[L*.4+.01,.98+cos(a+TAU/10)*.05,sin(a+TAU/10)*.05],.006,.006,tint(0x2a2826),IRON,3)}
}
function villageSaucer(){
  lathe([0,0,0],[[.05,0],[.054,.017],[.081,.032],[.09,.043],[.083,.043],[.058,.031]],10,tint(0xd0c8b8),GLASS);
  villageDisc([0,.035,0],.068,10,tint(0xe8e6e0),ICE);
}
// What stands in each yard, in the house's own metres: [kind, x, z, turn, ...settings].
const villageYardItems={
  cottage:[['woodpile',-4.55,-.3,PI/2,2.4,.85],['chop',-6.1,-2.0,.4],['privy',-3.2,-7.6,0],['washing',-1.2,-4.6,0,4.2],
    ['bed',1.9,-7.2,0,2.6,1.3],['bed',1.9,-9.0,0,2.6,1.3],['poles',4.0,-8.3,0],['scarecrow',-.25,-8.1,.3]],
  weaver:[['woodpile',3.95,-.1,-PI/2,2.6,.95],['chop',5.0,1.6,1.1],['tub',-1.6,-4.3,0,.38,tint(0x5a2622,.9)],['tub',-.5,-4.6,0,.36,tint(0x26304a,.9)],
    ['tub',.6,-4.3,0,.38,tint(0x7a6a2a,.9)],['rack',-2.6,-6.2,0,3.6],['crate',-3.0,-4.2,.3,.5,.4]],
  baker:[['oven',-1.8,-5.2,0],['woodpile',-4.25,-.2,PI/2,2.4,1.0],['cart',2.0,-5.0,.4],['crate',3.4,-4.7,.2,.5],['crate',3.95,-4.4,-.3,.42],['sacks',.2,-4.2,0,5]],
  hall:[['woodpile',1.1,-3.65,PI,2.6,.9],['chop',3.4,-4.8,-.5],['grind',-1.5,-5.4,.3],['wheel',-2.2,-3.38,PI,.55],['hitch',1.6,4.8,0,2.0],['mount',-2.6,4.1,0]],
  carter:[['wheel',-1.6,-2.78,PI,.6],['harrow',-1.0,-4.8,.2],['grind',1.2,-4.6,-.4],['mount',-2.9,3.35,0],['crate',2.0,-4.0,.5,.5]],
  mill:[['stone',-2.2,-3.0,PI],['flatstone',-.4,-4.6,0],['sacks',1.2,-4.3,.1,6],['crate',2.6,-4.9,-.2,.55]],
  widow:[['bed',-.8,-5.2,0,2.2,1.2],['bed',1.6,-5.2,0,1.8,1.2],['skeps',-.6,-6.9,0],['bath',-2.4,-4.4,0],['washing',-2.9,-8.2,0,3.0],
    ['roses',-2.2,3.05,0,1.4,1.1],['roses',2.7,3.0,0,.8,1.0],['saucer',.7,3.1,0]]
};
const villageYardFences={
  cottage:[[[-4.7,-4.0],[-4.7,-10.4],[-1.2,-10.4]],[[-.2,-10.4],[4.9,-10.4],[4.9,-4.2]]],
  widow:[[[-3.6,-3.9],[-3.6,-9.4],[.2,-9.4]],[[1.2,-9.4],[3.7,-9.4],[3.7,-4.6]]]
};
function villageYardItem(e,lod,ground){
  const [kind,,,,a,b]=e;
  if(kind==='woodpile')villageWoodpile(a,b,lod);
  else if(kind==='chop')villageChoppingBlock(lod);
  else if(kind==='privy')villagePrivy(lod);
  else if(kind==='washing')villageWashing(a,lod,ground);
  else if(kind==='bed')villageGardenBed(a,b,lod);
  else if(kind==='poles')villageBeanPoles(lod);
  else if(kind==='scarecrow')villageScarecrow(lod);
  else if(kind==='tub')villageTub(a,b,lod);
  else if(kind==='rack')villageDryingRack(a,lod,ground);
  else if(kind==='crate'){villageCrate(a);if(b)villageIn(villageTilt(.02,a,0,.3),()=>villageCrate(b))}
  else if(kind==='oven')villageOven(lod);
  else if(kind==='cart')villageHandcart(lod);
  else if(kind==='sacks')villageSacks(a,lod);
  else if(kind==='grind')villageGrindstone();
  else if(kind==='wheel')villageIn(villageTilt(0,0,.18,0,-.28),()=>villageWheel(a,lod));
  else if(kind==='hitch')villageHitchRail(a);
  else if(kind==='mount')villageMountingBlock();
  else if(kind==='harrow')villageHarrow();
  else if(kind==='stone')villageIn(villageTilt(0,.553,.1,0,PI/2-.18),()=>villageMillstone(lod));
  else if(kind==='flatstone')villageMillstone(lod);
  else if(kind==='skeps')villageSkeps(lod);
  else if(kind==='bath')villageBirdbath();
  else if(kind==='roses')villageRoses(a,b,lod);
  else if(kind==='saucer'){if(!lod)villageSaucer()}
}
// Each item's footprint in its own metres: boxes [x0, x1, z0, z1, top] and posts [x, z, r, top].
function villageYardFootprint(e){
  const [kind,,,,a,b]=e;
  switch(kind){
    case 'woodpile':return {boxes:[[-a/2-.06,a/2+.06,-.32,.32,b+.35]]};
    case 'chop':return {posts:[[0,0,.26,.55]]};
    case 'privy':return {boxes:[[-.55,.55,-.62,.62,2.2]]};
    case 'washing':return {posts:[[0,0,.07,1.9],[a,0,.07,1.9],[1.881,.3,.05,1.8]],walls:[[.086,.2,min(a,3.67)-.03,.2,.16,.65,1.9]]};
    case 'poles':return {posts:[[0,0,.45,2]]};
    case 'scarecrow':return {posts:[[0,0,.22,2]]};
    case 'tub':return {posts:[[0,0,a+.02,.6]]};
    case 'rack':return {boxes:[[-.05,a+.05,-.38,.38,1.8]]};
    case 'crate':return {boxes:[[-a/2,a/2,-a/2,a/2,a+(b||0)]]};
    case 'oven':return {boxes:[[-.97,.97,-.97,.97,1.8]]};
    case 'cart':return {boxes:[[-.6,.6,-.85,1.6,1.2]]};
    case 'sacks':return {boxes:[[-.65,.65,-.35,.35,.7]]};
    case 'grind':return {boxes:[[-.45,.5,-.45,.45,1.1]]};
    case 'wheel':return {boxes:[[-a,a,0,.36,2*a]]};
    case 'hitch':return {walls:[[0,0,a,0,.14,-1,1.1]]};
    case 'harrow':return {boxes:[[-.8,.8,-.75,.75,.5]]};
    case 'mount':return {boxes:[[-.45,.45,-.38,.38,.8]]};
    case 'stone':return {boxes:[[-.66,.66,-.25,.35,1.3]]};
    case 'flatstone':return {posts:[[0,0,.62,.5]]};
    case 'skeps':return {boxes:[[-.78,.78,-.25,.25,.9]]};
    case 'bath':return {posts:[[0,0,.37,.9]]};
    default:return {};
  }
}
function villageYardKit(o){
  const items=villageYardItems[o.name]||[],fences=villageYardFences[o.name]||[],ground=villageGroundAt(o.x,o.z,o.ground,o.turn);
  return villageKit('yard/'+o.name,lod=>{
    for(const e of items){
      const [kind,x,z,turn]=e,h=ground(x,z),c=cos(turn),s=sin(turn);
      const bed=(dx,dz)=>ground(x+c*dx-s*dz,z+s*dx+c*dz)-h;
      let tilt=0,roll=0,drop=0;
      // Follow the slope beneath broad low objects. On the mill bank
      // the two edges of a millstone can differ by more than 30 cm.
      if(['bed','flatstone','chop','crate','skeps','poles','grind','sacks','harrow','bath','mount','saucer'].includes(kind)){
        const a=kind==='bed'?e[4]*.5:.57,b=kind==='bed'?e[5]*.5:.57;
        tilt=atan2(bed(0,-b)-bed(0,b),2*b);
        roll=atan2((bed(a,0)-bed(-a,0))*cos(tilt),2*a);
        drop=kind==='flatstone'?.054:kind==='bed'?.023:.013;
      }
      villageIn(villageTilt(x,h-drop,z,turn,tilt,roll),()=>villageYardItem(e,lod,bed));
    }
    for(const pts of fences)villagePicket(pts,ground,lod);
  },45);
}
function villageYardBuild(o){
  if(!villageYardItems[o.name])return;
  farPlace(villageYardKit(o),o.x,o.z,{y:o.ground,turn:o.turn});
  for(const e of villageYardItems[o.name]){
    const [,x,z,turn]=e,p=o.frame.p(x,0,z),y=farGround(p[0],p[2]),f=villageFrame(p[0],p[2],y,o.turn+turn),fp=villageYardFootprint(e);
    for(const [x0,x1,z0,z1,top] of fp.boxes||[])f.box(x0,x1,z0,z1,-1,top);
    for(const [px,pz,r,top] of fp.posts||[]){const q=f.p(px,0,pz);farPillar(q[0],q[2],r,y-1,y+top)}
    for(const [ax,az,bx,bz,t,y0,y1] of fp.walls||[])f.wall(ax,az,bx,bz,t,y0,y1);
  }
  for(const pts of villageYardFences[o.name]||[])for(let k=1;k<pts.length;k++)o.frame.wall(pts[k-1][0],pts[k-1][1],pts[k][0],pts[k][1],.1,-1,1.0);
}

// ---- Colliders for a shut house: its four walls, its stacks, porch, sheds and butts.
function villageShutWorld(o){
  const f=o.frame,T=o.T,hw=o.w/2,hd=o.d/2,top=o.E+.5;
  for(const w of Object.values(villageWalls(o))){
    const A=villageAt(w,w.a0,0,0),B=villageAt(w,w.a1,0,0);
    f.wall(A[0],A[2],B[0],B[2],T,-1,top);
  }
  for(const ch of o.chimneys||[])if(ch.side){const x=ch.side*(hw+ch.out/2);f.box(x-ch.out/2,x+ch.out/2,ch.z-ch.w/2,ch.z+ch.w/2,-1,3)}
  if(o.porch){const d=o.doorAt;for(const e of [-1,1]){const q=f.p(d.a+e*(d.w/2+.37),0,hd+.75);farPillar(q[0],q[2],.08,f.y,f.y+2.6)}}
  if(o.leanTo){f.box(hw,hw+2.4,-hd+.2,hd-.4,-1,2.6);const q=f.p(hw+2.4+.8,0,hd-.4+.6);farPillar(q[0],q[2],.26,f.y,f.y+.6)}
  if(o.cartShed){
    const x0=hw,x1=hw+3.6,z0=-hd+.1,z1=hd-.3;
    f.wall(x0,z0,x1,z0,.1,-1,3);f.wall(x1,z0,x1,z1,.5,-1,3);
    const q=f.p(x1-.12,0,z1+.05);farPillar(q[0],q[2],.14,f.y,f.y+3);
    // The wagon in it, as its bed and its shafts.
    const g=villageFrame(f.p(x0+1.8,0,(z0+z1)/2+.15)[0],f.p(x0+1.8,0,(z0+z1)/2+.15)[2],f.y,o.turn+.04);
    g.box(-.85,.85,-1.75,1.75,0,1.6);g.wall(-.4,1.6,-.36,3.4,.12,0,1);g.wall(.4,1.6,.36,3.4,.12,0,1);
  }
  {const q=f.p(hw-.32,0,-hd-.5);farPillar(q[0],q[2],.38,f.y,f.y+.9)}
}
// Where each house's door is, for later phases: the middle of its threshold in the world,
// the way out, and whether it stands open.
function villageDoorNote(o){
  const d=o.doorAt,W=villageWalls(o)[d.wall],p=villageAt(W,d.a,o.F0,o.T/2),q=o.frame.p(p[0],p[1],p[2]),n=o.frame.d(W.n);
  farVillage.doors.push({house:o.name,p:q,out:[n[0],n[2]],open:!!o.open,ajar:!!o.ajar});
}
// Keep the lantern and its light between the baker's shutter and the
// diagonal bracket of the porch, clear of both.
function villageLanternOffset(o){
  const d=o.doorAt;
  return d.a+o.lantern*(d.w/2+(o.porch?.658:.42));
}
// The lantern by a shut house's door, as a light.
function villageLanternLight(o){
  if(o.open){
    o.frame.light(o.doorAt.a,2.28,o.d/2+.34,[1.65,.89,.36],5.5);
    return;
  }
  if(!o.lantern)return;
  const W=villageWalls(o).front,c=villageAt(W,villageLanternOffset(o),2.27,o.T/2+.34);
  o.frame.light(c[0],c[1],c[2],[2.1,1.15,.42],6);
}

farArea('village',{
  shape(field){
    villageLanesShape(field);
    for(const o of villageHouses){
      // Each plot is levelled at the mean of the ground under it.
      const f=villageFrame(o.x,o.z,0,o.turn);
      let sum=0,count=0;
      for(const sx of [-1,-.5,0,.5,1])for(const sz of [-1,0,1]){const q=f.p(sx*o.w/2,0,sz*o.d/2);sum+=field.height(q[0],q[2]);count++}
      o.ground=sum/count;
      field.flatten(o.x,o.z,max(o.w,o.d)*.68,o.ground,3);
      field.paint(o.x,o.z,max(o.w,o.d)*.7,'snow',.35);
    }
    villageShape(field);
  },
  build(){
    for(const o of villageHouses){
      villagePrepare(o);
      farPlace(villageHouseKit(o),o.x,o.z,{y:o.ground,turn:o.turn});
      const W=villageWalls(o);
      farGlass(()=>villageIn(o.frame,()=>{for(const p of o.openings)if(!p.door)villageWindowGlass(o,W[p.wall],p)}));
      if(o.name==='cottage')villageCottageWorld(o);
      else if(o.name==='hall')villageHallWorld(o);
      else villageShutWorld(o);
      villageDoorNote(o);
      villageLanternLight(o);
      villageYardBuild(o);
    }
    villageBuild();
  }
});

// ---- The whole village: the lanes are worn in before the plots are levelled (in the area's
// shape above), then the green, the chapel's knoll and the churchyard.
function villageLanesShape(field){for(const p of villageLaneList())field.path(p,villageLaneWidth)}
function villageShape(field){
  const [gx,gz]=villageGreen;
  let sum=0,count=0;
  for(let a=0;a<8;a++)for(const r of [0,2,4]){sum+=field.height(gx+cos(a*PI/4)*r,gz+sin(a*PI/4)*r);count++}
  field.flatten(gx,gz,5,sum/count,2.5);
  field.paint(gx,gz,6.5,'snow',.45);
  villageChapelShape(field);
  villageYardShape(field);
  villageSnowfall();
}
// The village lies in a pocket of the hills where the snow has gathered: over the green, the
// plots and the churchyard, thinning out into the frost of the open country. What tracks the
// people left are still trodden through it.
const villageTracks=[
  [[73.4,-82.6],[76.2,-84.4],[79,-85.6]],[[80.9,-87],[83.2,-89.6],[85.4,-92.6]],[[79.4,-77.6],[79.6,-79.2]],
  [[77.4,-93.8],[78.5,-91.4],[79.9,-87.7]],[[81.3,-86.9],[82.3,-87.6]],[[83.6,-80],[87.6,-83.6]]
];
const villageYardTracks={
  cottage:[[-1.4,-3.4],[-3,-4.6],[-3.2,-6.6]],baker:[[-4.9,3.4],[-5.1,-2.6],[-2,-3.9]],carter:[[-4,2.6],[-4.1,-3.2],[.2,-4.2]],
  hall:[[5.6,3.4],[5.7,-3.4],[1.4,-4.6]],weaver:[[4.6,3],[4.9,-3.6],[.2,-3.7]],widow:[[-4.2,2.8],[-4.4,-3.4],[-1.4,-4.2]]
};
function villageSnowfall(){
  const C=far.cover;
  farAround(80,-87,47,(k,x,z,d)=>{
    const lie=farFbm(x*.17+9,z*.17-4,3),fall=(1-smooth(22,47,d+10*lie))*(.6+.62*lie);
    C[k*4]=max(C[k*4],floor(255*clamp(fall)));
  });
  // It lies along both sides of the way in, out as far as the bend.
  farAlong(farTracks.village.slice(15),7,(k,x,z,d)=>{
    const lie=farFbm(x*.21+2,z*.21+5,3),fall=smooth(.7,2.2,d+1.4*(lie-.4))*(1-smooth(4,7,d+2*lie))*(.45+.9*lie)*smooth(44,52,x);
    C[k*4]=max(C[k*4],floor(255*clamp(fall)));
  });
  const tread=(points,width,much)=>farAlong(points,width,(k,x,z,d)=>{
    const w=(1-smooth(width*.35,width,d))*much*(.65+.6*farNoise(x*1.3,z*1.3));
    C[k*4]=floor(C[k*4]*(1-min(.9,w)));C[k*4+3]=max(C[k*4+3],floor(150*min(1,w)));
  });
  for(const points of villageTracks)tread(points,.95,.85);
  for(const o of villageHouses){
    const f=villageFrame(o.x,o.z,0,o.turn),flat=q=>{const p=f.p(q[0],0,q[1]);return [p[0],p[2]]};
    if(villageYardTracks[o.name])tread(villageYardTracks[o.name].map(flat),.85,.75);
    const at=villageDesigns[o.name].openings.find(p=>p[5]==='door')[1];
    tread([[at,o.d/2+.2],[at,o.d/2+2.6]].map(flat),1.2,.9);
  }
}
function villageBuild(){
  villageChapelBuild();
  villageGreenBuild();
  villageLanesBuild();
  villageDoorPaths();
  villageCartTrack();
  villageFingerpost(58,-75.6);
  villageYardWalls();
  villageLychGateBuild();
  villageGravesBuild();
}
