'use strict';
// Phase 1 of PLAN-FAR-SIDE.md: the country itself. The burned ruin where the cabin stands,
// its back steps, the ash yard, the frost meadow, rocks and dead brush, the dead woods that
// cover the whole country and its hills, and the worn paths with their lamps to every site.
// Later phases build the sites; this file leaves room for each of them.

// ---- The worn paths, as [x, z] polylines. Later phases may read them; none should change
// them. Each starts at a fork and stops at the edge of the site it leads to. None crosses
// the ravine (z ~ -204) or the rail line (z ~ -284); phases 5 and 6 bridge those.
const farPaths={
  spire:[[-2.3,-7.2],[-2.8,-11],[-2.2,-16],[-.8,-21],[.2,-25.5]],
  mere:[[-6.5,-40],[-14,-46],[-25,-53],[-37,-62],[-48,-71],[-57,-79]],
  village:[[7.5,-40.5],[16,-45],[28,-51],[40,-58],[51,-66],[60,-73]],
  wood:[[.8,-46],[-.6,-58],[-2.6,-74],[-4.4,-92],[-5.2,-110],[-6.2,-128],[-7.4,-146],[-8,-152]],
  shore:[[-63,-112],[-55,-124],[-44,-136],[-33,-147],[-24,-156]],
  ravine:[[-6.2,-198],[-4.2,-199.5],[-2.4,-200.5]],
  halt:[[2.4,-208],[8,-220],[17,-234],[28,-248],[40,-261],[50,-270]]
};
// The ground each site keeps clear of the woods: [x, z, rx, rz].
const farClearings=[
  [0,-6,20,24],[1.2,-36,19,19],[-72,-92,50,38],[74,-84,36,34],[-8,-176,32,30],[64,-284,30,22]
];
// Bands that cross the whole country: the ravine and the rail embankment, [z, half width].
const farBands=[[-204,13],[-284,11]];

// Bends a polyline into a track that wanders a little, a point every few metres.
function farTrack(points,wander=1.4,step=3){
  const out=[];
  for(let k=1;k<points.length;k++){
    const [ax,az]=points[k-1],[bx,bz]=points[k],l=hypot(bx-ax,bz-az),n=max(1,Math.ceil(l/step));
    const px=-(bz-az)/l,pz=(bx-ax)/l;
    for(let i=k===1?0:1;i<=n;i++){
      const t=i/n,x=mix(ax,bx,t),z=mix(az,bz,t);
      // The ends hold still so the forks meet.
      const fade=min(1,(k===1?t*n:9)/3,(k===points.length-1?(1-t)*n:9)/3);
      const w=(farNoise(x*.06+11,z*.06-3)-.5)*2*wander*fade;
      out.push([x+px*w,z+pz*w]);
    }
  }
  return out;
}
const farTracks=Object.fromEntries(Object.entries(farPaths).map(([k,p])=>[k,farTrack(p)]));
// None of the scatter rules need a distance beyond 9 m. Index segments
// once so testing all the tufts does not walk every path in the world.
const trackCells=new Map();
const trackKey=(i,j)=>i+128*j;
for(const path of Object.values(farTracks))for(let k=1;k<path.length;k++){
  const [a,b]=path[k-1],[c,d]=path[k],line=[a,b,c,d];
  for(let i=floor((min(a,c)-9)/8);i<=floor((max(a,c)+9)/8);i++)
    for(let j=floor((min(b,d)-9)/8);j<=floor((max(b,d)+9)/8);j++){
      const key=trackKey(i,j);
      if(!trackCells.has(key))trackCells.set(key,[]);
      trackCells.get(key).push(line);
    }
}
function farTrackDistance(x,z){
  const near=trackCells.get(trackKey(floor(x/8),floor(z/8)));
  let best=9;
  if(near)for(const [a,b,c,d] of near)best=min(best,segmentDistance(x,z,a,b,c,d));
  return best;
}
// How open the ground is: 1 inside a clearing or band, falling to 0 a few metres out.
function farOpen(x,z){
  let open=0;
  for(const [cx,cz,rx,rz] of farClearings)open=max(open,1-smooth(.85,1.15,hypot((x-cx)/rx,(z-cz)/rz)));
  for(const [bz,half] of farBands)open=max(open,1-smooth(half,half+4,abs(z-bz)));
  return open;
}
const farWalkable=(x,z)=>x>FAR_WALK.x0-3&&x<FAR_WALK.x1+3&&z>FAR_WALK.z0-3&&z<FAR_WALK.z1+3;

// ---- Dead trees. A tree is a skeleton of tapered segments drawn once from the kit's own
// seed, so every level of detail shows the same tree; nearer levels draw finer branches.
function farLimb(segs,a,d,L,R,order,depth){
  const k=order<2?4:3;
  let p=a,v=d;
  for(let i=1;i<=k;i++){
    v=norm(add(v,[rnd(-.26,.26),rnd(-.17,.21),rnd(-.26,.26)]));
    const q=at(p,v,L/k),r0=R*(1-(i-1)/k*.68),r1=R*(1-i/k*.68);
    segs.push([p,q,r0,max(.006,r1),order]);
    if(depth>0&&i>=2&&rnd()<.62){
      const side=norm(cross(v,[rnd(-1,1),rnd(-.4,.6),rnd(-1,1)]));
      const d2=norm(add(v,mul(side,rnd(.9,1.6))));
      farLimb(segs,q,norm(add(d2,[0,rnd(-.1,.35),0])),L*rnd(.38,.62),max(.008,r1*.62),order+1,depth-1);
    }
    p=q;
  }
  if(depth>0)farLimb(segs,p,v,L*rnd(.32,.5),max(.006,R*.3),order+1,depth-1);
}
// kind: 'crook' a twisted hardwood, 'spar' a dead conifer, 'pole' tall and thin with a high
// crown, 'snag' snapped off, 'whip' a sapling.
function farTreeSkeleton(kind){
  const segs=[];
  const H={crook:rnd(8,12),spar:rnd(12,17),pole:rnd(13,18),snag:rnd(3.5,7),whip:rnd(3,5.5)}[kind];
  const R={crook:rnd(.26,.36),spar:rnd(.2,.28),pole:rnd(.16,.22),snag:rnd(.24,.34),whip:rnd(.05,.08)}[kind];
  const steps=kind==='whip'?5:8,lean=rnd(-.08,.08),wander=kind==='crook'?.5:kind==='spar'?.08:.2;
  const phase=rnd(0,TAU),trunk=[[0,-.25,0]];
  for(let i=1;i<=steps;i++){
    const t=i/steps;
    trunk.push([lean*H*t*t+sin(i*.9+phase)*wander*R*3*t,-.25+(H+.25)*t,cos(i*.7+phase)*wander*R*3*t-lean*.5*H*t*t]);
  }
  const along=t=>{const s=min(steps-1,floor(t*steps));return lerp(trunk[s],trunk[s+1],t*steps-s)};
  for(let i=1;i<=steps;i++){
    const t=(i-1)/steps,t1=i/steps,top=kind==='snag'&&i===steps;
    segs.push([trunk[i-1],trunk[i],R*(1-t*.86)*(i===1?1.35:1),top?R*.5:max(.01,R*(1-t1*.86)),0]);
  }
  // A snapped top: splinters standing up from the break.
  if(kind==='snag'){
    const b=trunk[steps];
    for(let j=0;j<5;j++){
      const f=j/5*TAU+rnd(-.4,.4),o=at(b,dir(f),R*.3);
      segs.push([o,add(o,[cos(f)*rnd(.02,.08),rnd(.25,.9),sin(f)*rnd(.02,.08)]),R*.16,.006,1]);
    }
  }
  // Roots spreading over the ground.
  for(let j=0;j<5;j++){
    const f=j/5*TAU+rnd(-.3,.3),e=[cos(f)*R*rnd(3,5.5),-.12,sin(f)*R*rnd(3,5.5)];
    segs.push([[0,R*1.6,0],e,R*.55,.03,2]);
  }
  if(kind==='spar'){
    // Whorls of short dead branches, drooping, shorter toward the top.
    for(let y=2.2;y<H-.6;y+=rnd(.45,.75)){
      const t=y/H,p=along(t),count=floor(rnd(3,6)),turn=rnd(0,TAU);
      for(let j=0;j<count;j++){
        const f=turn+j/count*TAU+rnd(-.3,.3),L=(1-t)*rnd(1.2,2.6)+.3;
        const tip=add(p,[cos(f)*L,-L*rnd(.15,.45),sin(f)*L]);
        segs.push([p,tip,R*(1-t)*.22+.012,.006,t<.45?1:2]);
        if(t<.6&&rnd()<.5)segs.push([lerp(p,tip,.55),add(lerp(p,tip,.55),[cos(f+1)*L*.3,-L*.12,sin(f+1)*L*.3]),.012,.005,3]);
      }
    }
  } else if(kind!=='snag'){
    const limbs={crook:floor(rnd(4,7)),pole:floor(rnd(3,5)),whip:floor(rnd(3,5))}[kind];
    for(let j=0;j<limbs;j++){
      const t=kind==='pole'?rnd(.62,.88):kind==='whip'?rnd(.4,.8):rnd(.35,.78);
      const p=along(t),f=j*2.4+rnd(-.5,.5),d=norm([cos(f),rnd(.35,1.1),sin(f)]);
      const L=H*(kind==='pole'?rnd(.18,.3):rnd(.25,.42))*(1-.4*t);
      farLimb(segs,p,d,L,R*(1-t*.8)*.6,1,kind==='whip'?1:2);
    }
  } else {
    // Two stubs of limbs below the break.
    for(let j=0;j<2;j++){
      const p=along(rnd(.4,.8)),f=rnd(0,TAU);
      segs.push([p,add(p,[cos(f)*rnd(.4,1.1),rnd(.1,.5),sin(f)*rnd(.4,1.1)]),R*.3,R*.12,1]);
    }
  }
  return segs;
}
// Draws a skeleton at level lod: 0 all of it, 1 down to small branches, 2 the trunk and limbs.
function farTreeEmit(segs,lod,col,spar=false){
  const deepest=[3,2,1][lod],sides=[[9,6,4,3],[6,4,3,3],[4,3,3,3]][lod];
  for(const [a,b,ra,rb,order] of segs){
    if(order>deepest)continue;
    if(lod===2&&order===1&&ra<.035)continue;
    // Soot climbs the trunk from where the ground fire passed.
    const c=order===0?mul(col,mix(.5,1,smooth(.2,2.6,a[1]))):col;
    // Give bare branches enough width to read against the sky in the
    // cheaper silhouettes. Keep the same skeleton and tapered tips.
    const widen=lod===2?.026:lod===1?.009:0;
    tube(a,b,ra+widen,rb+widen*.72,c,BARK,sides[order]);
  }
  // The upper whorls on a dead conifer used to disappear completely in
  // the distance. Retain sparse, drooping boughs on its top half.
  if(spar&&lod===2)aside(8532,()=>{
    let j=0;
    for(const [a,b,ra,rb,order] of segs){
      if(order!==2||a[1]<5||b[1]>=a[1])continue;
      if(j++%3===0)tube(a,b,ra+.037,.019,col,BARK,3);
    }
  });
}
// Bark has pulled away in narrow strips near the burn line. Use the
// same tapered axis as the trunk instead of assuming a vertical cylinder.
// Only a handful of close tree instances ever use these faces.
function splitBark(segs,kind,col){
  const sap=mul(col,1.96),scorch=mul(col,.436);
  const seat=(t,a,lift=0)=>{
    const i=floor(t),[A,B,r,s]=segs[i];
    const f=t-i,y=mix(A[1],B[1],f);
    const rad=mix(r,s,f)*(1+.056*sin(3*a+y*.7));
    return at(lerp(A,B,f),dir(a),rad+lift);
  };
  for(let j=0;j<3;j++){
    const a=j*2.399+rnd(-.35,.35);
    const t=rnd(.55,1.84),L=rnd(.34,.8);
    const flare=rnd(.028,.086);
    let prev;
    for(let i=0;i<=5;i++){
      const f=i/5,b=a+.086*sin(f*6);
      const h=t+f*L;
      const edge=.108+.043*cos(f*11);
      const w=.054+.063*sin(PI*f);
      const behind=seat(h,b,.002);
      const tip=seat(h,b-.083*f,flare*f*f+.004);
      const next=[
        seat(h,b-edge,.002),behind,seat(h,b+edge,.002),
        seat(h,b-w,flare*f*f-.003),tip,seat(h,b+w,flare*f*f-.003)
      ];
      if(i){
        const n=dir(b),base=kind==='snag'?scorch:col;
        for(let k=0;k<=1;k++){
          face(prev[k],prev[k+1],next[k+1],next[k],n,scorch,BARK,.039,.24);
          face(prev[k+3],prev[k+4],next[k+4],next[k+3],n,k===0?sap:base,BARK,.032,.24);
        }
      }
      prev=next;
    }
  }
  if(kind!=='crook'&&kind!=='snag')return;
  // The dark seam under a healed branch is a shallow socket. Taper
  // its rim into the living part of the bark on the uphill side.
  const t=.74+1.45*rnd(),a=rnd(0,TAU),u=dir(a+PI*.5);
  const center=seat(t,a,-.024),n=norm(dir(a,.42)),v=cross(u,n);
  const ring=(radius,lift,j)=>{
    const b=j*PI/5;
    const p=at(at(center,u,radius*cos(b)),v,radius*1.4*sin(b));
    return at(p,n,lift+.009*sin(b*3));
  };
  const heart=at(center,n,.057);
  for(let k=0;k<10;k++){
    const a=ring(.126,.004,k),b=ring(.126,.004,k+1);
    const c=ring(.073,.086,k+1),d=ring(.073,.086,k);
    const high=ring(.049,.089,k),low=ring(.049,.089,k+1);
    face(a,b,c,d,n,col,BARK,.067,.083);
    face(d,c,low,high,n,sap,BARK,.031,.021);
    for(const pt of [high,low,heart])V(pt,n,pt[0],pt[1],scorch,END_GRAIN);
  }
}

function farTreeKit(kind,tone){
  let segs=null,col=null;
  const build=lod=>{
    if(!segs){segs=farTreeSkeleton(kind);col=mul(tone,rnd(.8,1.15))}
    // A single fluted trunk. Adjacent sections share their rings instead
    // of leaving slivers of sky at every bend. Keep the original branch seats.
    const count=kind==='whip'?5:8,sides=[9,6,4][lod],widen=[0,.009,.026][lod];
    let prev;
    for(let i=0;i<=count;i++){
      const p=i?segs[i-1][1]:segs[0][0],r=(i?segs[i-1][3]:segs[0][2])+widen;
      const ring=[];
      for(let j=0;j<=sides;j++){
        const f=TAU*j/sides;
        const q=at(p,dir(f),r*(1+.056*sin(f*3+p[1]*.7)));
        const n=norm(dir(f,i===0?.14:.016));
        ring.push([q,n,p[1],TAU*segs[0][2]*j/sides,mul(col,.48+.59*smooth(-.1,2.15,p[1])),BARK]);
        if(prev&&j){
          V(...prev[j-1]);V(...ring[j-1]);V(...ring[j]);
          V(...prev[j-1]);V(...ring[j]);V(...prev[j]);
        }
      }
      prev=ring;
    }
    if(!lod&&kind==='snag'){
      const p=segs[count-1][1];
      for(let j=0;j<sides;j++){
        for(const q of [p,prev[j+1][0],prev[j][0]])V(q,Y,q[0]-p[0],q[2]-p[2],mul(col,1.85),END_GRAIN);
      }
    }
    farTreeEmit(segs.slice(count),lod,col,kind==='spar');
    if(!lod&&kind!=='whip')aside(farSeed('scars/'+kind)+floor(col[0]*1000),()=>splitBark(segs,kind,col));
    // Ragged terminal forks on the nearest trees, pointing down from the
    // dead conifers. Do not change the long-distance skeleton or its cost.
    if(!lod)aside(farSeed('twigs/'+kind),()=>{
      let left=kind==='spar'?18:11;
      for(const [a,b,ra,rb,order] of segs){
        if(!left||order<1||rb>.026||b[1]<1.3||rnd()<.59)continue;
        left--;
        const root=lerp(a,b,rnd(.46,.85)),out=mul(sub(b,a),.38);
        const side=norm(cross(out,Y)),tip=add(at(root,side,rnd(-.22,.22)),out);
        tip[1]+=kind==='spar'?-.19:.14;
        tube(root,tip,min(.015,ra*.7),.0025,col,BARK,3);
      }
    });
  };
  return farKit([[build,24],[build,70],[build,Infinity]]);
}

// ---- Smaller kits.
function farTuftKit(tone){
  const build=lod=>{
    const blades=lod?6:13;
    for(let j=0;j<blades;j++){
      const v=j*2.39+rnd(-.3,.3),r=rnd(.26,.62),d=norm(dir(v,rnd(1.2,3.4))),w=dir(v+1.57),n=norm(dir(v,.9));
      const p=[rnd(-.06,.06),-.04,rnd(-.06,.06)],end=at(p,d,r),mid=at(lerp(p,end,.5),Y,r*.18);
      const col=mul(tone,rnd(.7,1.25)),base=mul(col,.25);
      const a=at(p,w,-.011),b=at(p,w,.011),e=at(mid,w,.008),k=at(mid,w,-.008);
      V(a,n,0,0,base,GRASS);V(e,n,1,.5,col,GRASS);V(b,n,1,0,base,GRASS);
      V(a,n,0,0,base,GRASS);V(k,n,0,.5,col,GRASS);V(e,n,1,.5,col,GRASS);
      V(k,n,0,.5,col,GRASS);V(end,Y,.5,1,col,GRASS);V(e,n,1,.5,col,GRASS);
      if(!lod&&j%5===0){
        // Pale, flattened seed heads just below the tips.
        const root=lerp(mid,end,.64),tip=at(end,d,.034),glume=mul(col,1.42);
        for(const q of [at(root,w,-.016),tip,at(root,w,.016)])V(q,n,0,1,glume,GRASS);
      }
    }
  };
  return farKit([[build,22],[build,48]],{shadow:false});
}
function farBrushKit(tone){
  let twigs=null;
  const build=lod=>{
    if(!twigs){
      twigs=[];
      const grow=(p,phi,L,r,depth)=>{
        const f=phi+rnd(-.5,.5),b=at(p,dir(f,rnd(.5,2.2)),L);
        twigs.push([p,b,r,r*.55,2-depth]);
        if(depth>0)for(let k=0;k<2;k++)grow(lerp(p,b,rnd(.5,.95)),f+(k?1:-1)*rnd(.4,1.2),L*rnd(.45,.75),r*.55,depth-1);
      };
      for(let k=0;k<5;k++)grow([rnd(-.15,.15),-.05,rnd(-.15,.15)],rnd(0,TAU),rnd(.4,.9),rnd(.012,.022),2);
    }
    for(const [a,b,ra,rb,order] of twigs)if(order<=(lod?0:2))tube(a,b,ra,max(.003,rb),tone,BARK,3);
    if(!lod){
      // A few dark red hips survive the frost. Attached at forks rather
      // than on every twig so the silhouette stays fine at a distance.
      const red=tint(0x812930);
      for(let i=1;i<twigs.length;i+=14){
        const b=twigs[i][1];
        for(const s of [-1,1]){
          const fruit=add(b,[s*.021,-.032,0]);
          tube(b,fruit,.004,.003,tone,BARK,3);
          lump(fruit,[.018,.026,.019],red,CLOTH,4,2,0);
        }
      }
    }
  };
  return farKit([[build,30],[build,90]],{shadow:false});
}
function farRockKit(shape,tone){
  // Split shale with a weathered shoulder. Both levels sample the same
  // corners, lean and cap. The previous loose chips hovered on banks.
  const build=lod=>{
    const [rx,ry,rz]=shape,k=lod?6:12,phase=rnd(0,TAU),cut=rnd(-.24,.24);
    const color=mul(tone,rnd(.84,1.17)),high=[rx*.13,ry*1.29,-rz*.09],low=[0,-ry*.84,0];
    const chip=Array.from({length:12},()=>rnd(.84,1.04));
    const ring=(y,r,warp)=>Array.from({length:k},(_,j)=>{
      const i=j*12/k,a=phase+TAU*j/k,f=r*chip[i];
      const x=f*cos(a),z=f*sin(a);
      return [rx*(x+.094*y),ry*(y+x*cut+warp*sin(a*3+phase)),rz*(z-.068*y)];
    });
    const rows=[ring(-.55,.79,.04),ring(.21,1,.13),ring(1.09,.62,.094)];
    if(!lod)rows.splice(2,0,ring(.78,.87,.115));
    const facet=(a,b,c,light)=>{
      const n=norm(cross(sub(b,a),sub(c,a))),col=mul(color,light);
      const uv=abs(n[1])>.68?[0,2]:abs(n[0])>abs(n[2])?[2,1]:[0,1];
      for(const p of [a,b,c])V(p,n,p[uv[0]],p[uv[1]],col,ROCK);
    };
    for(let i=0;i<k;i++){
      const j=(i+1)%k,cap=rows[rows.length-1];
      facet(low,rows[0][i],rows[0][j],.44);
      for(let h=1;h<rows.length;h++){
        const a=rows[h-1],b=rows[h],light=.65+.46*h/(rows.length-1);
        facet(a[i],b[i],b[j],light);
        facet(a[i],b[j],a[j],light*.96);
      }
      facet(high,cap[j],cap[i],1.24);
    }
  };
  return farKit([[build,40],[build,Infinity]]);
}
// A fallen trunk along its local x axis, about L long.
function farLogKit(tone,L){
  let shape=null;
  const build=lod=>{
    if(!shape)shape={R:rnd(.18,.3),bend:rnd(-.2,.2),stubs:[0,1,2].map(()=>[rnd(.15,.85),rnd(0,TAU),rnd(.3,.9)])};
    const {R,bend,stubs}=shape,a=[-L/2,R*.6,0],m=[0,R*.75,bend],b=[L/2,R*.55,0];
    // One continuous skin around the bend. The end rings carry a
    // visible cross cut even when the log switches to the low mesh.
    const sides=lod?5:10;
    const bark=[a,m,b].map((p,k)=>{
      const ring=[];
      for(let j=0;j<=sides;j++){
        const f=TAU*j/sides,n=[0,cos(f),sin(f)];
        const r=R*[1,.9,.72][k]*(1+.051*sin(4*f+k));
        ring.push([at(p,n,r),n,p[0],f*R,mul(tone,.83+.2*n[1]),BARK]);
      }
      return ring;
    });
    for(let i=0;i<sides;i++){
      for(let j=1;j<=2;j++){
        const r=bark[j-1],q=bark[j];
        V(...r[i]);V(...r[i+1]);V(...q[i]);
        V(...q[i]);V(...r[i+1]);V(...q[i+1]);
      }
      for(const k of [0,2]){
        const p=k?b:a,f=mul(X,k?1:-1),r=bark[k];
        const c=r[i][0],d=r[i+1][0];
        const u=lerp(p,c,.83),v=lerp(p,d,.83);
        const color=mul(tone,k?1.62:.97);
        if(!lod)face(c,d,v,u,f,mul(tone,.65),BARK,.082,.046);
        const edge=lod?[c,d]:[u,v];
        if(!k)edge.reverse();
        for(const pt of [p,...edge])V(pt,f,pt[1]-p[1],pt[2]-p[2],color,END_GRAIN);
      }
    }
    if(!lod){
      // Curl a few split fibres out from one end of the trunk.
      for(let i=0;i<5;i++){
        const angle=i*.617+.13,side=[0,cos(angle),sin(angle)];
        const start=at(a,side,.81*R);
        const end=at(at(a,X,-rnd(.076,.251)),side,R*rnd(.76,1.01));
        tube(start,end,R*.113,0,mul(tone,1.32),CHAR,4);
      }
      for(const [t,f,l] of stubs){
        const p=t<.5?lerp(a,m,t*2):lerp(m,b,t*2-1);
        tube(p,add(p,[0,cos(f)*l,sin(f)*l]),R*.22,.01,tone,BARK,4);
      }
    }
  };
  return farKit([[build,35],[build,Infinity]]);
}
function farStumpKit(tone){
  const build=lod=>{
    const R=rnd(.25,.42),h=rnd(.3,.9);
    tube([0,-.2,0],[0,h,0],R*1.15,R,tone,BARK,lod?5:9,!lod);
    // Leave a rim of bark around the exposed rings. Split off thin shards
    // around a single side, with the longest on the outside of the break.
    if(!lod)aside(4129,()=>{
      const core=mul(tone,1.62);
      tube([0,h-.012,0],[0,h+.012,0],.87*R,.82*R,core,WOOD,9,true);
      for(let i=0;i<7;i++){
        const a=i*.46+rnd(-.13,.13),radial=[cos(a),0,sin(a)];
        const o=at([0,h-.04,0],radial,R*rnd(.69,.84));
        const tip=at(at(o,Y,rnd(.09,.24)+.08*sin(a)),radial,rnd(-.04,.018));
        tube(o,tip,R*.185,0,mul(tone,i%2?.55:.81),CHAR,4);
        tube(at(o,radial,-R*.095),lerp(o,tip,.84),R*.089,0,core,WOOD,3);
      }
      for(const a of [3.41,4.62,5.46]){
        const split=(r,b)=>[r*R*cos(b),h+.013,r*R*sin(b)];
        tube(split(.72,a),split(.16,a+.24),.009,0,mul(tone,.29),CHAR,3);
      }
    });
    for(let j=0;j<4;j++){const f=j/4*TAU+rnd(-.4,.4);tube([0,h*.4,0],[cos(f)*R*2.6,-.08,sin(f)*R*2.6],R*.4,.03,tone,BARK,lod?3:5)}
  };
  return farKit([[build,35],[build,Infinity]]);
}
// The same hour on the cottage, chapel and railway clocks. Reuse the cabin
// dial, cropped to the outer ink ring, in the ordinary opaque mesh.
function farStoppedDial(o,n,r){
  const u=cross(Y,n),ink=tint(0x251a19),paper=tint(0xe5d9bd),count=24;
  const p=(x,y,z=0)=>at(at(at(o,u,x*r),Y,y*r),n,z*r);
  const edge=(i,d=1)=>p(cos(i*TAU/count)*d,sin(i*TAU/count)*d);
  const dial=i=>{
    const x=cos(i*TAU/count),y=sin(i*TAU/count);
    V(p(x,y),n,.75+.224*x,.25-.224*y,paper,PAPER);
  };
  aside(342,()=>{
    tube(p(0,0,-.085),o,r*1.12,r*1.07,agedGold,BRASS,count);
    for(let i=0;i<count;i++){
      V(o,n,.75,.25,paper,PAPER);dial(i);dial(i+1);
      face(edge(i),edge(i,1.07),edge(i+1,1.07),edge(i+1),n,agedGold,BRASS,.07,.25,i,0);
    }
    for(const [a,l,w,k] of [[3.7/12*TAU,.58,.084,.023],[42/60*TAU,.85,.05,.055]]){
      const d=add(mul(u,sin(a)),mul(Y,cos(a)));
      block(at(p(0,0,k),d,(l-.16)*r/2),mul(d,(l+.16)*r),mul(cross(d,n),w*r),mul(n,.021*r),ink,IRON);
    }
    tube(o,p(0,0,.092),r*.082,r*.059,agedGold,BRASS,8,true);
  });
}
// Lamp posts: an iron post and a square lantern on top. The lit ones glow; a few are out.
function farLampKit(lit){
  const build=lod=>{
    const iron=tint(0x23211f),k=lod?4:8;
    tube([0,-.2,0],[0,.35,0],.11,.08,iron,IRON,k);
    tube([0,.35,0],[0,2.55,0],.045,.035,iron,IRON,k);
    tube([0,2.55,0],[0,2.62,0],.06,.05,iron,IRON,k,true);
    if(!lod){
      tube([0,2.3,0],[.22,2.48,0],.012,.012,iron,IRON,4);
      aside(1487,()=>{
        tube([-.49,2.48,0],[.49,2.48,0],.016,.016,iron,IRON,6,true);
        tube([0,2.3,0],[-.22,2.48,0],.012,.012,iron,IRON,4);
        tube([.33,2.48,0],[.33,2.35,0],.007,.007,iron,IRON,4);
        votive([.33,2.29,0],.31,lit?[.38,.035,.011]:[.062,.009,.005]);
      });
      for(let j=0;j<4;j++)tube([0,.35+j*.04,0],[0,.37+j*.04,0],.06,.06,iron,IRON,8);
    }
    // The lantern: a cage of four posts round its glass, a sloped cap and a ring on top.
    const y=2.62,glass=lit?tint(0xffb56a,1.6):tint(0x1d1d20);
    box(0,y+.02,0,.2,.04,.2,iron,IRON);
    box(0,y+.2,0,.14,.32,.14,glass,lit?LAMP:IRON);
    if(!lod){
      for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]])box(dx*.085,y+.2,dz*.085,.022,.36,.022,iron,IRON);
      tube([0,y+.36,0],[0,y+.5,0],.168,.02,iron,IRON,4,true,PI/4);
      tube([0,y+.5,0],[0,y+.56,0],.018,.018,iron,IRON,5);
      aside(1928,()=>{
        // Square drip edge, brass gallery and the lifting ring, all in
        // the near kit shared by the lamps along the paths.
        box(0,y+.36,0,.237,.022,.237,iron,IRON);
        box(0,y+.056,0,.191,.025,.191,mul(agedGold,.57),BRASS);
        const ring=i=>[.047*sin(i*TAU/8),y+.594-.047*cos(i*TAU/8),0];
        for(let i=0;i<8;i++)tube(ring(i),ring(i+1),.008,.008,iron,IRON,4);
        lathe([0,2.5,0],[[.04,0],[.055,.038],[.049,.055],[.086,.11],[.086,.12]],7,iron);
        // Arched leadwork stops short of the centre of each pane. Keep
        // the lower arm clear for the votive and the sleeping bat.
        const brass=mul(agedGold,.68);
        for(const dir of [X,Z])for(const s of [-1,1]){
          const p=(u,v)=>at(at([0,y+v,0],dir,.081*s),cross(Y,dir),u);
          wire([p(-.081,.227),p(-.057,.282),p(0,.336),
                p(.057,.282),p(.081,.227)],.0065,iron,IRON,3);
          tube(p(0,.34),p(0,.288),.011,0,brass,BRASS,5);
        }
        for(const s of [-1,1]){
          const p=(x,y)=>[x*s,y,0];
          wire([p(.042,2.18),p(.088,2.31),p(.152,2.397),p(.239,2.445),
                p(.275,2.445),p(.29,2.46),p(.282,2.48)],.009,iron,IRON,4);
          tube(p(.46,2.48),p(.512,2.48),.029,.011,brass,BRASS,6,true);
          tube(p(.498,2.48),p(.564,2.48),.024,0,iron,IRON,6);
        }
        lathe([0,.306,0],[[.089,0],[.091,.041],[.063,.061]],8,brass,BRASS);
        lathe([0,2.125,0],[[.039,0],[.057,.044],[.06,.06],[.042,.073]],8,iron);
      });
    } else box(0,y+.42,0,.2,.1,.2,iron,IRON);
  };
  return farKit([[build,45],[build,Infinity]]);
}

farArea('ruin',{
  shape(field){
    // The ruin's ground, level where the cabin stood, running out into the yard.
    field.flatten(0,-3,9,0,10);
    field.flatten(0,-9,10,0,14);
    // Ash over the yard and under the ruin, frost on the meadow beyond.
    field.paint(0,-3,13,'ash',1);
    field.paint(.5,-10,22,'ash',.75);
    field.paint(0,-42,34,'frost',.95);
    field.paint(-30,-30,26,'frost',.9);
    field.paint(30,-28,24,'frost',.9);
    for(let i=0;i<26;i++)field.paint(rnd(-150,150),rnd(-320,30),rnd(8,24),'snow',rnd(.55,.85));
    // Bare stone where the hills break through.
    for(let i=0;i<40;i++){
      const a=rnd(0,TAU),x=cos(a)*rnd(150,220),z=-140+sin(a)*rnd(200,250);
      field.paint(x,z,rnd(6,18),'stone',rnd(.6,1));
    }
    for(const t of Object.values(farTracks))field.path(t,1.8);
  },
  build(){
    ruin();
    country();
  }
});

// Broken flags lead away from the foot of the stair. The buried lip and
// the cap use the actual height at each corner, including across grid seams.
function ruinWalk(){
  const path=farTracks.spire,rock=tint(0x706964),soot=tint(0x38322e);
  const flag=(x,z,w,d,h)=>{
    const a=rnd(.18,.5),b=rnd(.09,.38),c=rnd(.13,.31),e=rnd(.06,.46);
    const chip=[[-1+a,1],[1-b,1],[1,1-b],[1,c-1],[1-c,-1],[e-1,-1],[-1,e-1],[-1,1-a]];
    const crown=mul(rock,rnd(.59,.94)),side=mul(crown,.62);
    const rim=(u,v,l,dy)=>{
      const px=x+u*l*w,pz=z+v*l*d;
      return [px,farGround(px,pz)+dy,pz];
    };
    const p=chip.map(([u,v])=>rim(u,v,.932,h+rnd(-.004,.005)));
    const q=chip.map(([u,v])=>rim(u,v,1,h-.016));
    const center=rim(0,0,1,h+.002);
    for(let i=0;i<8;i++){
      const j=(i+1)%8,U=sub(p[j],p[i]),out=norm(cross(U,Y));
      const n=norm(cross(sub(p[i],center),sub(p[j],center)));
      for(const v of [center,p[i],p[j]])V(v,n,v[0],v[2],crown,SLATE);
      face(p[i],p[j],q[j],q[i],norm(add(out,Y)),side,ROCK,hypot(...U),.02);
      face(q[i],q[j],at(q[j],Y,-.089),at(q[i],Y,-.089),out,soot,ROCK,hypot(...U),.089);
    }
  };
  for(let i=0;i<14;i++){
    const z=-7.344-i*.448;
    let j=1;
    while(path[j][1]>z)j++;
    const [x0,z0]=path[j-1],[x1,z1]=path[j];
    const x=mix(x0,x1,(z-z0)/(z1-z0)),w=mix(.59,.455,i/13);
    const split=rnd(-.21,.19);
    if(i===0||i===3||i===8)flag(x,z,w,.212,.035);
    else if(i!==10&&i!==12){
      for(const s of [-1,1]){
        if(i>4&&rnd()<.33)continue;
        flag(x+(s*w+split)*.5,z,(w-s*split)*.5-.016,rnd(.168,.211),rnd(.022,.047));
      }
    }
    for(let k=0;k<6;k++){
      const px=x+(k%2?1:-1)*(w+rnd(.08,.49)),pz=z+rnd(-.2,.2),r=rnd(.012,.054);
      lump([px,farGround(px,pz),pz],[r,r*.46,r*.73],k%3?soot:rock,ROCK,5,2,.17);
    }
  }
}

// Remnants of the cabin's old garden rail. The bars follow a sagging top
// rail and the lower rail stays anchored between the two stone shoes.
function ruinRail(x,z,s){
  const stone=tint(0x6e6861),iron=tint(0x413633),bronze=tint(0x826048);
  const u=norm([s,0,.23]),n=cross(u,Y),length=s<0?3.67:3.18;
  const ground=t=>farGround(x+t*u[0],z+t*u[2]);
  const y0=ground(0),y1=ground(length),base=t=>mix(y0,y1,t/length);
  const p=(t,h,k=0)=>at(at([x,base(t)+h,z],u,t),n,k);
  const height=t=>.829-.285*t/length-.163*sin(PI*t/length);
  const count=16,step=length/count;
  for(const t of [0,length]){
    const h=height(t)+.221;
    for(const [w,y,d] of [[.371,.018,.19],[.305,.166,.119],[.348,.244,.057]])
      block(p(t,y),mul(u,w),mul(n,w),mul(Y,d),stone,ROCK);
    lathe(p(t,.266),[[.104,0],[.113,.027],[.077,.105],[.054,.134],
      [.051,h-.362],[.084,h-.323],[.084,h-.282],[.055,h-.255]],8,iron);
    lathe(p(t,h),[[.05,0],[.072,.054],[.053,.117],[0,.206]],8,bronze,BRASS);
    const [px,py,pz]=p(t,0);
    farPillar(px,pz,.19,py-.13,py+h+.21);
  }
  beam(p(0,.22),p(length,.22),.05,.048,iron,IRON);
  const snapped=i=>i===4||i===11||i===12;
  for(let i=0;i<count;i++){
    const t=i*step,h=height(t);
    beam(p(t,h),p(t+step,height(t+step)),.039,.046,iron,IRON);
    if(!i)continue;
    const broken=snapped(i);
    const y=broken?.312:h+.054;
    tube(p(t,.193),p(t,y),.015,.012,iron,IRON,5,true);
    if(broken)continue;
    tube(p(t,y),p(t,y+.108),.034,0,i%3?iron:bronze,IRON,5);
    if(i+1<count&&!snapped(i+1)){
      const mid=t+.5*step;
      wire([p(t,h-.193),p(mid,height(mid)-.033),p(t+step,height(t+step)-.193),
            p(mid,.232),p(t,h-.193)],.009,iron,IRON,3);
    }
  }
  const end=p(length,0);
  farWall(x,z,end[0],end[2],.109,min(y0,y1)-.12,max(y0,y1)+.93);
  // A handful of last year's rose hips caught on the twisted canes.
  for(const t of [.33,1.22,length-.39]){
    for(const dir of [-1,1]){
      const q=p(t,-.056,.164*dir),v=p(t+rnd(-.15,.14),.321,.109*dir);
      tube(q,v,.019,.012,iron,BARK,4);
      const a=p(t+rnd(-.18,.19),height(t)+.026,.045*dir);
      tube(v,a,.013,.009,iron,BARK,4);
      for(const d of [-1,1]){
        const tip=at(at(a,u,d*rnd(.069,.175)),Y,rnd(.06,.21));
        tube(a,tip,.008,.004,bronze,BARK,4);
        lump(tip,[.023,.034,.022],tint(0x813829),CLOTH,5,3,.08);
        tube(tip,at(tip,Y,.049),.012,0,iron,BARK,4);
      }
    }
  }
}

// ---- The ruin, where the cabin stands. Its back wall keeps the doorway exactly where the
// barred door opens: x -2.84..-1.76, y .80..2.96 in the plane z = -5.69.
// The surviving end of the loft has sheared away from the ridge and
// leans back into the house. Work in its own plane to keep the siding,
// leaded fan, broken purlins and scraps of slate on the same timbers.
function burntGable(){
  const cinder=tint(0x352a23),charcoal=tint(0x251e1a);
  const iron=tint(0x4a3d34),pewter=tint(0x9c9285),bronze=tint(0x916744);
  const p=(x,y,d=0)=>[x-.113*(y-3.33),y,-5.603+.135*(y-3.33)+d];
  const joist=(a,b,w,t,c=cinder)=>beam(a,b,w,t,c,CHAR);
  const pin=(o,r=.017,l=.057,c=pewter)=>{
    tube(o,at(o,Z,-l),r*.59,r,c,IRON,5,true);
  };
  function fracture(a,b,w,t,c){
    const u=norm(sub(b,a)),side=norm(cross(u,Z)),back=norm(cross(side,u));
    const v=lerp(a,b,.89);
    joist(a,v,w,t,c);
    for(let i=0;i<5;i++){
      const off=(i-2)*w*.196;
      const root=at(at(v,u,-.019),side,off);
      const end=at(at(at(b,u,rnd(-.064,.083)),side,off+rnd(-.012,.012)),back,rnd(-.025,.025));
      beam(root,end,w*rnd(.123,.199),t*rnd(.65,.96),mul(c,rnd(.62,1.24)),CHAR);
    }
  }
  const sill=3.54;
  joist(p(-3.49,sill),p(.64,sill),.149,.19);
  fracture(p(.6,sill),p(1.64,sill-.147),.134,.151,charcoal);
  for(const x of [-3.36,-2.94,-1.66,-1.08,-.48,.12]){
    const low=abs(x+2.3)<.9?3.04:2.74;
    joist([x,low,-5.62],p(x,sill),.111,.132,charcoal);
    const a=p(x,sill,-.101);
    box(...a,.108,.176,.028,iron,IRON);
    for(const k of [-.051,.051])pin(at(a,Y,k),.016,.028);
  }
  // Kingpost and one complete rafter. The short length on its right
  // falls inward and rests against the old collar of the chimney.
  const peak=p(-.07,6.71);
  joist(p(-3.64,3.39),peak,.184,.163);
  joist(p(-.07,5.38),peak,.124,.144,charcoal);
  fracture(peak,p(1.238,5.471),.165,.152,cinder);
  joist(p(.87,5.824),[2.19,4.83,-4.081],.133,.13,charcoal);
  joist(p(-2.19,4.74),p(.85,4.74),.123,.13);
  joist(p(.67,sill),p(.67,5.935),.107,.144);
  joist(p(-.816,sill),p(-.816,5.938),.118,.147);
  joist(p(-.816,5.976),p(.687,5.976),.101,.118,charcoal);
  joist(p(-.816,5.82),p(-.058,6.38),.068,.084,charcoal);
  joist(p(-1.715,sill),p(-1.714,5.115),.109,.15);
  joist(p(-2.813,sill),p(-1.735,4.589),.067,.113,charcoal);
  // Keep slits of sky between the shingles. The slates follow two
  // parallel battens with broken ends, away from the projecting casement.
  const plane=(u,d,lift=0)=>at(at(lerp(p(-3.586,3.454),peak,u),[-.67,.71,.09],lift),Z,d);
  for(const [t,length] of [[.063,1.281],[.293,1.171],[.56,.914],[.817,.849],[.999,.656]]){
    const a=plane(t,-.107),b=plane(t,length);
    fracture(a,b,.093,.096,charcoal);
  }
  joist(plane(.022,.738),plane(.89,.738),.114,.113);
  joist(plane(.169,.687),p(-3.31,3.58),.079,.09);
  for(let j=0;j<12;j++){
    const u=j*.078;
    if(j===3||j===9)continue;
    const d=rnd(.569,1.047);
    joist(plane(u,-.15,.072),plane(u,d,.072),.052,.208,mul(cinder,rnd(.49,.91)));
    const tileCount=j<5?4:j===6?1:3;
    for(let i=0;i<tileCount;i++){
      if(j===7&&i<2||j===2&&i===1||j===11&&i===1)continue;
      const z=i*.228-.158,drop=rnd(-.019,.018);
      const a=plane(u-.046+drop,z,.145),b=plane(u+.035,z,.118);
      beam(a,b,.028,.217,mul(tint(0x524d4b),rnd(.47,.91)),SLATE);
      if(i===0)pin(lerp(a,b,.69),.013,.117);
    }
  }
  const verge=(t,h=0)=>plane(t,-.187,h);
  joist(verge(-.026),verge(.97),.17,.079);
  for(let j=0;j<10;j++){
    if(j===1||j===6||j===7)continue;
    const t=.057+j*.091;
    const curve=[];
    for(let i=0;i<=6;i++){
      const a=i*PI/6;
      curve.push(verge(t-.044*cos(a),-.07-.162*sin(a)));
    }
    wire(curve,.022,iron,IRON,4);
    for(const k of [-1,1])pin(verge(t+k*.04),.022,.061);
    if(j%2===0){
      const b=curve[3];
      tube(b,at(b,Y,-.174),.031,0,bronze,BRASS,5);
    }
  }
  // Ragged siding. No board bridges the fanlight or the broken right edge.
  for(let j=0;j<12;j++){
    const y=sill+.139+j*.203;
    const left=-3.47+(y-sill)*1.083+.102;
    const r=y>4.63&&y<6.07?-.862:.639;
    if(left+.11>=r||j===6||j===9)continue;
    const a=p(left,y,-.113),b=p(r-rnd(-.038,.069),y+rnd(-.022,.009),-.113);
    const col=mul(cinder,rnd(.67,1.12));
    if(j%3===0&&r-left>.71)fracture(a,lerp(a,b,.69),.184,.057,col);
    else joist(a,b,.194,.061,col);
    for(const x of [-1.74,-.82,-.07,.575])if(x>left+.075&&x<r-.086&&j%3!==0)
      pin(p(x,y,-.133),.013,.031);
  }

  // A fragmentary fan of old blue glass. Build each piece from the
  // surviving rim inwards. Missing lobes leave open air above the door.
  const wheel=(r,a,depth=-.138)=>p(-.069+cos(a)*r,5.365+sin(a)*r,depth);
  const count=18;
  for(let i=0;i<count;i++){
    const a=i*TAU/count,b=(i+1)*TAU/count;
    if(i===16||i===17)continue;
    for(const r of [.528,.579]){
      const size=r<.56?.024:.058;
      beam(wheel(r,a),wheel(r,b),size,.071,r<.56?bronze:cinder,r<.56?BRASS:CHAR);
    }
    if(i%3===0){
      const base=wheel(.514,a);
      const tip=wheel(i===15?.363:.142,a);
      tube(base,tip,.023,.016,iron,IRON,5);
      pin(base,.027);
    }
    if(i<5||i===7||i>11&&i<15){
      const A=wheel(.518,a),B=wheel(.518,b),C=wheel(rnd(.207,.48),mix(a,b,.69));
      const col=mul(tint(i%2?0x486679:0x583341),rnd(.72,1.29));
      for(const v of [A,C,B])V(v,norm([0,.135,-1]),v[0],v[1],col,GLASS);
      tube(A,C,.009,.003,pewter,IRON,3);
    }
  }
  for(let i=0;i<5;i++){
    const a=i*PI/3;
    const points=[];
    for(let k=0;k<=8;k++){
      const t=k/8;
      points.push(wheel(.155+.244*sin(t*PI),a+t*PI/3));
    }
    wire(points,.013,bronze,BRASS,4);
  }
  const inner=Array.from({length:13},(_,j)=>wheel(.149,j*TAU/12));
  wire(inner,.019,iron,IRON,5);
  for(let j=0;j<4;j++){
    const a=PI*(.25+j*.5);
    joist(wheel(.561,a,-.087),wheel(.854,a,-.051),.072,.082);
  }
  // The bent iron has dragged a length of loose chain into the opening.
  function chain(root,count){
    for(let i=0;i<count;i++){
      const links=[];
      for(let j=0;j<=8;j++){
        const a=j*PI/4,t=.027*cos(a);
        links.push(add(root,[i%2?t:0,.051*sin(a)-i*.081,i%2?0:t]));
      }
      wire(links,.008,iron,IRON,4);
    }
  }
  const anchor=p(.983,5.706,-.086);
  pin(anchor,.029,.079);
  chain(at(anchor,Z,-.054),13);
  chain(plane(.061,-.07),6);
  // Warm pinpricks in the char are the remaining iron nails catching
  // the yard light. The ridge ornament is badly bent but still attached.
  const foot=at(peak,Y,-.188),end=add(peak,[-.27,.512,.051]);
  tube(foot,end,.032,.017,iron,IRON,7,true);
  for(const t of [.34,.7,.911]){
    const pt=lerp(foot,end,t);
    tube(at(pt,Y,-.022),at(pt,Y,.022),.056,.046,bronze,BRASS,7,true);
  }
  for(const s of [-1,1]){
    const v=lerp(foot,end,.646);
    wire([v,add(v,[s*.194,.051,0]),add(v,[s*.247,.167,.018]),
      add(v,[s*.184,.231,.031])],.019,iron,IRON,5);
  }
  tube(end,add(end,[-.048,.108,0]),.039,0,pewter,IRON,6);
}

function ruin(){
  aside(61349,burntGable);
  aside(7032,ruinWalk);
  aside(5637,()=>ruinRail(-4.97,-11.46,-1));
  aside(5638,()=>ruinRail(-.38,-11.58,1));
  const soot=tint(0x231f1c),charcoal=tint(0x1a1715),ember=tint(0x3a2b22),stone=tint(0x5d5850),iron=tint(0x2a2725);
  const charred=k=>mul(pick([soot,charcoal,soot,ember]),k);
  // Rubble footing on all four sides, three courses, the top one blackened, stones gone.
  for(let j=0;j<3;j++){
    const tone=()=>j===2?mul(stone,rnd(.25,.55)):mul(stone,rnd(.5,1.25));
    for(let x=-3.56;x<3.46;){
      const w=min(3.57-x,rnd(.32,.75));
      if(rnd()>.06||j<2)box(x+w*.5,.11+.21*j,-5.69,w-.012,.21,rnd(.09,.21),tone(),ROCK);
      if(rnd()>.14||j<1)box(x+w*.5,.11+.21*j,-.02,w-.012,.21,rnd(.09,.21),tone(),ROCK);
      x+=w;
    }
    for(const s of [-1,1])for(let z=-5.7;z<-.04;){
      const w=min(-z,rnd(.27,.83));
      if(rnd()>.08||j<2)box(3.5*s,.1+.21*j,z+w/2,rnd(.1,.2),.205,w-.015,tone(),ROCK);
      z+=w;
    }
  }
  box(0,.3,-2.86,6.9,.56,5.5,mul(stone,.16),ROCK);
  aside(512,()=>{
    box(0,.69,-5.62,6.91,.222,.15,charcoal,CHAR);
    for(const x of [-3.39,3.39])beam([x,.69,-5.56],[x,.69,-.09],.222,.16,soot,CHAR);
  });
  // The floor: charred planks, burned through in three places and sagging into the holes.
  const holes=[[.7,-2.9,1.7,1.3],[-1.9,-1.3,1,.8],[1.9,-4.9,.7,.6]];
  const hole=(x,z)=>holes.reduce((m,[hx,hz,rx,rz])=>min(m,hypot((x-hx)/rx,(z-hz)/rz)),9);
  const pw=6.56/33;
  for(let i=0;i<33;i++){
    const x=-3.28+pw*(i+.5);
    for(let z=-5.57;z<-.31;){
      const l=min(-.31-z,rnd(.4,1.3)),mid=z+l/2,h=hole(x,mid);
      if(h>1.08)block([x,.74,mid],[0,0,l-.01],[pw-.008,0,0],[0,.05,0],charred(rnd(.6,1.2)),CHAR);
      else if(h>.75){
        // A board hanging into the hole from its unburned end.
        const drop=(1.08-h)*1.6;
        beam([x,.74,z],[x,.74-drop,z+l],pw-.01,.045,charred(.8),CHAR);
      }
      z+=l;
    }
  }
  // Joists showing in the holes.
  for(let z=-5.3;z<-.4;z+=.6)if(rnd()<.8)box(0,.62,z,6.7,.16,.1,charred(.9),CHAR);
  // The back wall: charred studs and what is left of the clapboards, ragged along the top.
  const supports=[];
  const top=x=>abs(x+2.3)<.9?3.35+rnd(0,.25):2.1+1.3*farNoise(x*.9+4,1.7)+rnd(-.15,.15);
  for(const x of [-3.36,-2.94,-1.66,-1.08,-.48,.12,.72,1.32,1.92,2.52,3.1,3.36]){
    const h=top(x);
    const stem=x===1.32?.7:h;
    box(x,.8+stem/2,-5.62,.1,stem,.14,charred(rnd(.7,1.1)),CHAR);
    supports.push([[x,.8,-5.62],[x,.8+stem,-5.62]]);
    if(x===1.32)aside(707,()=>box(x,(3.48+h)*.5,-5.62,.1,h-1.88,.14,charcoal,CHAR));
  }
  // The doorway's frame: jambs and header, charred, just outside the opening.
  box(-2.9,1.92,-5.7,.1,2.3,.16,charred(1),CHAR);
  box(-1.7,1.92,-5.7,.1,2.3,.16,charred(1),CHAR);
  box(-2.3,3.03,-5.7,1.34,.12,.16,charred(1.1),CHAR);
  aside(34704,()=>{
    // The relic hangs by its ears from the scorched lintel. Two broken
    // straps curl down the jambs, stopping short of the opening.
    box(-2.3,3.2,-5.746,1.33,.24,.126,charcoal,CHAR);
    for(const s of [-1,1]){
      const x=-2.3+s*.6;
      box(x,2.81,-5.792,.076,.61,.025,iron,IRON);
      beam([x,3.063,-5.797],[-2.3+s*.36,3.21,-5.819],.035,.025,iron,IRON);
      for(const [a,b] of [[x,2.93],[x,2.56],[-2.3+s*.36,3.21]])
        tube([a,b,-5.795],[a,b,-5.841],.018,.013,agedGold,BRASS,6,true);
    }
    votive([-2.3,3.21,-5.83],.72,[.045,.215,.27],true,-1);
  });
  box(-2.3,3.11,-5.62,1.5,.06,.1,charred(.8),CHAR);
  for(let j=0;j<16;j++){
    const y=.81+j*.196;
    for(let x=-3.44;x<3.44;){
      const w=min(3.44-x,rnd(1.1,3.2)),mid=x+w/2;
      const inDoor=y+.1>.8&&y-.1<3.1&&x<-1.64&&x+w>-2.96;
      if(inDoor){
        // Cut at the frame rather than lost.
        const end=j>=4&&j<=9?min(x+w,.78):x+w;
        for(const [a,b] of [[x,min(x+w,-2.96)],[max(x,-1.64),end]])
          if(b-a>.05&&y<top((a+b)/2))block([(a+b)/2,y,-5.735],[b-a-.006,rnd(-.012,.012),0],[0,.21,.035],[0,.012,-.09],charred(rnd(.8,1.1)),CHAR);
      } else if(y<top(mid)-.1&&rnd()>.07){
        // Preserve the grain and neighbours' random choices even on a
        // course interrupted by the broken window.
        const rake=rnd(-.02,.02),paint=charred(rnd(.8,1.1));
        const gap=j>=4&&j<=9&&x<1.86&&x+w>.78;
        const board=(a,b)=>{
          if(b-a<.03)return;
          block([(a+b)/2,y+rake*((a+b)/2-mid)/w,-5.735],[b-a-.006,rake*(b-a)/w,0],[0,.21,.035],[0,.012,-.09],paint,CHAR);
        };
        if(gap||w<.03){
          if(gap)aside(3294+j*17+floor(x*3),()=>{board(x,.78);board(1.86,x+w)});
          skip(2); // One course used two offsets before it was split.
        }else board(x,x+w);
      }
      x+=w;
    }
  }
  // A burned-out sash. Fragments remain bedded in the lower and side
  // rebates, with one leaded diamond still hanging from the lintel.
  aside(3294,()=>{
    const frame=tint(0x39302a),lead=tint(0x69625b),pane=tint(0x8299a3);
    box(1.32,1.498,-5.735,1.41,.096,.32,frame,CHAR);
    box(1.32,2.684,-5.719,1.36,.126,.23,frame,CHAR);
    for(const x of [.757,1.883]){
      post(x,2.085,-5.738,.08,1.13,.165,soot,CHAR);
      post(x,2.085,-5.837,.026,1.17,.02,lead,IRON);
      for(const y of [1.647,2.527])
        tube([x,y,-5.841],[x,y,-5.861],.016,.011,lead,IRON,5,true);
    }
    for(const s of [-1,1]){
      const p=[1.32,2.619,-5.759],q=[1.32+s*.242,2.365,-5.759];
      wire([p,q,[1.32,2.107,-5.759]],.014,lead,IRON,4);
      tube(q,[1.32+s*.52,2.61,-5.759],.012,.012,iron,IRON,4);
    }
    for(let i=0;i<12;i++){
      const x=.8+i*.087;
      const a=[x,1.54,-5.766],b=[x+.085,1.54,-5.766],c=[x+rnd(.01,.083),1.55+rnd(.021,.09)+.286*abs(x-1.32),-5.766];
      const color=mul(pane,rnd(.35,.85));
      for(const p of [a,c,b])V(p,[0,0,-1],p[0],p[1],color,GLASS);
      tube(c,b,.004,.003,lead,IRON,3);
    }
    // Blackened braces, cut nails and corroded straps across the boards.
    for(const [x0,x1,y] of [[-1.54,-.48,2.8],[3.24,1.92,2.83]]){
      const a=[x0,.78,-5.852],b=[x1,y,-5.817];
      beam(a,b,.105,.073,frame,CHAR);
      for(const t of [.08,.14,.73,.92]){
        const p=lerp(a,b,t);
        tube(p,at(p,Z,-.055),.018,.013,lead,IRON,6,true);
      }
      beam([x0,.84,-5.69],[x0,.84,-6.06],.16,.11,frame,CHAR);
      beam(b,at(b,Z,.2),.082,.066,frame,CHAR);
    }
    for(let j=0;j<3;j++){
      const z=-6.22-.34*j;
      for(const s of [-1,1]){
        const x=-2.3+s*.568;
        box(x,.6-j*.2,z,.039,.005,.245,mul(iron,.67),IRON);
        for(const side of [-1,1])tube([x,.6-j*.2,z+.091*side],[x,.61-j*.2,z+.091*side],.009,.007,agedGold,BRASS,6,true);
      }
    }
  });
  // The stone sill and landing outside the doorway, and three steps down to the yard.
  box(-2.3,.7,-5.87,1.4,.2,.36,mul(stone,.8),SLATE);
  for(let s=1;s<=3;s++){
    const y=.8-s*.2,z=-6.05-(s-.5)*.34;
    box(-2.3+rnd(-.02,.02),y/2,z,1.36-s*.02,y,.34,mul(stone,rnd(.7,1.1)),SLATE);
  }
  for(const x of [-3.06,-1.54]){
    box(x,.45,-6.4,.16,.9,1.4,mul(stone,.55),ROCK);
    box(x,.92,-6.4,.2,.06,1.44,mul(stone,.7),SLATE);
  }
  aside(1066,()=>{
    // Dead altar lights, their wax hardened over the edges of the steps.
    for(const s of [-1,1]){
      const x=-2.3+s*.76,wax=tint(0xb4a492);
      for(const [z,h] of [[-6.89,.065],[-6.76,s>0?.15:.031]]){
        lathe([x,.95,z],[[.075,0],[.071,.009],[.036,.018],[.032,h],[.018,h-.008],[0,h-.009]],8,wax,PLASTER);
        tube([x,.95+h-.01,z],[x+.004,.95+h+.011,z],.003,.002,charcoal,CHAR,4);
      }
      for(let i=0;i<3;i++){
        const z=-6.91+.048*i;
        tube([x,.957,z],[x+s*.1,.954,z],.022,.015,wax,PLASTER,5);
        tube([x+s*.101,.954,z],[x+s*.101,.91-rnd(0,.12),z],.015,.004,wax,PLASTER,5);
      }
      // Small flakes of spalled stone and charcoal stay clear of the tread.
      for(let i=0;i<22;i++){
        const q=[x+s*rnd(.1,.6),.005,rnd(-7.44,-5.82)],r=rnd(.019,.095);
        lump(q,[r,r*.49,r*.8],i%3?charred(.95):mul(stone,.82),i%3?CHAR:ROCK,5,2,.22);
      }
    }
    for(let j=0;j<=3;j++){
      const y=.8-j*.2,z=-6.05-j*.34;
      box(-2.3,y-.028,z-.012,1.344-j*.02,.048,.041,mul(stone,.72),SLATE);
    }
    // A broken cart wheel propped against the footing. The rim's lowest
    // point meets the ash and the top rests on the clapboards.
    const hub=[.39,.552,-5.983],axis=norm([0,-.32,1]),up=cross(axis,X);
    const rim=(a,r)=>add(hub,add(mul(X,r*cos(a)),mul(up,r*sin(a))));
    for(let i=0;i<30;i++){
      if(i===3||i===4)continue;
      const a=i*TAU/30,b=(i+1)*TAU/30;
      beam(rim(a,.55),rim(b,.55),.067,.058,ember,CHAR);
      beam(rim(a,.58),rim(b,.58),.018,.064,iron,IRON);
      if(!(i%3))tube(rim(a,.068),rim(a,.546),.021,.015,ember,CHAR,5,true);
    }
    // The one snapped spoke is still in its socket.
    tube(rim(TAU/10,.068),rim(TAU/10,.216),.021,.014,ember,CHAR,5,true);
    tube(at(hub,axis,-.11),at(hub,axis,.09),.102,.079,soot,CHAR,10,true);
    tube(at(hub,axis,-.12),at(hub,axis,-.074),.106,.106,iron,IRON,10,true);
    tube(at(hub,axis,-.126),at(hub,axis,-.12),.055,.055,ember,CHAR,8,true);
    for(let i=0;i<44;i++){
      const x=rnd(-.32,3.47),z=rnd(-6.64,-5.88),r=rnd(.025,.108);
      if(abs(x-.39)<.6&&z>-6.23)continue;
      lump([x,farGround(x,z),z],[r,r*.57,r*.85],i%3?charred(.98):stone,i%3?CHAR:ROCK,5,2,.27);
    }
  });
  farWall(-.18,-5.99,.96,-5.99,.34,0,1.13);
  farFloor((x,z)=>{
    if(x<-3.04||x>-1.56||z>-5.69||z<-7.07)return null;
    if(z>-6.05)return .8;
    return .8-.2*Math.ceil((-6.05-z)/.34);
  },[-3.1,-1.5,-7.1,-5.6]);
  // Side walls: stubs of studs, a few leaning, and the lowest boards.
  for(const s of [-1,1])for(let z=-5.4;z<-.2;z+=.6){
    const h=s<0?rnd(.6,2.8):rnd(.2,1.3),lean=rnd()<.25?rnd(-.4,.4):0;
    const stud=[[3.39*s,.8,z],[3.39*s+lean*s*.5,.8+h,z+lean]];
    supports.push(stud);
    beam(...stud,.12,.1,charred(rnd(.7,1.1)),CHAR);
    for(let j=0;j<floor(h/.4);j++)if(rnd()<.55)box(3.45*s,.9+j*.2,z+.3,.035,.2,rnd(.5,.62),charred(rnd(.6,1)),CHAR);
  }
  // Recessed mortar closes the daylight between courses. Keep the throat
  // hollow below the lintel, and step the shoulder in at the old roofline.
  const cx=2.595,cz=-3.568;
  aside(8917,()=>{
    const grout=mul(stone,.32),clay=tint(0x774738);
    box(cx,3.32,cz,.985,2.98,1.068,grout,ROCK);
    box(cx,6.05,cz,.758,2.61,.871,grout,ROCK);
    box(cx+.44,1.33,cz,.12,1.11,1.045,grout,ROCK);
    for(const s of [-1,1])box(cx,1.33,cz+s*.472,.994,1.11,.105,grout,ROCK);
    for(const [y,w,h] of [[1.895,1.21,.091],[4.731,1.24,.13],[4.849,1.12,.11],
            [4.936,1.027,.068],[6.979,1,.071],[7.19,1.016,.122],[7.299,1.116,.101],[7.389,1.16,.081]]){
      box(cx,y,cz,w,h,w+.063,mul(stone,rnd(.54,.93)),SLATE);
    }
    for(const s of [-1,1]){
      const z=cz+s*.273,h=s<0?.681:.523,foot=[cx,7.409,z];
      lathe(foot,[[.24,0],[.241,.085],[.197,.107],[.17,.16],[.152,h-.098],
        [.192,h-.076],[.192,h-.017],[.183,h],[.118,h],[.118,h-.14]],12,
        mul(clay,s<0?.89:.61),ROCK);
      lathe(foot,[[.12,h-.139],[0,h-.139]],12,charcoal,ROCK);
      lathe(foot,[[.166,h-.164],[.176,h-.159],[.176,h-.142],[.163,h-.14]],12,iron,IRON);
    }
    // A broken iron tie left by the rafters.
    for(const s of [-1,1]){
      box(cx,4.24,cz+s*.616,1.196,.115,.036,iron,IRON);
      box(cx+s*.58,4.24,cz,.037,.115,1.25,iron,IRON);
      for(const d of [-.45,.45]){
        tube([cx+d,4.24,cz+s*.629],[cx+d,4.24,cz+s*.659],.032,.026,grout,IRON,6,true);
      }
    }
    beam([cx-.579,4.26,cz-.572],[cx-.89,3.83,cz-.96],.062,.027,iron,IRON);
  });
  for(let y=0;y<7.3;){
    const h=rnd(.14,.2),w=y<4.8?.98:.76,d=y<4.8?1.04:.85;
    for(const [ox,oz,a,b] of [[0,-d/2,w,.16],[0,d/2,w,.16],[-w/2,0,.16,d],[w/2,0,.16,d]]){
      // The hearth's mouth faces the room, toward -x.
      if(ox<0&&y>.8&&y<1.75)continue;
      const c=mul(pick([tint(0x6a574b),tint(0x554b40),tint(0x7b604f)]),rnd(.35,.8)*(y>6?.6:1));
      box(cx+ox,y+h/2,cz+oz,a+rnd(-.02,.02),h-.012,b+rnd(-.02,.02),c,ROCK);
    }
    y+=h;
  }
  box(cx,.85,cz,.98,.1,1.04,mul(stone,.3),ROCK);
  box(cx-.4,1.82,cz,.2,.1,1.04,mul(stone,.4),ROCK);
  box(cx,7.36,cz,.9,.12,.95,soot,ROCK);
  tube([cx,1.1,cz+.3],[cx-.42,1.1,cz+.3],.012,.012,iron,IRON,4);
  tube([cx-.42,1.1,cz+.3],[cx-.42,.86,cz+.3],.01,.01,iron,IRON,4);
  lathe([cx-.3,.86,cz-.1],[[.0,0],[.11,.02],[.14,.1],[.12,.18],[.07,.2]],9,iron);
  // Split crowns on the broken uprights, with the pale heartwood just showing.
  aside(1736,()=>{
    for(const [,p] of supports)for(let i=0;i<3;i++){
      const q=add(p,[rnd(-.023,.023),-.023,rnd(-.03,.03)]);
      tube(q,add(q,[rnd(-.043,.043),rnd(.06,.29),rnd(-.04,.04)]),.028,.003,i?soot:mul(ember,1.6),CHAR,4);
    }
  });
  // Catch the ridge on the chimney and let each loose rafter come to
  // rest against the nearest surviving timber, never out in the yard.
  const ridge=[[-3.2,.85,-1.2],[2.2,2.9,cz-.52]];
  supports.push(ridge);
  const support=q=>{
    let best=Infinity,point;
    for(const [a,b] of supports){
      const d=sub(b,a),t=clamp(dot(sub(q,a),d)/dot(d,d),.24,1);
      const p=at(a,d,t),l=hypot(...sub(q,p));
      if(l<best){best=l;point=p}
    }
    return point;
  };
  for(let i=0;i<9;i++){
    const x=rnd(-3,3),z=rnd(-5.2,-.6),a=rnd(0,TAU),l=rnd(1.8,4.2);
    const foot=[x,(hole(x,z)<1?.62:.8)+rnd(0,.015),z];
    beam(foot,support([x+cos(a)*l*.8,.8+rnd(.6,2.4),z+sin(a)*l*.5]),.11,.16,charred(rnd(.7,1)),CHAR);
  }
  beam(...ridge,.16,.2,charred(1),CHAR);
  // What the fire left inside: an iron bedstead, a table's bones, a pot in the hearth.
  // Keep the bedstead clear of the doorway, including its two end rails.
  const bed=[-1.02,.765,-4.53];
  for(const dx of [-.45,.45])for(const dz of [-.95,.95])
    tube(add(bed,[dx,0,dz]),add(bed,[dx,dz<0?1.1:.8,dz]),.018,.016,iron,IRON,5);
  for(const dz of [-.95,.95])for(const y of [.35,.7,dz<0?1.05:.75])tube(add(bed,[-.45,y,dz]),add(bed,[.45,y,dz]),.012,.012,iron,IRON,4);
  for(const dx of [-.45,.45])tube(add(bed,[dx,.35,-.95]),add(bed,[dx,.3,.95]),.015,.015,iron,IRON,4);
  for(let i=0;i<7;i++){
    const z=-.7+i*.24,y=mix(.35,.3,(z+.95)/1.9);
    tube(add(bed,[-.45,y,z]),add(bed,[.45,y,z]),.005,.005,iron,IRON,3);
  }
  beam([-.6,.8,-2.2],[.2,1.5,-2.6],.07,.07,charred(.8),CHAR);
  beam([.4,.8,-1.8],[.2,1.5,-2.6],.07,.07,charred(.8),CHAR);
  block([.1,1.1,-2.4],[1.1,.45,0],[0,0,.7],[-.05,.04,0],charred(.9),CHAR);
  // The front wall and porch are down: a heap of boards and beams, and stubs of posts.
  aside(901,()=>{
    for(const z of [.18,1.78])box(0,.55,z,6.94,.12,.15,charcoal,CHAR);
  });
  for(let i=0;i<28;i++){
    const x=rnd(-3.2,3.2),z=rnd()<.5?.18:1.78,a=rnd(-.5,.5)+(rnd()<.5?0:PI/2),l=rnd(.8,2.6);
    const across=rnd()<.21,dx=cos(a)*l*(x>0?-1:1),fall=clamp(abs(sin(a)*l)+rnd(-.2,.2),.45,1.32);
    const w=rnd(.08,.18),h=rnd(.03,.12),foot=across?1.96-z:z+(z<1?fall:-fall);
    beam([x,.6+h/2,z],[x+dx,(across?.6:0)+h/2,foot],h,w,charred(rnd(.6,1.1)),CHAR);
  }
  for(const x of [-3.39,-1.2,1.2,3.39])for(const z of [.18,1.78]){
    box(x,.25,z,.39,.51,.41,mul(stone,.5),ROCK);
    if(rnd()<.7)beam([x,.5,z],[x+rnd(-.1,.1),.5+rnd(.3,1.6),z+rnd(-.1,.1)],.14,.14,charred(1),CHAR);
  }
  // Clinker and charcoal over the floor.
  for(let i=0;i<40;i++){
    const x=rnd(-3.4,3.4),z=rnd(-5.4,-.4);
    lump([x,hole(x,z)<1.08?.59:.765,z],[rnd(.05,.18),rnd(.03,.08),rnd(.05,.18)],charred(rnd(.5,1)),CHAR,6,3,.2);
  }
  // Where nobody may go: the ruin, the heap where the porch stood, the steps' cheeks.
  farBox(-3.75,3.75,-5.72,.3,-1,8);
  farBox(-3.75,3.75,.3,2.3,-1,2);
  farWall(-3.06,-5.72,-3.06,-7.1,.18,-1,1.2);
  farWall(-1.54,-5.72,-1.54,-7.1,.18,-1,1.2);
  // The yard behind: a burned woodpile, a chopping block with its axe, an iron pail.
  const stackBase=farGround(-5.16,-8);
  for(let r=0;r<4;r++)for(let i=0;i<9-r;i++){
    const x=-6.2+i*.26+r*.13,y=stackBase+.12+r*.191;
    const end=[x+rnd(-.025,.025),y,-8.6];
    tube([x,y,-7.4],end,.119,.119,charred(rnd(.6,1)),CHAR,8,true);
    aside(712+r*21+i,()=>{
      const cut=add(end,[0,0,-.003]);
      tube(end,cut,.091,.092,mul(ember,rnd(1.26,2.36)),WOOD,8,true);
      const f=rnd(0,TAU);
      tube(add(cut,[.096*cos(f),.096*sin(f),-.002]),add(cut,[.02*cos(f+.4),.02*sin(f+.4),-.002]),.008,.002,soot,CHAR,3);
    });
  }
  aside(912,()=>{
    const eave=z=>stackBase+1.155+.255*(z+8.47),pitch=[0,.255,1];
    const boards=tint(0x544339),ends=[-6.41,-3.91],rows=[-8.47,-7.52];
    for(const z of rows){
      const top=eave(z)-.05,low=stackBase-.135;
      box(-5.16,stackBase-.037,z,2.64,.123,.128,soot,CHAR);
      box(-5.16,top,z,2.72,.104,.119,boards,CHAR);
      for(const x of ends){
        post(x,(top+low)/2,z,.09,top-low,.094,ember,CHAR);
        beam([x,top-.194,z],[x,top-.013,z+(z===rows[0]?.29:-.29)],.053,.061,ember,CHAR);
        box(x,top-.088,z,.105,.06,.111,iron,IRON);
      }
    }
    for(const x of ends){
      block([x,eave(-8)-.051,-8],mul(pitch,1.55),[.112,0,0],[0,.103,0],boards,CHAR);
      for(const z of [-8.69,-7.31])
        tube([x,eave(z),z],[x,eave(z)+.079,z],.016,.014,iron,IRON,6,true);
    }
    // The broken planks still rest on at least one crossbeam. Soot and
    // the few pale streaks along the grain share the same roof pitch.
    for(let i=0;i<16;i++){
      const x=-6.48+i*.176,z0=i===3?-7.86:i===10?-8.335:rnd(-8.804,-8.729);
      const z1=i===7?-8.12:rnd(-7.27,-7.188);
      const o=(start,end,h)=>[x,eave((start+end)*.5)+h,(start+end)*.5];
      block(o(z0,z1,.027),mul(pitch,z1-z0),[.17,0,0],[0,.056,0],
        i%4?mul(boards,rnd(.71,1.12)):soot,CHAR);
      for(const z of rows)if(z>z0&&z<z1)
        tube([x,eave(z)+.049,z],[x,eave(z)+.063,z],.01,.009,iron,IRON,5,true);
      if(i===3||i===7||i===10)for(let j=0;j<4;j++){
        const start=i===7?z1:z0,p=[x-.063+.042*j,eave(start)+.026,start];
        tube(p,at(p,pitch,(i===7?1:-1)*rnd(.04,.21)),.026,0,j%2?boards:soot,CHAR,4);
      }
      if(i%3===1){
        const end=mix(z0,z1,.67);
        block(o(z0,end,.06),mul(pitch,end-z0),[.049,0,0],[0,.012,0],mul(stone,1.52),ROCK);
      }
    }
    for(const x of ends){
      const y=eave(-8.47);
      box(x,y-.092,-8.551,.078,.26,.026,iron,IRON);
      for(const h of [-.18,.008])
        tube([x,y+h,-8.556],[x,y+h,-8.58],.015,.013,mul(agedGold,.53),BRASS,5,true);
    }
  });
  farBox(-6.565,-3.755,-8.805,-7.185,stackBase-.2,stackBase+1.56);
  tube([4.2,-.1,-8.4],[4.2,.48,-8.4],.3,.27,charred(1.1),CHAR,9,true);
  beam([4.2,.48,-8.4],[4.75,1.05,-8.15],.06,.04,tint(0x4a3a2c),WOOD);
  box(4.62,.75,-8.2,.06,.22,.24,tint(0x6b6f74),IRON);
  farPillar(4.2,-8.4,.32);
  const pail=[5.1,farGround(5.1,-7.6)-.009,-7.6];
  lathe(pail,[[.0,0],[.13,0],[.15,.28],[.17,.3],[.146,.3],[.12,.018],[0,.018]],10,tint(0x3a3c3e));
  aside(149,()=>{
    lathe(pail,[[.134,.15],[0,.15]],10,tint(0x505867),ICE);
    const bail=i=>add(pail,[.154*cos(PI*i/9),.265+.146*sin(PI*i/9),.072*sin(PI*i/9)]);
    for(let i=0;i<9;i++)tube(bail(i),bail(i+1),.007,.007,iron,IRON,4);
  });
}

// Keep hard forms apart while scattering the country. Large stones can span
// several bins. Test a fallen trunk along its whole length, not only its centre.
function countrySpacing(){
  const bins=new Map();
  function reserve(x,z,r){
    const item={x,z,r};
    for(let i=floor((x-r)/4);i<=floor((x+r)/4);i++)
      for(let j=floor((z-r)/4);j<=floor((z+r)/4);j++){
        const k=i+256*j;
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push(item);
      }
  }
  function clear(x,z,r){
    for(let i=floor((x-r)/4);i<=floor((x+r)/4);i++)
      for(let j=floor((z-r)/4);j<=floor((z+r)/4);j++){
        const items=bins.get(i+256*j);
        if(items)for(const p of items)if((p.x-x)**2+(p.z-z)**2<(p.r+r)**2)return false;
      }
    return true;
  }
  return {clear,reserve};
}

// Pale stems and spent seed cups mark the edge of the long paths.
// They use the nearby chunk's mesh, with no extra kit or draw call.
// Each stem starts below the sampled triangle, even on sloping ground.
function frostPods(x,z,scale){
  const base=[x,farGround(x,z)-.042,z];
  const leaf=tint(0x958067),bone=tint(0xc4bca3),stem=tint(0x63584e);
  const spin=rnd(0,TAU),height=rnd(.425,.646)*scale;
  for(let k=0;k<3;k++){
    const a=spin+k*TAU/3,u=dir(a),d=dir(a+PI*.5);
    const b=at(base,u,.09*scale);
    b[1]=farGround(b[0],b[2])-.033;
    const h=height*(1.-k*.167),end=at(at(b,Y,h),u,rnd(.046,.218));
    const mid=at(lerp(b,end,.69),u,-.041);
    tube(b,mid,.008,.006,stem,BARK,3);
    tube(mid,end,.006,.003,stem,BARK,3);
    for(const s of [-1,1]){
      const foot=lerp(b,mid,s<0?.47:.69);
      const rib=at(at(foot,d,s*.086*scale),Y,.082*scale);
      const tip=at(at(foot,d,s*.152*scale),Y,.027*scale);
      const n=norm(at(Y,u,.65));
      for(const j of [-1,1]){
        const v=at(at(rib,u,.028*j*scale),Y,-.017*scale);
        for(const q of [foot,rib,v,v,rib,tip])
          V(q,n,0,q===tip?1:.43,j>0?leaf:stem,GRASS);
      }
    }
    const foot=at(end,Y,-.018),tip=at(end,Y,.064*scale);
    for(let j=0;j<5;j++){
      const angle=a+j*TAU/5;
      const rim=(ang,h)=>at(at(end,dir(ang),.035*scale),Y,h*scale);
      const root=at(foot,dir(angle),.012);
      const high=rim(angle,.034),low=rim(angle+1.14,.014);
      const n=dir(angle+.626,.14);
      for(const q of [root,high,low,low,tip,high])
        V(q,norm(n),0,q===root?.25:1,q===root?leaf:bone,GRASS);
    }
  }
}

function roadsideDrifts(clear,reserve){
  for(const name of ['mere','village','wood','halt','shore']){
    const road=farTracks[name];
    for(let i=3;i<road.length-2;i+=4){
      const [x,z]=road[i],prev=road[i-1],next=road[i+1];
      const u=norm([next[0]-prev[0],0,next[1]-prev[1]]);
      const d=mul(cross(u,Y),rnd()<.5?-1:1);
      const center=at([x,0,z],d,rnd(1.22,1.81));
      const [cx,,cz]=center;
      if(farOpen(cx,cz)>.32||!clear(cx,cz,.58)||farNormal(cx,cz)[1]<.89)continue;
      reserve(cx,cz,.47);
      for(let k=0;k<3;k++){
        const pt=at(at(center,u,(k-1)*.327),d,rnd(-.124,.124));
        frostPods(pt[0],pt[2],rnd(.53,1.28));
      }
      // A small fan of loose shale just downhill from each clump.
      for(let j=0;j<7;j++){
        const q=at(at(center,d,rnd(-.381,.304)),u,rnd(-.64,.61));
        const r=rnd(.043,.143);
        const edge=(x,z)=>{
          const a=at(at(q,u,x*r),d,z*r);
          a[1]=farGround(a[0],a[2])-.008;
          return a;
        };
        const peak=edge(.08,.11);
        peak[1]+=r*.39;
        const rim=[edge(-1,0),edge(-.27,.58),edge(.68,.64),edge(.88,-.21),edge(.073,-.58)];
        const c=mul(tint(0x72695e),rnd(.54,1.26));
        for(let i=0;i<rim.length;i++){
          const a=rim[i],b=rim[(i+1)%rim.length];
          const n=norm(cross(sub(a,peak),sub(b,peak)));
          const faceNormal=n[1]<0?mul(n,-1):n;
          for(const p of [a,b,peak])V(p,faceNormal,p[0],p[2],p===peak?c:mul(c,.51),ROCK);
        }
      }
    }
  }
}

// A set of wayside shrines. Each carries a different miniature of
// what lies ahead. The short wall behind it crumbles down the bank.
// Reserve the whole footprint before the country scatters trees or stone.
const vigilSites=[
  ['mere',8,-1,'sail'],
  ['village',8,1,'belfry'],
  ['wood',20,-1,'bough'],
  ['halt',18,1,'wheel']
];
function vigilFrame(path,index,side){
  const t=farTracks[path],a=t[index-1],b=t[index+1];
  const road=norm([b[0]-a[0],0,b[1]-a[1]]);
  const out=mul(cross(road,Y),side);
  const [px,pz]=t[index];
  const x=px+out[0]*3.79,z=pz+out[2]*3.79;
  const o=[x,farGround(x,z),z];
  const front=norm(at(mul(out,-1),road,-.46)),across=cross(Y,front);
  const point=(u,h,d=0)=>at(at(at(o,across,u),Y,h),front,d);
  return {point,o,front,across};
}

function waysideVigil(site,clear,reserve){
  const [path,index,side,sign]=site;
  const {point:p,o,front:n,across:u}=vigilFrame(path,index,side);
  const stone=tint(0x746b62),mortar=tint(0x504b47),slate=tint(0x4a4646);
  const iron=tint(0x322d30),gilt=tint(0xba8c52);
  const glow=sign==='sail'||sign==='bough'?[.078,.227,.294]:[.46,.122,.026];
  const rock=(pt,w,h,d,c,m=ROCK)=>block(pt,mul(u,w),mul(Y,h),mul(n,d),c,m);
  const nail=(a,r=.019,c=gilt)=>tube(a,at(a,n,r*.86),r,r*.68,c,BRASS,6,true);
  if(!clear(o[0],o[2],1.21)||farTrackDistance(o[0],o[2])<2.78)return;
  reserve(o[0],o[2],1.158);
  farPillar(o[0],o[2],.664,o[1]-1,o[1]+3.9);
  // A zinc-lined niche with chamfered, receding lips on a battered base.
  rock(p(0,-.264),1.254,.916,1.035,mortar);
  rock(p(0,.207),1.344,.152,1.126,stone);
  rock(p(0,.343),1.148,.123,.916,mul(stone,.77));
  rock(p(0,.69),.929,.616,.753,mortar);
  for(let j=0;j<4;j++){
    rock(p(0,.472+j*.148),1.02,.14,.807,mul(stone,rnd(.61,.93)));
  }
  rock(p(0,1.033),1.163,.104,.917,slate,SLATE);
  rock(p(0,1.116),1.249,.082,.979,stone);
  rock(p(0,1.21),1.059,.11,.817,mortar);
  rock(p(0,1.811,-.174),.914,1.14,.366,slate,SLATE);
  rock(p(0,1.816,.006),.693,1.126,.062,iron,IRON);
  rock(p(0,2.425,-.02),1.125,.152,.91,stone);
  rock(p(0,2.533,-.02),1.232,.081,.994,slate,SLATE);
  for(const s of [-1,1]){
    const x=.41*s;
    rock(p(x,1.827,.144),.184,1.16,.405,slate);
    for(let j=0;j<5;j++)
      rock(p(x,1.361+.221*j,.116),.218,.212,.513,mul(stone,rnd(.76,1.08)));
    const post=p(x,1.264,.413);
    lathe(post,[[.109,0],[.106,.089],[.074,.118],[.063,.193],
      [.056,.881],[.079,.967],[.112,1],[.109,1.108]],7,mortar,ROCK);
    for(const h of [.169,.898])
      tube(at(post,Y,h),at(post,Y,h+.029),.079,.079,gilt,BRASS,7,true);
    // A pair of horns sweeps up from the columns to meet above the recess.
    const arch=[p(.377*s,1.98,.427),p(.311*s,2.116,.431),
      p(.16*s,2.278,.434),p(0,2.357,.434)];
    for(let j=1;j<arch.length;j++)beam(arch[j-1],arch[j],.068,.08,mortar,ROCK,Y);
    wire(arch.map(v=>at(v,n,.047)),.013,gilt,BRASS,4);
    for(const v of arch.slice(0,-1))nail(at(v,n,.044),.024);
  }
  // Copper cap with swept hips. Keep the narrow rim proud of the slab.
  const cap=[[.663,.549,2.561],[.651,.541,2.622],[.44,.326,2.817],
    [.217,.169,3.114],[.132,.129,3.31]];
  for(let j=1;j<cap.length;j++){
    const corners=([w,d,y])=>[p(w,y,d),p(-w,y,d),p(-w,y,-d),p(w,y,-d)];
    const a=corners(cap[j-1]),b=corners(cap[j]);
    for(let i=0;i<4;i++){
      const k=(i+1)%4,N=norm(cross(sub(b[i],a[i]),sub(a[k],a[i])));
      face(a[i],a[k],b[k],b[i],N,j===1?iron:slate,SLATE,.87,.28);
      tube(a[i],b[i],.024,.024,iron,IRON,5);
    }
  }
  rock(p(0,3.337),.314,.088,.298,mortar);
  const tip=p(0,3.366);
  lathe(tip,[[.116,0],[.082,.076],[.07,.106],[.087,.167],[.065,.219],[0,.359]],8,gilt,BRASS);
  // The bronze device and the coloured border are independent of the
  // arch, so the same stonework can shelter four very different silhouettes.
  const badge=(x,y,d=.232)=>p(x,y+1.794,d);
  const disk=(r,z,col,m)=>tube(badge(0,0,z),badge(0,0,z+.023),r,r,col,m,16,true,PI/16);
  disk(.314,.034,mortar,ROCK);disk(.286,.056,gilt,BRASS);
  disk(.261,.078,iron,IRON);disk(.232,.1,glow,LAMP);
  disk(.207,.122,iron,IRON);
  for(let i=0;i<8;i++){
    const a=TAU*i/8;
    nail(badge(.28*cos(a),.28*sin(a),.077),.014);
  }
  const motif=(x,y)=>badge(x,y,.149);
  // A hairline of enamel catches a trace of the votive glow, including
  // on the two shrines whose faces are turned away from the moon.
  const line=(points,r=.012)=>{
    const ridge=points.map(([a,b])=>motif(a,b));
    wire(ridge,r,gilt,BRASS,4);
    wire(ridge.map(q=>at(q,n,.87*r)),.61*r,mul(glow,.58),LAMP,3);
  };
  if(sign==='sail'){
    line([[-.182,-.063],[-.113,-.127],[.086,-.127],[.173,-.063],[-.182,-.063]],.016);
    line([[-.037,-.064],[-.037,.168],[.119,-.02],[-.037,-.02]]);
    line([[-.046,.117],[-.142,-.017],[-.057,-.017]]);
    for(const d of [-1,1])line([[0,-.153],[.04*d,-.137],[.095*d,-.16]],.007);
  }else if(sign==='belfry'){
    line([[-.072,-.153],[-.072,.044],[0,.174],[.072,.044],[.072,-.153]]);
    line([[-.141,-.127],[-.141,-.04],[-.074,.031]]);
    line([[.141,-.127],[.141,-.04],[.074,.031]]);
    line([[-.162,-.127],[.162,-.127]]);
    line([[-.041,-.115],[-.041,-.066],[0,-.022],[.041,-.066],[.041,-.115]],.009);
    nail(motif(0,.052),.024);
  }else if(sign==='bough'){
    line([[0,-.187],[.015,-.073],[-.039,.032],[.014,.183]],.017);
    line([[-.017,-.004],[-.12,.061],[-.132,.127]]);
    line([[.013,-.089],[.084,-.035],[.118,.077]]);
    for(const d of [-1,1]){
      line([[.087*d,.062],[.141*d,.021],[.177*d,.04]],.008);
      line([[.077*d,-.148],[0,-.115]],.011);
    }
    line([[-.038,.043],[.081,.117]]);
  }else{
    const rim=[];
    for(let j=0;j<=16;j++){
      const a=TAU*j/16;
      rim.push([.163*cos(a),.163*sin(a)]);
      if(j%2)line([[0,0],rim[j]],.009);
    }
    line(rim,.018);nail(motif(0,0),.041);
    for(const d of [-1,1])line([[.095*d,-.116],[.184*d,-.103],[.216*d,-.056]]);
  }
  // Old wax and the ends of mourning ribbons collect on the sill.
  for(let i=0;i<5;i++){
    const foot=p(-.239+.112*i,1.263,rnd(.169,.301));
    const h=rnd(.058,.164);
    tube(foot,at(foot,Y,h),.032,.03,tint(0xe2c69d),CLOTH,7,true);
    const wick=at(foot,Y,h);
    tube(wick,at(wick,Y,.018),.005,.003,iron,CHAR,4);
    if(i===1||i===4)tube(wick,at(at(wick,Y,.059),u,-.009),.013,0,[1.24,.52,.12],LAMP,6);
  }
  for(const d of [-1,1]){
    let last;
    for(let j=0;j<=8;j++){
      const t=j/8,f=.421*d+sin(t*4)*.097*d;
      const w=.049-.019*t;
      const h=1.127-t*(d>0?.574:.311);
      const depth=.505+.026*sin(9*t);
      const next=[p(f-w,h,depth),p(f+w,h,depth+.022)];
      if(j)face(last[0],last[1],next[1],next[0],n,tint(0x651f34),CLOTH);
      else nail(at(p(f,h,depth),n,-.018),.037);
      last=next;
    }
  }
  // A low fieldstone wall, two staggered courses, each block set into
  // the actual hillside. Serve the same ground line to the collision grid.
  for(const s of [-1,1]){
    const wall=at(o,n,-.201);
    const d=norm(at(mul(u,s),n,-.54));
    const length=s===side?6:4;
    const run=[];
    for(let i=0;i<length;i++){
      const a=at(wall,d,.721+i*.711),b=at(a,d,.716),mid=lerp(a,b,.5);
      if(farTrackDistance(mid[0],mid[2])<2.34||(i>0&&!clear(mid[0],mid[2],.44)))break;
      const low=farGround(a[0],a[2]),high=farGround(b[0],b[2]);
      const H=max(.22,.799-i*.117+rnd(-.089,.047));
      a[1]=low;b[1]=high;
      run.push(mid);
      farWall(a[0],a[2],b[0],b[2],.384,min(low,high)-.267,max(low,high)+H);
      const stoneAt=(start,end,y,h,w,c)=>{
        const v=at(lerp(a,b,start),Y,y),z=at(lerp(a,b,end),Y,y);
        block(lerp(v,z,.5),sub(z,v),mul(Y,h),mul(cross(d,Y),w),c,ROCK);
      };
      stoneAt(.007,.993,H*.5-.194,H+.364,.39,mul(stone,rnd(.53,.76)));
      const seam=rnd(.381,.658);
      stoneAt(0,seam-.009,H-.105,.203,.43,mul(stone,rnd(.69,1.09)));
      stoneAt(seam,1,H-.105,.207,.44,mul(stone,rnd(.56,.9)));
      if(i%3!==2)stoneAt(.006,.998,H+.052,.112,.48,slate);
    }
    // Contiguous blocks share their ends. Reserve the run only after
    // fitting it or its first block would exclude its own neighbour.
    for(const mid of run)reserve(mid[0],mid[2],.48);
  }
}

// ---- The country: lamps along the paths, trees wherever the sites leave room, stones,
// brush, fallen wood and frost grass.
function country(){
  const {clear,reserve}=countrySpacing();
  const lampLit=farLampKit(true),lampDark=farLampKit(false);
  const lamps=[];
  const lamp=(x,z,lit=true)=>{
    if(lamps.some(([a,b])=>hypot(a-x,b-z)<9))return;
    lamps.push([x,z]);
    reserve(x,z,.3);
    const turn=rnd(0,TAU);
    farPlace(lit?lampLit:lampDark,x,z,{turn});
    roost(x-.39*cos(turn),farGround(x,z)+2.48,z-.39*sin(turn),-turn,'far',lamps.length%3!==0);
    farPillar(x,z,.12);
    if(lit)farLight([x,farGround(x,z)+2.82,z],[6,3.2,1.4],14);
  };
  lamp(-.85,-6.9);
  // A lamp at each fork and every thirty metres or so along each track, now and then out.
  let count=0;
  for(const t of Object.values(farTracks)){
    let run=0;
    for(let k=1;k<t.length;k++){
      const [ax,az]=t[k-1],[bx,bz]=t[k],l=hypot(bx-ax,bz-az);
      run+=l;
      if(k===1||run>=28||k===t.length-1){
        const s=count%2?1:-1,px=-(bz-az)/l*s*1.6,pz=(bx-ax)/l*s*1.6;
        lamp(bx+px,bz+pz,k===1||k===t.length-1||count%5!==3);
        run=0;count++;
      }
    }
  }
  for(const site of vigilSites)aside(farSeed('vigil/'+site[0]),()=>waysideVigil(site,clear,reserve));
  // Trees: five kinds of dead tree in two tones, scattered on a jittered grid wherever
  // the ground is not kept open, thicker toward the hills and in the low woods.
  const bark=tint(0x3b3631),ash=tint(0x504a44);
  const trees=[
    farTreeKit('crook',bark),farTreeKit('crook',ash),farTreeKit('crook',bark),
    farTreeKit('spar',bark),farTreeKit('spar',ash),farTreeKit('spar',bark),
    farTreeKit('pole',ash),farTreeKit('pole',bark),
    farTreeKit('snag',bark),farTreeKit('snag',ash)
  ];
  const whips=[farTreeKit('whip',bark),farTreeKit('whip',ash)];
  const step=3.4;
  for(let z=-392;z<108;z+=step)for(let x=-248;x<248;x+=step){
    const px=x+rnd(0,step),pz=z+rnd(0,step),choice=rnd(),grow=rnd(),turn=rnd(0,TAU),size=rnd(.75,1.3),lean=[rnd(-.06,.06),rnd(-.06,.06)];
    const open=farOpen(px,pz);
    if(open>.6)continue;
    const track=farTrackDistance(px,pz);
    if(track<3.2)continue;
    const rim=max(smooth(120,190,abs(px)),smooth(-280,-350,pz),smooth(20,70,pz));
    const thick=farFbm(px*.021+5,pz*.021-2,3);
    // Sparse on the meadow round the spire, thick in the low woods and on the hills.
    const meadow=1-smooth(30,70,hypot(px-1,(pz+34)*.8));
    let density=.1+.6*smooth(.38,.68,thick)+.35*rim-.55*meadow-.4*open;
    density*=smooth(3.2,9,track)*.85+.15;
    if(grow>density*.62)continue;
    const whip=choice<.12,kit=whip?whips[floor(choice*16)%2]:trees[floor(choice*997)%trees.length];
    // Fewer, shorter silhouettes on exposed ridges. Sink the uphill
    // roots of the remaining trees into the bank.
    const up=rim>.05?farNormal(px,pz)[1]:1;
    if(up<.56||grow>density*.62*up)continue;
    const scale=whip?size:size*mix(.85,1.15,thick)*(1-rim*.29);
    const radius=(whip?.11:.37)*scale;
    if(!clear(px,pz,radius+.16))continue;
    reserve(px,pz,radius);
    farPlace(kit,px,pz,{turn,scale,lean,y:farGround(px,pz)-(1-up)*scale});
    if(farWalkable(px,pz))farPillar(px,pz,radius);
  }
  // Stones: boulders on the hills and in the woods, smaller ones everywhere.
  const rocks=[
    farRockKit([1.3,.9,1.1],tint(0x5a5752)),farRockKit([.7,.5,.9],tint(0x625e57)),
    farRockKit([.35,.25,.4],tint(0x5d5953)),farRockKit([2.6,1.6,2],tint(0x55524d)),
    farRockKit([.9,.35,1.4],tint(0x4f4c48))
  ];
  for(let i=0;i<2600;i++){
    const x=rnd(-245,245),z=rnd(-390,105),k=floor(rnd(0,rocks.length)),turn=rnd(0,TAU),size=rnd(.6,1.5),keep=rnd();
    if(farOpen(x,z)>.3)continue;
    const rim=max(smooth(110,190,abs(x)),smooth(-270,-350,z),smooth(15,70,z));
    if(k===3&&rim<.3&&keep<.85)continue;
    const s=size*(k===2?1:mix(.8,1.3,rim));
    const radius=[1.3,.9,.4,2.6,1.4][k]*s;
    const slope=farNormal(x,z)[1];
    if(slope<.67||farTrackDistance(x,z)<max(2.2,radius+1)||!clear(x,z,radius))continue;
    reserve(x,z,radius);
    farPlace(rocks[k],x,z,{y:farGround(x,z)-.12*s-radius*(1-slope)*.55,turn,scale:s});
    if(k!==2&&farWalkable(x,z))farPillar(x,z,[1.2,.75,0,2.3,1][k]*s);
  }
  // Fallen trees and stumps.
  const logs=[farLogKit(bark,5),farLogKit(ash,7),farLogKit(bark,4)],stumps=[farStumpKit(bark),farStumpKit(ash)];
  for(let i=0;i<900;i++){
    const x=rnd(-240,240),z=rnd(-385,100),log=rnd()<.5,k=floor(rnd(0,3)),turn=rnd(0,TAU),size=rnd(.8,1.25),keep=rnd();
    if(farOpen(x,z)>.3||farTrackDistance(x,z)<(log?5:2.5))continue;
    if(farFbm(x*.021+5,z*.021-2,3)<.42&&keep<.6)continue;
    if(log){
      // Tip the trunk to lie on the bank. Keep the collider under the
      // projected endpoints and bury the middle in any intervening hump.
      const L=[5,7,4][k]*size/2,dx=cos(turn)*L,dz=sin(turn)*L;
      const spans=Math.ceil(4*L);
      let fits=true;
      for(let j=0;j<=spans;j++){
        const part=2*j/spans-1,px=x+dx*part,pz=z+dz*part;
        if(!clear(px,pz,.42)||farOpen(px,pz)>.48||farTrackDistance(px,pz)<1.6){fits=false;break}
      }
      if(!fits)continue;
      const a=farGround(x-dx,z-dz),b=farGround(x+dx,z+dz),slope=atan2(b-a,L*2);
      if(abs(slope)>.42||abs(farGround(x,z)-(a+b)*.5)>.28)continue;
      for(let j=0;j<=spans;j++)reserve(x+dx*(2*j/spans-1),z+dz*(2*j/spans-1),.32*size);
      const g=min(farGround(x,z),(a+b)*.5);
      farPlace(logs[k],x,z,{y:g,turn,scale:[size/cos(slope),size,size],lean:[slope,0]});
      if(farWalkable(x,z))farWall(x-dx,z-dz,x+dx,z+dz,.5*size,min(a,b,g)-.3,max(a,b,g)+.6);
    }else if(clear(x,z,.53*size)){
      reserve(x,z,.49*size);
      farPlace(stumps[k%2],x,z,{turn,scale:size});
      if(farWalkable(x,z))farPillar(x,z,.31*size);
    }
  }
  // Dead brush and frost grass, thick along the tracks and over the meadow.
  const brush=[farBrushKit(tint(0x3c3530)),farBrushKit(tint(0x4c443c))];
  for(let i=0;i<5200;i++){
    const x=rnd(-200,200),z=rnd(-350,70),k=floor(rnd(0,2)),turn=rnd(0,TAU),size=rnd(.6,1.4);
    if(farOpen(x,z)>.5||farTrackDistance(x,z)<1.6||!clear(x,z,.23))continue;
    farPlace(brush[k],x,z,{turn,scale:size});
  }
  const tufts=[farTuftKit(tint(0x8a8370)),farTuftKit(tint(0x77705c)),farTuftKit(tint(0x9a9384))];
  aside(43423,()=>roadsideDrifts(clear,reserve));
  // Gravel and curled leaves in short drifts along the path shoulders.
  // Sample each point against the ground so the edges follow its slope.
  // The tiny pieces share the surrounding cell's static mesh.
  aside(14365,()=>{
    const shale=tint(0x76726d),leaf=tint(0x95593a);
    for(const path of Object.values(farTracks))for(let j=1;j<path.length;j++){
      const [a,b]=path[j-1],[c,d]=path[j],L=hypot(c-a,d-b);
      const offset=(j%2?1:-1)*rnd(.76,1.57)/L,t=rnd(.17,.83);
      const cx=mix(a,c,t)-(d-b)*offset,cz=mix(b,d,t)+(c-a)*offset;
      if(farOpen(cx,cz)>.6&&!(cz<-9&&cz>-22))continue;
      for(let k=0;k<9;k++){
        const x=cx+rnd(-.48,.48),z=cz+rnd(-.48,.48),r=rnd(.032,.103);
        if(!clear(x,z,r)||farTrackDistance(x,z)<.48)continue;
        reserve(x,z,r);
        if(k%3===0){
          lump([x,farGround(x,z),z],[r,r*.48,r*.73],mul(shale,rnd(.55,1.08)),ROCK,4,2,.2);
          continue;
        }
        const angle=rnd(0,TAU),c=cos(angle)*r,s=sin(angle)*r;
        const point=(u,v,h)=>{
          const a=x+c*u-s*v,b=z+s*u+c*v;
          return [a,farGround(a,b)+h,b];
        };
        const base=point(-1,0,.002),tip=point(1,0,r*.31),spine=point(.08,0,.007);
        const col=mul(leaf,rnd(.38,1.05));
        for(const side of [-1,1]){
          const edge=point(-.16,side*.48,r*rnd(.13,.35)),tone=side<0?col:mul(col,.68);
          const points=side>0?[base,edge,spine,spine,edge,tip]:[base,spine,edge,spine,tip,edge];
          for(const p of points)V(p,Y,p[0],p[2],tone,CLOTH);
        }
      }
    }
  });
  for(let i=0;i<160000;i++){
    const x=rnd(-185,185),z=rnd(-345,58),k=floor(rnd(0,3)),turn=rnd(0,TAU),size=rnd(.6,1.3),keep=rnd();
    const track=farTrackDistance(x,z),meadow=1-smooth(25,70,hypot(x-1,(z+34)*.8));
    const ash=1-smooth(9,18,hypot(x,(z+5)*.9));
    const want=.3+.55*meadow+.4*(1-smooth(1.2,4,track))*smooth(.8,1.2,track)-.85*ash-.5*farOpen(x,z)*(1-meadow);
    if(keep>want||track<.8||!clear(x,z,.06))continue;
    // Leave the ruin's steps and fire debris clear of meadow grass.
    if(z>-9.1&&z<2.5&&x>-6.55&&x<5.55)continue;
    farPlace(tufts[k],x,z,{turn,scale:size});
  }
}
