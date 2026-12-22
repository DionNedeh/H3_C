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
    aside(farSeed('ruin/house'),ruin);
    skip(5212); // What the ruin used to draw, so the country's trees and stones stay put.
    country();
  }
});

// ---- Weathered surfaces. A sheet through a grid of points, shaded smoothly: rows that go up
// while their points go from +x toward +z face outward. Its surface coordinates are measured
// along it in metres, so the grain stays the same size whatever the shape. col is a colour or
// fn(row, i, point); facet (0..1) flattens each facet, as broken stone needs.
function weatheredSkin(rows,col,m,{loop=false,facet=0}={}){
  const R=rows.length,C=rows[0].length,span=loop?C:C-1,tone=typeof col==='function'?col:()=>col;
  const q=(j,i)=>rows[clamp(j,0,R-1)][loop?(i+C)%C:clamp(i,0,C-1)];
  const lean=(j,i)=>cross(sub(q(j+1,i),q(j-1,i)),sub(q(j,i+1),q(j,i-1)));
  // A row drawn in to one point takes the mean direction of its neighbour.
  const N=rows.map((r,j)=>r.map((_,i)=>{
    let n=lean(j,i);
    if(hypot(...n)<1e-9){n=[0,0,0];for(let k=0;k<C;k++)n=add(n,lean(j?j-1:1,k))}
    return norm(n);
  }));
  const far2=(a,b)=>hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),U=rows.map((_,j)=>{
    const u=[0];for(let i=0;i<span;i++)u.push(u[i]+far2(q(j,i),q(j,i+1)));return u;
  }).reduce((a,b)=>b[span]>a[span]?b:a),W=[0],mid=C>>1;
  for(let j=1;j<R;j++)W.push(W[j-1]+far2(rows[j-1][mid],rows[j][mid]));
  for(let j=0;j<R-1;j++)for(let i=0;i<span;i++)
    for(const t of [[[j,i],[j+1,i],[j+1,i+1]],[[j,i],[j+1,i+1],[j,i+1]]]){
      const [a,b,c]=t.map(([k,l])=>q(k,l)),n=cross(sub(b,a),sub(c,a));
      if(hypot(...n)<1e-8)continue;
      const f=norm(n),level=abs(f[1])>.75;
      t.forEach(([k,l],e)=>{
        const g=[a,b,c][e],h=loop?l%C:l;
        V(g,facet?norm(lerp(N[k][h],f,facet)):N[k][h],level?g[0]:U[l],level?g[2]:W[k],tone(k,h,g),m);
      });
    }
}
// Turned stone or metal about the vertical through o. profile is [[radius, height, cut], ...]
// from the bottom up; cut is how deep the lobes run there, as a part of the radius. Shallow
// bends are shaded round, sharp ones keep their edge. wear (metres) roughens the radius.
function weatheredTurn(o,profile,k,col,m,{lobes=0,wear=0,phase=0,crease=.72}={}){
  const tone=typeof col==='function'?col:()=>col,L=[0];
  const r=(j,a)=>{
    const [r0,,cut=0]=profile[j];
    return r0&&r0*(1-cut*(1-abs(sin(lobes*a*.5+phase))**.6))+(r0>.02?wear*(farNoise(a*3.1+j*1.7+o[0],j*2.3+o[2])-.5):0);
  };
  const P=(j,a)=>{const e=r(j,a);return [o[0]+e*cos(a),o[1]+profile[j][1],o[2]+e*sin(a)]};
  const S=[];
  let wide=0;
  for(let j=1;j<profile.length;j++){
    const d=[profile[j][0]-profile[j-1][0],profile[j][1]-profile[j-1][1]],l=hypot(...d);
    S.push([d[0]/l,d[1]/l]);L.push(L[j-1]+l);wide=max(wide,profile[j][0]);
  }
  const bend=(j,i)=>S[i]&&S[i][0]*S[j][0]+S[i][1]*S[j][1]>crease?[S[i][0]+S[j][0],S[i][1]+S[j][1]]:S[j];
  const normal=(j,a,[dr,dy])=>{
    const e=.02,T=profile[j][0]>1e-4?sub(P(j,a+e),P(j,a-e)):[-sin(a),0,cos(a)];
    return norm(cross([dr*cos(a),dy,dr*sin(a)],T));
  };
  for(let j=1;j<profile.length;j++){
    const lo=bend(j-1,j-2),hi=bend(j-1,j),level=abs(S[j-1][0])>.94;
    for(let i=0;i<k;i++){
      const a0=i/k*TAU,a1=(i+1)/k*TAU,p=[[j-1,a0,lo],[j,a0,hi],[j,a1,hi],[j-1,a1,lo]].map(([q,a,d])=>{
        const g=P(q,a);
        return [g,normal(q,a,d),level?g[0]:a*wide,level?g[2]:L[q],tone(q,i,g),m];
      });
      if(profile[j][0])V(...p[0]),V(...p[1]),V(...p[2]);
      if(profile[j-1][0])V(...p[0]),V(...p[2]),V(...p[3]);
    }
  }
}
// A quad with a colour at each corner, turned to face along n. st gives its corners' surface
// coordinates.
function tonedQuad(p,n,c,m,st){
  const back=dot(cross(sub(p[1],p[0]),sub(p[2],p[0])),n)<0;
  for(const i of back?[0,2,1,0,3,2]:[0,1,2,0,2,3])V(p[i],n,st[i][0],st[i][1],c[i],m);
}
// Snow or frozen ash lying along a ledge from a to b, w wide and h deep, thin at its ends and
// uneven along its outer lip. out points off the ledge.
function ledgeSnow(a,b,w,h,out,col=mul(tint(0xb9c4d0),rnd(.42,.6))){
  const n=max(3,Math.ceil(hypot(...sub(b,a))/.17)),rows=[[],[],[],[]],s=rnd(0,90);
  for(let i=0;i<=n;i++){
    const t=i/n,k=sin(PI*clamp(t*.94+.03))**.45*(1.5*farNoise(s+t*n*.47,3.7)+.5*farNoise(s+t*n*1.9,8.1)-.32),p=lerp(a,b,t);
    const reach=w*clamp(.42+.6*k);
    rows[0].push(at(at(p,out,reach),Y,-.014));rows[1].push(at(at(p,out,reach*.84),Y,h*k*.55-.004));
    rows[2].push(at(at(p,out,reach*.36),Y,h*k));rows[3].push(at(at(p,out,-.012),Y,h*k*.7));
  }
  // Wind it to face up whichever way the ledge runs.
  if(dot(cross(sub(rows[2][0],rows[0][0]),sub(rows[1][1],rows[1][0])),Y)<0)rows.reverse();
  weatheredSkin(rows,col,PLASTER);
}

// ---- What a fire leaves of a building. A timber from a to b, w across and h deep. burn says
// how far each end has burned to a point (metres, 0 for a sawn end); the corners between are
// eaten unevenly. Charred black where the fire was hottest.
function charredTimber(a,b,w,h,col,{burn=[0,0],up=Y,bite=.12}={}){
  const u=sub(b,a),L=hypot(...u),d=mul(u,1/L);
  if(abs(dot(d,up))>.985)up=abs(d[0])>.8?Z:X;
  const r=norm(cross(d,up)),v=cross(r,d),s=rnd(0,8),t=rnd(0,8);
  const [b0,b1]=burn.map(q=>min(q,L*.45)),cuts=[];
  if(!b0)cuts.push([0,1,0]);
  else cuts.push([0,.62,-b0],[b0*.62,.8,0],[b0,.93,0]);
  for(let x=b0+.5;x<L-b1-.35;x+=rnd(.6,1.1))cuts.push([x,0,0]);
  if(!b1)cuts.push([L,1,0]);
  else cuts.push([L-b1,.93,0],[L-b1*.62,.8,0],[L,.62,b1]);
  // At a burned end one corner stands to the full length and the others have gone further.
  const tall=[0,1].map(()=>floor(rnd(0,4)));
  const rings=cuts.map(([x,k,slant])=>{
    const e=x<L/2?0:1;
    return {x,hot:k&&k<1?1.15*(1-k)/.38:0,p:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j],c)=>{
      const f=k===1?1:k?k*rnd(.86,1.1):1-rnd(0,bite),far=[0,.34,.82,.4][(c-tall[e]+4)%4];
      return at(at(at(a,d,x-slant*far*rnd(.7,1.1)*.55),r,i*w*.5*f),v,j*h*.5*f);
    })};
  });
  const shade=e=>mul(col,1-.6*e);
  for(let i=1;i<rings.length;i++)for(let j=0;j<4;j++){
    const A=rings[i-1],B=rings[i],k=(j+1)%4,q=[A.p[j],B.p[j],B.p[k],A.p[k]],y=j%2?h:w;
    const n=norm(cross(sub(q[2],q[0]),sub(q[1],q[3])));
    const out=dot(n,sub(lerp(q[0],q[2],.5),at(a,d,(A.x+B.x)/2)))<0?mul(n,-1):n;
    tonedQuad(q,out,[shade(A.hot),shade(B.hot),shade(B.hot),shade(A.hot)],CHAR,[[s+A.x,t],[s+B.x,t],[s+B.x,t+y],[s+A.x,t+y]]);
  }
  for(const [e,n] of [[0,mul(d,-1)],[rings.length-1,d]]){
    const {p,hot}=rings[e],c=hot?shade(1.1):mul(col,.9);
    for(const t of [[0,1,2],[0,2,3]]){
      const m=norm(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))),back=dot(m,n)<0;
      for(const i of back?[t[0],t[2],t[1]]:t)V(p[i],back?mul(m,-1):m,i%3?w:0,i>1?h:0,c,CHAR);
    }
  }
}
// Weatherboards on a wall, rows of them from height y0 up, each lapping the one below. P(x, y,
// d) places a point x along the wall and d out from its face. alive(x, y) says how sound the
// wall is there: how many metres in from the edge of the burn, negative where it is gone.
// Boards break off along the grain where the edge crosses them, blacker toward it. holes are
// openings framed in the wall, [x0, x1, y0, y1]. x0 may be fn(y) where a rake cuts the boards.
// scorch(x, y) blackens sound wood, from 0 to 1.
function burntBoards(P,x0,x1,y0,rows,alive,wood,{rise=.196,holes=[],thick=.045,scorch=()=>0}={}){
  const lanes=4,soot=tint(0x14110f),lap=.034;
  for(let j=0;j<rows;j++){
    const y=y0+j*rise;
    let cuts=[];
    for(const [a,b,c,d] of holes)if(y+rise*.5>c&&y+rise*.5<d)cuts.push([a,b]);
    const start=typeof x0==='function'?x0(y+rise*.6):x0;
    for(let x=start-rnd(0,1.2);x<x1-.02;){
      const l=rnd(1.2,2.9),a0=max(x,start),b0=min(x1,x+l);
      x+=l;
      const base=mul(wood(),rnd(.66,1.2)),slip=rnd()<.16?rnd(.004,.014):0,rake=rnd(-.007,.007),s=rnd(0,8),t=rnd(0,8);
      let parts=[[a0,b0]];
      for(const [a,b] of cuts)parts=parts.flatMap(([p,q])=>[[p,min(q,a)],[max(p,b),q]]).filter(([p,q])=>q-p>.04);
      for(const [a,b] of parts){
        const Q=(x,f,d)=>P(x,y+f*(rise+.018)-slip+rake*(x-a)/(b-a),lap*(1-f)+d);
        const tone=(x,f)=>lerp(soot,base,smooth(-.05,.62,alive(x,y+f*rise)+.2*(farNoise(x*3.1+j,y*5)-.5))*(1-scorch(x,y+f*rise)));
        const strip=(f0,f1,xs,open)=>{
          // xs lists [x, how much of the board's thickness is left] along it. A burned end draws
          // in to a splinter as well as thinning.
          const at0=(h,f)=>h<1?mix(xs.nib,f,.3):f;
          for(let i=1;i<xs.length;i++){
            const [p,h0]=xs[i-1],[q,h1]=xs[i],a0=at0(h0,f0),a1=at0(h0,f1),c0=at0(h1,f0),c1=at0(h1,f1),k0=(h0-1)*thick*.75,k1=(h1-1)*thick*.75,b0=-thick-k0*.33,b1=-thick-k1*.33;
            const front=[Q(p,a0,k0),Q(q,c0,k1),Q(q,c1,k1),Q(p,a1,k0)],back=[Q(p,a0,b0),Q(q,c0,b1),Q(q,c1,b1),Q(p,a1,b0)];
            const n=norm(cross(sub(front[1],front[0]),sub(front[3],front[0]))),away=dot(n,sub(front[0],back[0]))<0?mul(n,-1):n;
            const c=[tone(p,f0),tone(q,f0),tone(q,f1),tone(p,f1)],H=rise,st=[[s+p,t+a0*H],[s+q,t+c0*H],[s+q,t+c1*H],[s+p,t+a1*H]];
            tonedQuad(front,away,c,CHAR,st);
            tonedQuad(back,mul(away,-1),c.map(v=>mul(v,.6)),CHAR,st);
            for(const [e,f] of [[0,3],[1,2]].map((v,o)=>o?[3,2]:[0,1])){
              const low=e===0;
              if(!(low?open[0]:open[1])(p,q))continue;
              const g=[front[e],front[f],back[f],back[e]],m=norm(cross(sub(g[1],g[0]),sub(g[3],g[0])));
              tonedQuad(g,(m[1]<0)===low?m:mul(m,-1),[c[e],c[f],c[f],c[e]].map(v=>mul(v,low?.55:.9)),CHAR,[[s+p,t],[s+q,t],[s+q,t+thick],[s+p,t+thick]]);
            }
          }
          for(const [i,e] of [[0,-1],[xs.length-1,1]]){
            const [x,h]=xs[i],k=(h-1)*thick*.75,l=at0(h,f0),u=at0(h,f1),g=[Q(x,l,k),Q(x,u,k),Q(x,u,-thick-k*.33),Q(x,l,-thick-k*.33)];
            const m=norm(cross(sub(g[1],g[0]),sub(g[3],g[0]))),d=sub(P(1,y,0),P(0,y,0));
            tonedQuad(g,dot(m,d)*e<0?mul(m,-1):m,Array(4).fill(h<1?soot:mul(base,.7)),h<1?CHAR:END_GRAIN,[[0,0],[0,.06],[thick,.06],[thick,0]]);
          }
        };
        // What is left of each lane of the grain.
        const left=Array.from({length:lanes},(_,l)=>{
          const f=(l+.5)/lanes,step=.055,runs=[],n=max(2,Math.ceil((b-a)/step));
          let from=null;
          for(let i=0;i<=n;i++){
            const x=mix(a,b,i/n),ok=alive(x,y+f*rise)+.2*(farNoise(x*2.3+l*9.7+j*3.1,j*1.9+l*4.3)-.5)+.1*(farNoise(x*13+l*5,j*7.7)-.5)>0;
            if(ok&&from===null)from=x;
            if(from!==null&&(!ok||i===n)){if(x-from>.3||from===a&&i===n)runs.push([from,x]);from=null}
          }
          // Every lane breaks at its own length.
          for(const r of runs){if(r[0]>a+.001)r[0]=max(a+.002,r[0]-rnd(-.06,.13));if(r[1]<b-.001)r[1]=min(b-.002,r[1]+rnd(-.06,.13))}
          return runs;
        });
        if(left.every(r=>r.length===1&&r[0][0]===a&&r[0][1]>b-1e-6)){
          const xs=[[a,1]];
          for(let q=a+.62;q<b-.3;q+=.62)xs.push([q,1]);
          strip(0,1,[...xs,[b,1]],[()=>true,()=>true]);
          continue;
        }
        left.forEach((runs,l)=>runs.forEach(([p,q])=>{
          const r=min(rnd(.1,.24),(q-p)*.36),k0=p>a+.001,k1=q<b-.001;
          const hidden=o=>(u,v)=>!(left[o]||[]).some(([c,d])=>c<=u+.03&&d>=v-.03);
          const xs=[[p,k0?.3:1]];
          if(k0)xs.push([p+r,1]);
          for(let e=p+r+.62;e<q-r-.3;e+=.62)xs.push([e,1]);
          if(k1)xs.push([q-r,1]);
          xs.push([q,k1?.3:1]);
          xs.nib=(l+rnd(.1,.9))/lanes;
          strip(l/lanes,(l+1)/lanes,xs,[hidden(l-1),hidden(l+1)]);
        }));
      }
    }
  }
}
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
// How black the back wall is at (x, y): the fire came out at the head of the door and of the
// window and licked up the boards and on up the gable, spreading and fading as it went.
function ruinScorch(x,y){
  let s=0;
  for(const [c,half,head,foot,k] of [[-2.3,.66,3.1,.7,.95],[1.32,.54,2.69,1.5,.85]]){
    const side=abs(x-c)+.3*(farNoise(x*2.7+c,y*2.3)-.5),up=y-head;
    if(up>0)s=max(s,k*smooth(half+.32+.3*up,half-.25+.12*up,side)*exp(-up*.62)*(.65+.6*farNoise(x*5.3,y*.9)));
    else if(y>foot)s=max(s,.75*k*smooth(half+.4,half,side)*smooth(foot-.2,head,y));
  }
  return clamp(s);
}
function burntGable(){
  const cinder=tint(0x352a23),charcoal=tint(0x251e1a);
  const iron=tint(0x4a3d34),pewter=tint(0x9c9285),bronze=tint(0x916744);
  const p=(x,y,d=0)=>[x-.113*(y-3.33),y,-5.603+.135*(y-3.33)+d];
  const joist=(a,b,w,t,c=cinder)=>charredTimber(a,b,t,w,c,{bite:.09});
  const pin=(o,r=.017,l=.057,c=pewter)=>{
    tube(o,at(o,Z,-l),r*.59,r,c,IRON,5,true);
  };
  const fracture=(a,b,w,t,c)=>charredTimber(a,b,t,w,c,{burn:[0,rnd(.3,.5)],bite:.14});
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
  // The siding burned back from the east, round the fanlight and through in one place. Its
  // west end is cut to the rake of the roof.
  const hole=(x,y)=>(hypot((x+1.86)/.42,(y-4.36)/.21)-1)*.21;
  const right=y=>mix(.7,-.74,smooth(4.25,5.25,y))+.5*(farNoise(y*2.6,6.6)-.5);
  burntBoards((x,y,d)=>p(x,y,-.098-d),y=>-3.4+(y-sill)*1.083,.72,sill+.05,13,
    (x,y)=>min(right(y)-x,hypot(x+.069,y-5.365)-.7,hole(x,y)),()=>mul(cinder,rnd(.85,1.2)),{scorch:ruinScorch});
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

// The garden fountain after the fire. The rim of the first basin has
// sheared away at the front. A single sweep is used for both skins,
// terminating in exposed stone faces at the two sides of the fracture.
const burntFountain=[6.96,-10.13];
function ruinFountain(){
  const [x,z]=burntFountain,o=[x,farGround(x,z),z];
  const stone=tint(0x7d756a),damp=tint(0x4e4a44),moss=tint(0x545a45),iron=tint(0x4f4e46);
  const bronze=tint(0x8d7046),copper=tint(0x46605a),ice=tint(0x9fb8c8,.34),snow=mul(tint(0xb9c4d0),.5);
  const p=(a,r,y)=>at(at(o,dir(a),r),Y,y);
  farPillar(x,z,1.12,o[1]-.36,o[1]+2.51);
  // Damp and moss low down and under the bowls, dry pale stone above.
  const worn=(k=1)=>(j,i,q)=>{
    const h=q[1]-o[1],m=farNoise(q[0]*4.3,q[2]*4.3+h*3),c=lerp(damp,stone,smooth(.02,.7,h+.5*(m-.4)));
    return mul(lerp(c,moss,.5*smooth(.55,.8,farNoise(q[0]*2.1+7,q[2]*2.1+h))),k*(.72+.5*m));
  };
  const aged=(j,i,q)=>lerp(bronze,copper,smooth(.25,.62,farNoise(q[0]*7+q[1]*2.3,q[2]*7-q[1]*3)));
  // A ring of kerb stones, heaved by the frost, and the moulded base standing in it.
  for(let i=0;i<11;i++){
    const a=(i+.03)/11*TAU,b=(i+.97)/11*TAU,m=(a+b)/2,h=.115+rnd(-.03,.03),d=rnd(-.03,.03),r=rnd(1.27,1.33);
    if(i===7)continue;
    spirePrism([p(a,.9,h),p(b,.9,h),p(b,r,h+d),p(m,r+.02,h+d),p(a,r,h+d*.4)],.5,mul(worn()(0,0,p(m,1.2,.1)),rnd(.9,1.3)),ROCK);
  }
  for(let i=0;i<8;i++){
    const a=(i+.52)/8*TAU,b=(i+1.48)/8*TAU,m=(a+b)/2,h=.265+rnd(-.008,.008);
    spirePrism([p(a,.4,h),p(b,.4,h),p(b,1.04,h),p(a,1.04,h)],.4,mul(worn()(0,0,p(m,.9,.22)),rnd(.85,1.2)),ROCK);
  }
  weatheredTurn(o,[[.82,.26],[.82,.315],[.77,.345],[.77,.375],[.69,.4],[.55,.415],[.46,.45],[.4,.51],[.365,.585,.02],
    [.4,.67,.1],[.465,.745,.14],[.48,.8,.14],[.44,.86,.1],[.37,.9],[.37,.92],[.43,.925],[.43,.965],[.35,.975],[.35,.995]],28,worn(),ROCK,{lobes:14,wear:.012,crease:.9});
  // The lower bowl, gadrooned underneath.
  weatheredTurn(o,[[.36,.985],[.47,1,.05],[.68,1.035,.09],[.87,1.09,.08],[.99,1.142,.03],[1.03,1.172]],40,worn(.92),ROCK,{lobes:20,wear:.012});
  // Its rim has sheared away toward the chopping block. A single sweep makes both skins,
  // ending in broken stone at the two sides of the gap.
  const rim=[[1.052,1.175],[1.115,1.2],[1.14,1.235],[1.14,1.275],[1.112,1.3],[1.06,1.296],[1.01,1.25],[.965,1.19],[.94,1.158]];
  const k=34,from=PI*1.102+.38,span=TAU-.72,cheek=j=>.05*sin(j*2.3)+.045*cos(j*5.1);
  const rows=rim.map(([r,h],j)=>Array.from({length:k+1},(_,i)=>{
    const t=i/k,a=from+span*t+(i===0?cheek(j):i===k?-cheek(j+3):0);
    return p(a,r+.022*(farNoise(a*5,j*.9)-.5),h+.02*(farNoise(a*4+3,j*.7)-.5)*(j>1&&j<7?1:0));
  }));
  weatheredSkin(rows,worn(1.1),ROCK,{facet:.35});
  for(const i of [0,k]){
    const line=rows.map(r=>r[i]),c=mul(line.reduce((a,q)=>add(a,q)),1/line.length),n=dir(from+(i?span:0)+(i?1:-1)*PI/2);
    for(let j=0;j<line.length;j++){
      const a=line[j],b=line[(j+1)%line.length],m=norm(cross(sub(a,c),sub(b,c))),s=dot(m,n)<0;
      for(const q of s?[c,b,a]:[c,a,b])V(q,s?mul(m,-1):m,q[0]+q[2],q[1],mul(stone,1.15),ROCK);
    }
  }
  // The broken length lies where it fell.
  aside(farSeed('fountain/lip'),()=>{
    const q=p(PI*1.09,1.62,0),d=dir(2.2),w=dir(2.2+PI/2);
    q[1]=farGround(q[0],q[2])+.045;
    block(q,mul(d,.52),mul(norm([w[0],.35,w[2]]),.19),mul(norm(add(Y,mul(w,-.35))),.1),mul(stone,.8),ROCK);
    for(let i=0;i<9;i++){const e=p(PI*1.09+rnd(-.3,.3),rnd(1.35,2),0),r=rnd(.02,.06);e[1]=farGround(e[0],e[2]);lump(e,[r*1.4,r*.7,r],mul(stone,rnd(.5,.95)),ROCK,5,2,.28)}
  });
  // Ice in the bowl, bulging a little, with snow blown against the lee side of the rim.
  weatheredTurn(o,[[.955,1.166],[.6,1.172],[.25,1.176],[0,1.176]],28,tint(0x39434d),ICE);
  const drift=(a0,a1,r0,r1,y,h)=>{
    const n=Math.ceil((a1-a0)*8);
    weatheredSkin([[r1,0],[mix(r0,r1,.7),.8],[mix(r0,r1,.35),1],[r0,0]].map(([r,f])=>Array.from({length:n+1},(_,i)=>{
      const a=mix(a0,a1,i/n),e=sin(PI*clamp(i/n*.96+.02))**.6*(.5+.8*farNoise(a*4+y,2.2));
      return p(a,r+(r===r1?0:(1-e)*(r1-r0)*.5),y+h*f*e-.008);
    })),snow,PLASTER);
  };
  drift(3.95,6.4,.62,.985,1.168,.06);drift(4.2,5.9,1.055,1.125,1.293,.032);drift(.5,1.7,1.06,1.12,1.294,.024);
  // The iron stem and the scalloped upper bowl, green where the water ran.
  weatheredTurn(o,[[.31,1.15],[.3,1.19],[.25,1.215],[.16,1.25,.05],[.115,1.33,.1],[.1,1.45,.12],[.098,1.58,.12],[.125,1.625],[.17,1.645],[.17,1.675],[.12,1.7],[.09,1.74]],16,aged,BRASS,{lobes:8});
  weatheredTurn(o,[[.085,1.735],[.16,1.775,.04],[.33,1.835,.09],[.47,1.93,.09],[.535,2.01,.06],[.55,2.045,.04],[.535,2.065,.04],[.5,2.045,.03],[.36,1.985],[0,1.96]],44,aged,BRASS,{lobes:11});
  // Four swan-necked spouts under it, the pipe drawn round in one bend.
  for(let i=0;i<4;i++){
    const a=PI*.25+i*PI*.5,neck=Array.from({length:9},(_,j)=>{const t=j/8;return p(a,.09+.35*t+.03*sin(t*PI),1.5+.19*sin(t*PI*.86)-.03*t)});
    for(let j=1;j<9;j++)tube(neck[j-1],neck[j],mix(.036,.024,(j-1)/8),mix(.036,.024,j/8),j%4===1?bronze:aged(0,0,neck[j]),BRASS,7);
    const d=norm(sub(neck[8],neck[7])),m=neck[8];
    tube(at(m,d,-.012),at(m,d,.05),.026,.045,bronze,BRASS,8,true);
    tube(at(neck[0],dir(a),-.02),at(neck[0],dir(a),.03),.062,.05,bronze,BRASS,8,true);
    // The last of the water froze as it ran out.
    const tip=at(m,d,.045),low=i%2?rnd(.14,.24):rnd(.28,.36);
    tube(tip,at(at(tip,dir(a),.012),Y,-low*.5),.03,.02,ice,ICE,6);
    tube(at(at(tip,dir(a),.012),Y,-low*.5),at(at(tip,dir(a),.014),Y,-low),.02,.002,ice,ICE,6);
  }
  // Icicles round the upper bowl, and on two sides of it a frozen fall down to the ice below.
  const falls=[2.45,5.35];
  for(let i=0;i<34;i++){
    const a=i/34*TAU+rnd(-.05,.05),near=min(...falls.map(f=>abs(((a-f+PI*3)%TAU)-PI)));
    if(near<.24)continue;
    const l=rnd(.05,.2)+.34*smooth(.55,.85,farNoise(a*2.6,9.4))+.3*(1-smooth(.24,.6,near)),q=p(a,.535,2.03),r=rnd(.012,.02)+l*.018;
    tube(q,at(at(q,Y,-l*.45),dir(a),-.006),r,r*.6,ice,ICE,5);tube(at(at(q,Y,-l*.45),dir(a),-.006),at(q,Y,-l),r*.6,.001,ice,ICE,5);
  }
  for(const f of falls){
    for(let i=0;i<13;i++){
      const a=f+(i-6)*.046+rnd(-.022,.022),r=.545+(i%2)*.028+rnd(-.008,.012),wide=i%4===2?rnd(.036,.046):rnd(.009,.026),foot=i%3===1?rnd(1.3,1.72):1.16;
      const q=[p(a,r,2.045),p(a+rnd(-.02,.02),r+rnd(.012,.04),rnd(1.72,1.86)),p(a+rnd(-.03,.03),r+rnd(.03,.06),rnd(1.38,1.52)),p(a+rnd(-.02,.02),r+rnd(.05,.09),foot)];
      if(foot>1.2)q[2]=lerp(q[1],q[3],.5);
      for(let j=1;j<4;j++)tube(q[j-1],q[j],wide*[.8,1.05,.85][j-1],wide*[1.05,.85,foot>1.2?.05:1.5][j-1],mul(ice,rnd(.7,1.3)),ICE,5);
    }
    const mound=p(f,.65,1.17);
    lump(mound,[.17,.05,.17],ice,ICE,9,3,.16);
  }
  weatheredTurn(o,[[.075,1.955],[.06,2.03],[.1,2.07],[.105,2.1],[.075,2.12],[.12,2.17,.1],[.15,2.24,.12],[.125,2.33,.12],[.07,2.4,.08],[.04,2.43],[.055,2.46],[.04,2.5],[0,2.57]],14,aged,BRASS,{lobes:7});
}

// The chimney's facing: rubble in courses, two or three stones to a side with their corners
// knocked off, bonded at the quoins. Soot has run down from the top and up from the hearth.
function ruinChimney(cx,cz){
  const tones=[tint(0x6a5a4e),tint(0x5a5047),tint(0x75614f),tint(0x625a52)],soot=tint(0x15120f);
  for(let y=0,row=0;y<7.29;row++){
    let h=rnd(.12,.24);
    if(7.3-(y+h)<.1)h=7.3-y;
    const wide=y<4.72,hw=wide?.57:.46,hd=wide?.6:.505,mouth=y+h*.5>.8&&y+h*.5<1.8;
    for(const [n,u,off,L] of [[Z,X,hd,hw],[[0,0,-1],X,hd,hw],[X,Z,hw,hd],[[-1,0,0],Z,hw,hd]]){
      // The hearth's mouth faces the room, toward -x.
      if(n[0]<0&&mouth)continue;
      const quoin=(row+(n[0]?1:0))%2;
      for(let s=-L,first=true;s<L-.01;first=false){
        let l=first?quoin?rnd(.38,.56):rnd(.17,.27):rnd(.2,.62);
        if(L-(s+l)<.2)l=L-s;
        const s0=s,s1=s+l;
        s=s1;
        if(y>6.35&&rnd()<.1)continue; // One has dropped out.
        const back=.07,sunk=rnd(0,.026),g=.004,bevel=rnd(.01,.02);
        const p=(a,b,d)=>[cx+n[0]*(off-d)+u[0]*a,b,cz+n[2]*(off-d)+u[2]*a];
        const ring=(e,d,wear)=>[[s0+g+e,y+g+e],[s1-g-e,y+g+e],[s1-g-e,y+h-g-e],[s0+g+e,y+h-g-e]]
          .map(([a,b],i)=>p(a+(i===1||i===2?-1:1)*rnd(0,wear),b+(i>1?-1:1)*rnd(0,wear),d));
        const front=ring(bevel,sunk,.02),rear=ring(0,back,0);
        const black=max(smooth(5.6,7.3,y+.8*farNoise(s0*2+row,n[0]*3+n[2]))*.8,(n[0]<0?.95:.45)*(1-smooth(1.5,3.7,y))*smooth(.5,1.2,y+.6*farNoise(s0*3,y*2)));
        const col=lerp(mul(pick(tones),rnd(.55,1)),soot,min(.92,black)),a=rnd(0,8),b=rnd(0,8);
        tonedQuad(front,n,[mul(col,.86),mul(col,.86),col,col],ROCK,[[a,b],[a+l,b],[a+l,b+h],[a,b+h]]);
        for(let i=0;i<4;i++){
          const j=(i+1)%4,out=i===0?[0,-1,0]:i===2?Y:mul(u,i===1?1:-1);
          tonedQuad([front[i],front[j],rear[j],rear[i]],norm(add(mul(out,back),mul(n,bevel+.01))),Array(4).fill(mul(col,i===2?.95:.72)),ROCK,
            [[a,b],[a+(i%2?h:l),b],[a+(i%2?h:l),b+back],[a,b+back]]);
        }
      }
    }
    y+=h;
  }
}

// The kitchen garden on the rise beside the gate, as the last autumn left it: three beds edged
// with boards, cabbages gone to rags under the frost, bell glasses set over the tender rows and
// a line of bean poles with the dead vine still on it.
function ruinGarden(){
  const board=tint(0x4b4036),earth=tint(0x5a5148),green=tint(0x6f7a62),pale=tint(0x9aa39a),iron=tint(0x3c3733);
  const O=[4.35,-17.1],u=norm([-.31,0,1]),v=cross(Y,u); // u runs along the beds, toward the house
  const spot=(a,b,h=0)=>{const x=O[0]+u[0]*a+v[0]*b,z=O[1]+u[2]*a+v[2]*b;return [x,farGround(x,z)+h,z]};
  const rail=(a0,b0,a1,b1,h)=>{
    const n=Math.ceil(hypot(a1-a0,b1-b0)/1.3);
    for(let i=0;i<n;i++){
      const p=spot(mix(a0,a1,i/n),mix(b0,b1,i/n),h-.07),q=spot(mix(a0,a1,(i+1)/n),mix(b0,b1,(i+1)/n),h-.07+rnd(-.02,.015));
      beam(p,at(q,norm(sub(q,p)),-.012),.19,.034,mul(board,rnd(.7,1.15)),WOOD);
    }
  };
  const beds=[[-1.55,2.2],[0,2.5],[1.55,1.9]];
  beds.forEach(([b,L],k)=>{
    const w=.47,top=(a,c)=>.075+.05*cos(c/w*PI*2.5)*(k===2?1:.6)+.05*(farNoise(a*2.7+k*9,c*4)-.5);
    const rows=Array.from({length:9},(_,j)=>Array.from({length:Math.ceil(L*3.4)+1},(_,i)=>{
      const a=-L+2*L*i/Math.ceil(L*3.4),c=w-2*w*j/8;return spot(a,b+c,top(a,c)+.02);
    }));
    weatheredSkin(rows,mul(earth,.9),SOIL);
    for(const s of [-1,1])if(!(k===2&&s>0))rail(-L,b+s*(w+.02),L,b+s*(w+.02),.13);
    for(const s of [-1,1])rail(s*L,b-w,s*L,b+w,.13);
    for(const s of [-1,1])for(const e of [-1,1]){const q=spot(e*L,b+s*(w+.02));post(q[0],q[1]+.03,q[2],.06,.3,.06,mul(board,.85),WOOD)}
  });
  // A cabbage: a ring of outer leaves fallen open round what is left of the heart.
  const cabbage=(a,b,r)=>{
    const c=spot(a,b,.09),turn=rnd(0,TAU);
    if(rnd()<.6)lump(at(c,Y,r*.3),[r*.46,r*.42,r*.46],mul(lerp(green,pale,.6),rnd(.35,.6)),PLASTER,7,4,.14);
    else tube(at(c,Y,-.03),at(at(c,Y,r*.8),dir(turn),r*.2),r*.13,r*.09,mul(board,1.3),WOOD,5,true);
    for(let i=0;i<7;i++){
      const f=turn+i*TAU/7+rnd(-.2,.2),d=dir(f),e=dir(f+PI/2),l=r*rnd(.85,1.25),lift=rnd(.1,.55)*r,col=mul(lerp(green,pale,rnd(0,.7)),rnd(.3,.62));
      const q=(s,t,h)=>at(at(at(c,d,s*l),e,t*l*.42),Y,h);
      const rows=[[q(.12,.2,.02),q(.12,0,.0),q(.12,-.2,.02)],[q(.55,1,lift*1.15),q(.55,0,lift*.7),q(.55,-1,lift*1.1)],[q(1,.55,lift*.5),q(1.1,0,lift*.25),q(1,-.55,lift*.35)]];
      weatheredSkin(rows,col,CLOTH);
    }
  };
  for(let i=0;i<8;i++)for(const s of [-1,1])if(rnd()<.8)cabbage(-1.95+i*.56+rnd(-.08,.08),-1.55+s*.23,rnd(.12,.18));
  // Bell glasses, rimed over. One has been kicked off its row and one is a broken ring.
  const bell=(c,broken)=>{
    farGlass(()=>weatheredTurn(c,[[.2,0],[.204,.012],[.192,.03],[.186,.12],[.166,.21],...(broken?[]:[[.12,.28],[.055,.315],[.03,.32]])],14,[.012,.018,.022],GLASS_PANE));
    weatheredTurn(c,[[.199,-.01],[.209,.004],[.2,.016]],14,mul(pale,.5),ICE);
    if(!broken)weatheredTurn(c,[[.024,.314],[.022,.34],[.036,.36],[.03,.385],[0,.395]],8,mul(pale,.4),ICE);
    // Rime has crept up the side away from the house.
    weatheredSkin([[.208,.008],[.199,.026],[.195,.045]].map(([r,h],j)=>Array.from({length:11},(_,i)=>{
      const f=-3+i*.28;return at(at(c,dir(f),r),Y,h*(j?.5+farNoise(i*1.7+c[0]*3,j)*1.3:1));
    })),mul(pale,.3),PLASTER);
  };
  for(const [a,b,br] of [[-1.7,-.05,0],[-.95,.06,0],[-.2,-.02,1],[.5,.05,0],[1.95,.03,0]]){
    const c=spot(a,b,.09);
    bell(c,br);farPillar(c[0],c[2],.2,c[1]-.3,c[1]+(br?.21:.39));
  }
  for(let i=0;i<5;i++){const [px,py,pz]=spot(.55+i*.42,rnd(-.25,.25),.07);tube([px,py,pz],[px+rnd(-.05,.05),py+rnd(.12,.34),pz+rnd(-.05,.05)],.012,.004,mul(board,1.2),BARK,4)}
  // The spade left standing in the bare bed.
  {
    const s=spot(.8,1.5),lean=norm([.16,1,-.1]),grip=at(s,lean,1.02);
    tube(at(s,lean,.2),grip,.018,.016,tint(0x5d4a38),WOOD,6);
    tube(at(grip,v,-.07),at(grip,v,.07),.015,.015,tint(0x5d4a38),WOOD,6,true);
    block(at(s,lean,.07),mul(v,.19),mul(lean,.3),mul(norm(cross(v,lean)),.012),iron,IRON);
    farPillar(s[0],s[2],.06,s[1]-.2,s[1]+1.05);
  }
  // Bean poles in crossed pairs with a ridge pole tied along them, the vine dead on the string.
  const q=(a,h)=>{const x=8.15+.25*a,z=-16.4+a*.97;return [x,farGround(x,z)+h,z]},side=norm([.97,0,-.25]);
  let last=null;
  for(let i=0;i<6;i++){
    const a=-1.8+i*.74,x=q(a+rnd(-.05,.05),1.52+rnd(-.05,.05)),gone=i===4;
    for(const s of [-1,1]){
      if(gone&&s>0)continue;
      const f=at(q(a+rnd(-.08,.08),0),side,s*.42);f[1]=farGround(f[0],f[2])-.05;
      tube(f,at(x,sub(x,f),rnd(.08,.18)),.017,.011,mul(board,rnd(.8,1.3)),BARK,5);
      let w=at(f,Y,.06);
      for(let j=1;j<7;j++){
        const e=at(lerp(f,x,j/7),dir(j*2.4+i),.035);
        tube(w,e,.007,.006,mul(board,.8),BARK,3);
        if(rnd()<.55){
          const d=dir(rnd(0,TAU),-.7),t=at(e,d,rnd(.06,.12)),r=mul(cross(norm(d),Y),.028),n=norm(cross(r,d)),c=mul(tint(0x7d705a),rnd(.5,1));
          for(const g of [e,add(lerp(e,t,.5),r),t,e,t,sub(lerp(e,t,.5),r)])V(g,n,g[0],g[1],c,CLOTH);
        }
        w=e;
      }
    }
    if(last)tube(last,x,.016,.015,mul(board,1.1),BARK,5);
    last=x;
  }
  const e0=q(-1.9,0),e1=q(1.95,0);
  farWall(e0[0],e0[2],e1[0],e1[2],.5,min(e0[1],e1[1])-.2,max(e0[1],e1[1])+1.6);
}

// What came down along the back wall: ash banked against the footing, boards and slates off
// the roof lying on it, and a little frozen snow on the ledges.
function ruinFoot(){
  const slate=tint(0x4a4d55),coal=tint(0x201b17),wood=tint(0x3a3027);
  const reach=x=>(.5+.42*farNoise(x*1.3+3,2.2))*smooth(3.95,3.3,x)*smooth(-1.32,-.75,x),high=x=>(.13+.2*farNoise(x*1.9+7,5.1))*smooth(3.95,3.2,x)*smooth(-1.32,-.6,x);
  const bank=(x,t)=>{const z=-5.74-reach(x)*t;return [x,farGround(x,z)-.03*t+high(x)*(1-t)**1.6*(.8+.4*farNoise(x*6,t*5)),z]};
  const rows=Array.from({length:6},(_,j)=>Array.from({length:32},(_,i)=>bank(-1.32+i*.17,1-j/5)));
  weatheredSkin(rows,tint(0x58585a),SOIL);
  for(const [x0,t0,x1,t1,w,lift] of [[3.42,.95,2.2,.35,.17,.03],[2.05,.8,1.0,.92,.14,.025],[1.34,.3,2.62,.62,.15,.05],[-.5,.92,.02,.2,.12,.03]]){
    const a=at(bank(x0,t0),Y,lift),b=at(bank(x1,t1),Y,lift+rnd(.0,.05));
    charredTimber(a,b,w,.035,mul(wood,rnd(.7,1.2)),{burn:[rnd(.15,.4),rnd(.2,.5)]});
  }
  // A board that slid off the wall and stopped upright against it.
  charredTimber([2.08,farGround(2.08,-6.3)-.02,-6.3],[2.3,1.42,-5.83],.16,.035,mul(wood,1.1),{burn:[0,.36],up:Z});
  for(let i=0;i<15;i++){
    const x=rnd(-.9,3.6),t=rnd(.25,1.15),p=bank(x,min(1,t)),a=rnd(0,TAU),u=dir(a),v=cross(Y,u),tip=rnd(-.16,.16);
    if(abs(x-.39)<.62)continue;
    const l=rnd(.16,.3),w=rnd(.12,.2),n=norm([tip*u[0],1,tip*u[2]]),e=norm(cross(v,n));
    block(at(p,Y,.018+abs(tip)*l*.4),mul(e,l),mul(v,w),mul(n,.012),mul(slate,rnd(.5,1.1)),SLATE);
  }
  for(let i=0;i<34;i++){
    const x=rnd(-1.05,3.7),t=rnd(.1,1.2),p=bank(x,min(1,t)),r=rnd(.02,.075);
    if(t>1){p[2]-=(t-1)*.8;p[1]=farGround(p[0],p[2])}
    lump(at(p,Y,r*.2),[r*rnd(.8,1.6),r*.6,r],mul(coal,rnd(.7,1.3)),CHAR,5,2,.3);
  }
  // Frozen snow: on the window's sill, the footing's top course, the cheeks of the steps.
  const out=[0,0,-1];
  ledgeSnow([.74,1.546,-5.785],[1.9,1.546,-5.785],.1,.05,out);
  for(const [x,z0,z1] of [[-3.15,-6.28,-5.74],[-1.45,-6.2,-5.74]])ledgeSnow([x,.95,z0],[x,.95,z1],.17,.03,x<-2?X:[-1,0,0]);
}

function ruin(){
  aside(84528,ruinFountain);
  aside(farSeed('ruin/garden'),ruinGarden);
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
      if(rnd()>.06||j<2)box(x+w*.5,.102+.21*j,-5.69,w-.012,.21,rnd(.09,.21),tone(),ROCK);
      if(rnd()>.14||j<1)box(x+w*.5,.102+.21*j,-.02,w-.012,.21,rnd(.09,.21),tone(),ROCK);
      x+=w;
    }
    for(const s of [-1,1])for(let z=-5.7;z<-.04;){
      const w=min(-z,rnd(.27,.83));
      if(rnd()>.08||j<2)box(3.5*s,.1+.21*j,z+w/2,rnd(.1,.2),.205,w-.015,tone(),ROCK);
      z+=w;
    }
  }
  box(0,.281,-2.86,6.9,.598,5.5,mul(stone,.16),ROCK);
  aside(512,()=>{
    box(0,.69,-5.62,6.91,.222,.15,charcoal,CHAR);
    box(0,.366,-.038,6.93,.494,.072,mul(stone,.28),ROCK);
    for(const x of [-3.39,3.39])beam([x,.69,-5.56],[x,.69,-.09],.222,.16,soot,CHAR);
  });
  // The floor: charred planks, burned through in three places and sagging into the holes.
  const holes=[[.7,-2.9,1.7,1.3],[-1.9,-1.3,1,.8],[1.9,-4.9,.7,.6]];
  const hole=(x,z)=>holes.reduce((m,[hx,hz,rx,rz])=>min(m,hypot((x-hx)/rx,(z-hz)/rz)),9);
  // Register each splice over a joist while retaining the original
  // random board lengths for the burn pattern and subsequent scenery.
  const pw=6.56/33,spacing=5.26/10;
  const bearing=z=>-5.57+Math.round((z+5.57)/spacing)*spacing;
  for(let i=0;i<33;i++){
    const x=-3.28+pw*(i+.5);
    for(let z=-5.57;z<-.31;){
      const l=min(-.31-z,rnd(.4,1.3)),mid=z+l/2,h=hole(x,mid);
      if(h>.75){
        const a=bearing(z),b=bearing(z+l),paint=charred(h>1.08?rnd(.6,1.2):.8);
        if(b-a<.01)skip(2);
        else if(h>1.08)block([x,.74,(a+b)/2],[0,0,b-a-.01],[pw-.008,0,0],[0,.05,0],paint,CHAR);
        else{
          // A collapsed end hangs towards the nearest hole. The
          // broad face stays flat, with the narrow edge on the joist.
          const [head,tail]=hole(x,a)>hole(x,b)?[a,b]:[b,a],s=Math.sign(tail-head);
          const drop=.022+(1.08-h)*.331;
          beam([x,.74,head+s*.008],[x,.74-drop,head+s*(spacing-.056)],.05,pw-.009,paint,CHAR);
        }
      }
      z+=l;
    }
  }
  // A scorched sill at the front bears the last row of planks.
  aside(seed,()=>box(0,.635,-.312,6.71,.16,.108,soot,CHAR));
  for(let j=1;j<10;j++){
    const z=-5.57+j*spacing;
    if(rnd()<.8)box(0,.635,z,6.7,.16,.1,charred(.9),CHAR);
    else aside(seed,()=>box(0,.635,z,6.7,.16,.064,charcoal,CHAR));
  }
  // The back wall. The fire came out of the window and went up the east end: the boards are
  // sound round the door and break off raggedly along the edge of the burn, a little lower
  // with every metre toward the chimney. The studs behind them burned to points.
  const supports=[],wood=()=>pick([tint(0x33291f),tint(0x3a3027),tint(0x2c2620),tint(0x413a33)]);
  const blot=(x,y,cx,cy,rx,ry)=>(hypot((x-cx)/rx,(y-cy)/ry)-1)*min(rx,ry);
  const northTop=x=>mix(3.62,2.86,smooth(-1.5,-.3,x))-.72*smooth(1.8,2.35,x)-.62*smooth(2.4,3.5,x)+.42*(farNoise(x*1.7+4,1.7)-.5)-.4*smooth(.3,.7,x)*smooth(2.3,1.9,x);
  const north=(x,y)=>min(northTop(x)-y,blot(x,y,-.62,2.34,.3,.24),blot(x,y,.36,1.5,.34,.17),blot(x,y,2.72,1.56,.42,.2),blot(x,y,-3.32,2.6,.22,.42));
  for(const [x,h] of [[-3.36,2.7],[-2.94,2.7],[-1.66,2.7],[-1.08,2.7],[-.48,2.7],[.12,2.7],[.72,2.32],[1.32,.7],[1.92,2.02],[2.52,1.42],[3.1,1.5],[3.36,1.86]]){
    const burnt=x>.12&&x!==1.32,foot=[x,.8,-5.62],head=[x+(burnt?rnd(-.03,.03):0),.8+h,-5.62];
    charredTimber(foot,head,.1,.14,charred(rnd(.9,1.3)),{burn:[0,burnt?rnd(.2,.42):0],up:Z});
    supports.push([foot,head]);
  }
  // The doorway's frame: jambs and header, charred, just outside the opening.
  box(-2.9,1.87,-5.7,.1,2.2,.16,charred(1),CHAR);
  box(-1.7,1.87,-5.7,.1,2.2,.16,charred(1),CHAR);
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
  aside(farSeed('ruin/north'),()=>burntBoards((x,y,d)=>[x,y,-5.738-d],-3.44,3.44,.705,14,north,wood,
    {holes:[[-2.96,-1.64,.6,3.16],[.78,1.86,1.49,2.69]],scorch:ruinScorch}));
  // A burned-out sash. Fragments remain bedded in the lower and side
  // rebates, with one leaded diamond still hanging from the lintel.
  aside(3294,()=>{
    const frame=tint(0x39302a),lead=tint(0x69625b),pane=tint(0x8299a3);
    box(1.32,1.498,-5.735,1.41,.096,.32,frame,CHAR);
    box(1.32,2.684,-5.719,1.36,.126,.23,frame,CHAR);
    for(const x of [.757,1.883]){
      post(x,2.085,-5.738,.08,1.13,.165,soot,CHAR);
      post(x,2.085,-5.832,.026,1.17,.029,lead,IRON);
      for(const y of [1.647,2.527])
        tube([x,y,-5.841],[x,y,-5.861],.016,.011,lead,IRON,5,true);
    }
    for(const s of [-1,1]){
      const p=[1.32,2.619,-5.759],q=[1.32+s*.242,2.365,-5.759];
      wire([p,q,[1.32,2.107,-5.759]],.014,lead,IRON,4);
      tube(q,[1.32+s*.52,2.629,-5.759],.012,.012,iron,IRON,4);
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
    const rim=(a,r,d=0)=>at(add(hub,add(mul(X,r*cos(a)),mul(up,r*sin(a)))),axis,d);
    for(let i=0;i<30;i++){
      if(i===3||i===4)continue;
      const a=i*TAU/30,b=(i+1)*TAU/30;
      // Sweep the felloe and iron tyre in the tilted plane of the wheel.
      // Separate beams used to twist sideways near the vertical.
      const radial=sub(rim((a+b)/2,1),hub);
      for(const e of [-1,1]){
        const d=.033*e;
        face(rim(a,.515,d),rim(a,.577,d),rim(b,.577,d),rim(b,.515,d),mul(axis,e),ember,CHAR,.062,.113);
        face(rim(a,.577,d),rim(a,.588,d),rim(b,.588,d),rim(b,.577,d),mul(axis,e),iron,IRON,.011,.123);
      }
      for(const r of [.515,.588])face(rim(a,r,-.033),rim(a,r,.033),rim(b,r,.033),rim(b,r,-.033),
        r<.55?mul(radial,-1):radial,r<.55?ember:iron,r<.55?CHAR:IRON,.066,.121);
      if(i===2||i===5){
        const edge=i===2?b:a,n=mul(cross(axis,sub(rim(edge,1),hub)),i===2?1:-1);
        face(rim(edge,.515,-.033),rim(edge,.588,-.033),rim(edge,.588,.033),rim(edge,.515,.033),n,ember,END_GRAIN,.073,.066);
      }
      skip(4);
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
  aside(farSeed('ruin/foot'),ruinFoot);
  farWall(-.18,-5.99,.96,-5.99,.34,0,1.13);
  farFloor((x,z)=>{
    if(x<-3.04||x>-1.56||z>-5.69||z<-7.07)return null;
    if(z>-6.05)return .8;
    return .8-.2*Math.ceil((-6.05-z)/.34);
  },[-3.1,-1.5,-7.1,-5.6]);
  // The side walls. The west one still stands to the eave by the gable and burns down in
  // steps toward the porch; of the east one there is little more than a skirt of boards.
  const plate=3.4,sideTop=[
    z=>mix(3.5,1.12,smooth(-4.9,-2.9,z))+1.1*(farNoise(z*2.3+2,8.1)-.5)*smooth(-5.4,-4.2,z)-.35*smooth(-1.6,-.3,z),
    z=>mix(2.2,1.02,smooth(-5.6,-4.5,z))+.9*(farNoise(z*2.1+9,3.3)-.5)+.5*exp(-((z+1.1)**2)*3)
  ];
  for(const s of [-1,1]){
    const top=sideTop[s<0?0:1];
    for(let z=-5.05,i=0;z<-.2;z+=.6,i++){
      const whole=s<0&&i<3,h=whole?plate-.8:max(.35,top(z)-.8+rnd(-.1,1.1)),lean=!whole&&rnd()<.3?rnd(-.35,.35):0;
      const foot=[3.39*s,.8,z],head=[3.39*s+lean*s*.5,.8+h,z+lean];
      charredTimber(foot,head,.12,.1,charred(rnd(.8,1.25)),{burn:[0,whole?0:rnd(.16,.42)],up:X});
      supports.push([foot,head]);
    }
    aside(farSeed('ruin/side'+s),()=>burntBoards((z,y,d)=>[s*(3.448+d),y,z],-5.66,-.06,.8,s<0?14:8,
      (z,y)=>min(top(z)-y,blot(z,y,s<0?-3.3:-1.9,1.35,.34,.2)),wood));
  }
  // The plate on the west wall, and the ridge with the rafters nearest the gable still up.
  aside(farSeed('ruin/rafters'),()=>{
    const slope=t=>[mix(-3.52,-.07,t),mix(3.44,6.66,t)];
    charredTimber([-3.4,3.43,-5.6],[-3.42,3.38,-3.55],.13,.09,soot,{burn:[0,.4]});
    charredTimber([-.07,6.52,-5.42],[-.04,6.46,-3.3],.09,.2,charcoal,{burn:[0,.7],bite:.2});
    for(const [z,t] of [[-4.47,.985],[-3.94,.8],[-3.62,.37]]){
      const [x,y]=slope(-.05),[u,v]=slope(t);
      charredTimber([x,y,z],[u,v,z+rnd(-.05,.05)],.075,.15,soot,{burn:[.1,t>.9?0:.6],bite:.22});
    }
    // Two battens still nailed across them.
    for(const [t,z] of [[.2,-3.72],[.44,-3.86]]){
      const [x,y]=slope(t);
      charredTimber([x-.06,y+.07,-5.5],[x-.06,y+.05,z],.055,.04,charcoal,{burn:[0,.34]});
    }
  });
  // Recessed mortar closes the daylight between courses. Keep the throat
  // hollow below the lintel, and step the shoulder in at the old roofline.
  const cx=2.595,cz=-3.568;
  aside(8917,()=>{
    const grout=mul(stone,.32),clay=tint(0x774738);
    // Carry the breast through the burnt floor to a solid hearth. Without
    // this core the lowest courses are separated by open mortar joints.
    const soil=farGround(cx,cz)-.19;
    aside(seed,()=>box(cx,(soil+.837)*.5,cz,.988,.837-soil,1.047,grout,ROCK));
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
  aside(farSeed('ruin/chimney'),()=>ruinChimney(cx,cz));
  box(cx,.85,cz,.98,.1,1.04,mul(stone,.3),ROCK);
  box(cx-.4,1.82,cz,.2,.1,1.04,mul(stone,.4),ROCK);
  box(cx,7.36,cz,.9,.12,.95,soot,ROCK);
  tube([cx+.432,1.1,cz+.3],[cx-.42,1.1,cz+.3],.012,.012,iron,IRON,4);
  tube([cx-.42,1.1,cz+.3],[cx-.42,.86,cz+.3],.01,.01,iron,IRON,4);
  lathe([cx-.3,.86,cz-.1],[[.0,0],[.11,.02],[.14,.1],[.12,.18],[.07,.2]],9,iron);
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
    charredTimber(foot,support([x+cos(a)*l*.8,.8+rnd(.6,2.4),z+sin(a)*l*.5]),.16,.11,charred(rnd(.7,1)),{burn:[0,i%2?.35:0],bite:.2});
  }
  charredTimber(...ridge,.2,.16,charred(1),{burn:[.5,0],bite:.16});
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
  aside(4718,()=>{
    const brass=tint(0x745735);
    for(const dz of [-.95,.95]){
      const h=dz<0?1.098:.796;
      for(const dx of [-.45,.45]){
        lathe(add(bed,[dx,h,dz]),[[.021,-.037],[.042,.003],[.029,.046],[0,.056]],7,brass,BRASS);
        tube(add(bed,[dx,-.187,dz]),add(bed,[dx,.047,dz]),.029,.021,iron,IRON,6,true);
      }
      for(let i=-2;i<=2;i++){
        const b=add(bed,[i*.149,.344,dz]);
        tube(b,add(b,[0,.359,0]),.008,.008,iron,IRON,4);
        if(dz<0)beam(add(b,[0,.352,0]),add(b,[0,.707,0]),.019,.018,brass,BRASS);
      }
    }
  });
  // Two split trestles still touch the underside of the fallen tabletop.
  beam([-.6,.574,-2.119],[-.297,.937,-2.16],.07,.07,charred(.8),CHAR);
  beam([.404,.574,-1.91],[.469,1.234,-2.127],.07,.07,charred(.8),CHAR);
  block([.1,1.1,-2.4],[1.1,.45,0],[0,0,.7],[-.05,.04,0],charred(.9),CHAR);
  aside(seed,()=>{
    beam([.017,.574,-2.848],[.214,1.134,-2.674],.071,.071,ember,CHAR);
    beam([-.437,.833,-2.098],[.57,1.247,-2.098],.088,.039,soot,CHAR);
  });
  // The front wall and porch are down: a heap of boards and beams, and stubs of posts.
  // The porch's sills lie broken on their stones.
  const gap=(x,z)=>z<1?x>.5&&x<.95:x>-.75&&x<-.1;
  aside(901,()=>{
    for(const [a,b,z,y0,y1,e] of [[-3.47,.62,.18,.55,.55,[0,.4]],[.82,3.47,.18,.52,.55,[.3,0]],[-3.47,-.62,1.78,.55,.5,[0,.6]],[-.25,3.47,1.78,.46,.55,[.5,0]]])
      charredTimber([a,y0,z],[b,y1,z],.15,.12,charcoal,{burn:e});
  });
  for(let i=0;i<28;i++){
    const x=rnd(-3.2,3.2),z=rnd()<.5?.18:1.78,a=rnd(-.5,.5)+(rnd()<.5?0:PI/2),l=rnd(.8,2.6);
    const across=rnd()<.21,dx=cos(a)*l*(x>0?-1:1),fall=clamp(abs(sin(a)*l)+rnd(-.2,.2),.45,1.32);
    const w=rnd(.08,.18),h=rnd(.03,.12),foot=across?1.96-z:z+(z<1?fall:-fall),col=charred(rnd(.6,1.1)),e=rnd(.2,.5);
    if(gap(x,z))continue;
    charredTimber([x,.6+h/2,z],[x+dx,(across?.6:0)+h/2,foot],w,h,col,{burn:i%3?[0,e]:[e,0]});
  }
  for(const x of [-3.39,-1.2,1.2,3.39])for(const z of [.18,1.78]){
    box(x,.25,z,.39,.51,.41,mul(stone,.5),ROCK);
    if(rnd()<.7)charredTimber([x,.5,z],[x+rnd(-.1,.1),.5+rnd(.4,1.7),z+rnd(-.1,.1)],.14,.14,charred(1.1),{burn:[0,rnd(.18,.45)],up:Z,bite:.2});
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
  const stump=[4.2,farGround(4.2,-8.4),-8.4],cut=at(stump,Y,.48);
  tube(at(stump,Y,-.097),cut,.3,.27,charred(1.1),CHAR,9,true);
  // Keep the blade in the block and socket the handle in its head.
  const socket=add(cut,[.057,.104,.015]),grip=add(socket,[.598,.421,.189]);
  beam(socket,grip,.047,.039,tint(0x573e30),WOOD);
  box(...socket,.156,.098,.091,tint(0x6b6f74),IRON);
  aside(661,()=>{
    villageDisc(at(cut,Y,.002),.243,9,tint(0x75553e),WOOD);
    const side={o:socket,u:X,n:Z};
    villagePlate(side,[[-.102,-.144],[.077,-.118],[.048,-.009],[-.059,-.012]],.025,-.025,iron,IRON);
    for(const t of [.22,.27,.32,.84,.92])tube(lerp(socket,grip,t),lerp(socket,grip,t+.039),.033,.033,iron,IRON,7,true);
    for(let j=0;j<17;j++){
      const a=rnd(0,TAU),p=at(stump,dir(a),rnd(.369,.858));
      p[1]=farGround(p[0],p[2])+.006;
      const d=dir(a+rnd(-.96,.96));
      block(p,mul(d,rnd(.046,.155)),mul(Y,.02),mul(cross(Y,d),.028),tint(0x876144),WOOD);
    }
  });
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
    aside(seed,()=>{
      // Corbels carry the projecting shafts beyond the narrow sill.
      rock(p(x,1.213,.411),.234,.105,.212,slate,SLATE);
      beam(p(x,1.13,.344),p(x,1.215,.488),.078,.146,mortar,ROCK);
      rock(p(x,2.324,.404),.247,.071,.236,slate,SLATE);
    });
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
  const motif=(x,y)=>badge(x,y,.144);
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
      const depth=.485+.026*sin(9*t);
      const next=[p(f-w,h,depth),p(f+w,h,depth+.022)];
      if(j)face(last[0],last[1],next[1],next[0],n,tint(0x651f34),CLOTH);
      else nail(at(p(f,h,depth),n,-.005),.037);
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

// The funeral road. Coordinates in each frame are metres along the verge,
// up from the local ground, and towards the road. A zero side spans the
// track instead. Each base is reserved before country() scatters trees.
const roadScenes=[
  ['spire',4,0,processionArch],
  ['wood',5,1,windHarp],
  ['wood',11,0,passingBells],
  ['wood',30,1,vaultDoor],
  ['village',16,-1,emptyHearse],
  ['village',21,-1,deadLetters],
  ['mere',16,1,boatCradle],
  ['shore',11,1,tideMarker],
  ['halt',8,-1,porterShelter]
];
function roadFrame(name,index,side){
  const path=farTracks[name],a=path[index-1],b=path[index+1];
  const run=norm([b[0]-a[0],0,b[1]-a[1]]);
  const front=side?mul(cross(Y,run),side):mul(run,-1);
  const [px,pz]=path[index],d=side?3.79:0;
  const x=px-front[0]*d,z=pz-front[2]*d;
  return villageFrame(x,z,farGround(x,z),atan2(-front[0],front[2]));
}
function funeralRoad(reserve){
  for(const [path,i,s,build] of roadScenes){
    const f=roadFrame(path,i,s);
    const ground=villageGroundAt(f.x,f.z,f.y,f.turn);
    const base=(x,z,w,d,h)=>{
      // Tile broad bases with thin capsules. A single capsule leaves
      // enough empty space at a corner to put the camera inside a wall.
      const strips=Math.ceil(min(w,d)/.52);
      for(let j=0;j<strips;j++){
        const dx=w>=d?w:w/strips,dz=d>w?d:d/strips;
        const a=x-w/2+(w<d?j*dx:0),b=z-d/2+(w>=d?j*dz:0);
        f.box(a,a+dx,b,b+dz,-1,h);
      }
      // Short runs of overlapping circles keep the edges and the
      // corners clear, without excluding grass from the whole path.
      const k=Math.ceil(w/d);
      for(let j=0;j<k;j++){
        const [a,,b]=f.p(x+w*((j+.5)/k-.5),0,z);
        reserve(a,b,.27+hypot(w/k,d)*.5);
      }
    };
    aside(farSeed('funeral/'+path+'/'+i),()=>villageIn(f,()=>build(ground,base,f.light)));
  }
}

// A lancet in one face of a gate pier, lit from within: old glass in small lozenge quarries, no
// two quite alike or lying quite flat, leaded together behind a deep bevelled frame. The light
// stands low behind the middle and dies away toward the points. t is the side the face is on.
function gateLancet(x,t,dark,bronze){
  const line=[[0,.62],[.262,1.31],[.262,2.22],[0,2.9],[-.262,2.22],[-.262,1.31]],n=[0,0,t];
  const inset=d=>line.map((p,i)=>{
    const a=line[(i+5)%6],b=line[(i+1)%6],l=(q,r)=>{const e=[r[0]-q[0],r[1]-q[1]],h=hypot(...e);return [-e[1]/h,e[0]/h]};
    const m=l(a,p),k=l(p,b),f=d/(1+m[0]*k[0]+m[1]*k[1]);
    return [p[0]+(m[0]+k[0])*f,p[1]+(m[1]+k[1])*f];
  });
  const P=([a,b],z)=>[x+a,b,z*t];
  // The frame: up from the stone, over a flat crest and steeply down to the glass.
  const steps=[[0,.39,.45],[.022,.452,.9],[.052,.462,1.25],[.086,.401,.5]];
  for(let j=1;j<steps.length;j++){
    const [d0,z0]=steps[j-1],[d1,z1,k]=steps[j],A=inset(d0),B=inset(d1);
    for(let i=0;i<6;i++){
      const e=(i+1)%6,q=[P(A[i],z0),P(A[e],z0),P(B[e],z1),P(B[i],z1)],m=norm(cross(sub(q[1],q[0]),sub(q[3],q[0])));
      face(...q,dot(m,n)<0?mul(m,-1):m,mul(j===2?bronze:tint(0x4a4550),j===2?.7:k),j===2?BRASS:SLATE,hypot(...sub(q[1],q[0])),.07,i,j);
    }
  }
  const bead=inset(.037);
  wire([...bead,bead[0]].map(p=>P(p,.466)),.011,bronze,BRASS,4);
  const hole=inset(.08),W=.098,H=.166,mid=1.765;
  // Cuts a polygon down to what lies inside the frame.
  const clip=poly=>{
    for(let i=0;i<6;i++){
      const a=hole[i],b=hole[(i+1)%6],f=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),out=[];
      for(let j=0;j<poly.length;j++){
        const p=poly[j],q=poly[(j+1)%poly.length],u=f(p),w=f(q);
        if(u>=0)out.push(p);
        if(u*w<0)out.push([mix(p[0],q[0],u/(u-w)),mix(p[1],q[1],u/(u-w))]);
      }
      poly=out;
    }
    return poly.filter((p,j)=>{const q=poly[(j+1)%poly.length];return hypot(p[0]-q[0],p[1]-q[1])>.004});
  };
  const glow=([a,b])=>exp(-((a/.24)**2))*(exp(-(((b-1.58)/.36)**2))+.42*exp(-(((b-1.95)/.62)**2)));
  const tones=[[.05,.235,.3],[.055,.27,.27],[.03,.13,.3],[.1,.32,.37],[.045,.19,.25],[.02,.09,.17]];
  for(let j=-7;j<=7;j++)for(let i=-2;i<=2;i++)if((i+j)%2===0){
    const c=[i*W,mid+j*H],poly=clip([[c[0]-W,c[1]],[c[0],c[1]-H],[c[0]+W,c[1]],[c[0],c[1]+H]]);
    if(poly.length<3)continue;
    const lost=farHash(i*7+j+floor(x*3),j*5+t)<.07,heart=!i&&!j;
    const base=heart?[.2,.022,.024]:mul(pick(tones),rnd(.4,1.05)),tilt=[rnd(-.1,.1),rnd(-.1,.1)],m=norm([tilt[0],tilt[1],t]);
    const o=mul(poly.reduce((a,p)=>[a[0]+p[0],a[1]+p[1]],[0,0]),1/poly.length);
    const lift=([a,b])=>.4045+.02*(tilt[0]*(a-c[0])+tilt[1]*(b-c[1]))/W;
    // Brightest at the middle of each quarry, where the glass was thickest poured.
    const tone=(p,k)=>mul(base,(lost?.05:.12+1.35*glow(p))*k);
    for(let e=0;e<poly.length;e++){
      const a=poly[e],b=poly[(e+1)%poly.length],tri=[[o,1.15],[a,rnd(.4,.7)],[b,rnd(.4,.7)]];
      if(abs((a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]))<1e-6)continue;
      if(((a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]))*t<0)tri.reverse();
      for(const [p,k] of tri)V(P(p,lift(p)),m,p[0]*3,p[1]*3,tone(p,k),LAMP);
    }
  }
  // The leads follow the quarries' edges in one run from side to side of the frame.
  const lead=tint(0x23232a);
  for(let k=-9;k<=9;k+=2)for(const s of [-1,1]){
    let span=null;
    // x/W + s·y/H = k, walked in fine steps and kept while it is inside.
    for(let g=0;g<=48;g++){
      const a=-.2+.4*g/48,p=[a,mid+s*(k-a/W)*H];
      const inside=hole.every((q,i)=>{const r=hole[(i+1)%6];return (r[0]-q[0])*(p[1]-q[1])-(r[1]-q[1])*(p[0]-q[0])>-.002});
      if(inside)span=span?[span[0],p]:[p,p];
    }
    if(span&&span[1][0]-span[0][0]>.02)tube(P(span[0],.414),P(span[1],.414),.008,.008,lead,IRON,4);
  }
  for(const b of [1.31,2.22])block(P([0,b],.424),[.37,0,0],[0,.024,0],[0,0,.016],mul(dark,.7),IRON);
  // Frost has left a little ice on the lowest bevel and hanging from the shoulders.
  for(let i=0;i<4;i++){
    const f=rnd(.1,.9),s=i%2?1:-1,q=P([s*mix(.262,.05,f),mix(1.31,.75,f)],.45);
    tube(at(q,Y,.01),at(q,Y,-rnd(.05,.16)),rnd(.008,.013),.001,tint(0xb9cfdd,.8),ICE,4);
  }
}
// The drop that hangs from the keystone: a cut stone with the same cold light in it, paler on
// the facets that face up.
function gateDrop(o){
  const rings=[[0,0,.35],[.07,.1,.7],[.132,.27,1.15],[.1,.4,.85],[0,.495,.5]],k=8;
  const p=(j,i)=>{const [r,y]=rings[j],a=(i+(j%2)*.5)/k*TAU;return [o[0]+r*cos(a),o[1]+y,o[2]+r*sin(a)]};
  for(let j=1;j<rings.length;j++)for(let i=0;i<k;i++){
    const odd=j%2,A=[j-1,i],B=[j-1,i+1],C=[j,i],D=[j,i+1];
    for(const t of odd?[[A,C,B],[B,C,D]]:[[A,C,D],[A,D,B]]){
      const q=t.map(e=>p(...e)),n=cross(sub(q[1],q[0]),sub(q[2],q[0]));
      if(hypot(...n)<1e-7)continue;
      const m=norm(n),out=dot(m,[q[0][0]+q[1][0]+q[2][0]-3*o[0],0,q[0][2]+q[1][2]+q[2][2]-3*o[2]])<0,cut=rnd(.45,1.3);
      for(const e of out?[0,2,1]:[0,1,2])V(q[e],out?mul(m,-1):m,q[e][0],q[e][1],mul([.045,.19,.245],rings[t[e][0]][2]*cut),LAMP);
    }
  }
}

// The gate leaves have gone from the old funeral road.
// A narrow arch of wedged voussoirs survives between the gateposts.
// Keep the middle open all the way up to the view of the clock.
function processionArch(ground,base){
  const slate=tint(0x545055),ash=tint(0x80766a),dark=tint(0x302e34);
  const bronze=tint(0xb3844c);
  const facePlane={o:[0,0,0],n:Z,u:X};
  for(const s of [-1,1]){
    const x=s*2.44;
    base(x,0,.948,1.03,4.36);
    const foot=min(-.27,ground(x-.5,-.53)-.131,ground(x-.5,.53)-.131,ground(x+.5,-.53)-.131,ground(x+.5,.53)-.131);
    box(x,(foot+.35)/2,0,1.026,.35-foot,1.09,slate,ROCK);
    box(x,.402,0,1.09,.129,1.146,ash,ROCK);
    box(x,1.743,0,.747,2.617,.75,dark,SLATE);
    for(let j=0;j<8;j++){
      box(x,.629+.324*j,0,.781,.311,.789,mul(ash,rnd(.58,.95)),ROCK);
    }
    for(const [y,w,c] of [[.52,.91,slate],[2.954,.88,slate],[3.093,1,ash],[3.21,1.08,slate]]){
      box(x,y,0,w,.119,w+.03,c,ROCK);
    }
    // Thin bronze outlines on the iron lancets, lit from within.
    for(const t of [-1,1]){
      aside(farSeed('gate/lancet'+s*t),()=>gateLancet(x,t,dark,bronze));
      skip(6); // Three bars used to cross the glass.
      for(const d of [-1,1]){
        const q=x+d*.336;
        lathe([q,.552,.368*t],[[.108,0],[.095,.252],[.065,.311],[.058,2.091],[.098,2.234],[.114,2.36]],6,slate,SLATE);
      }
    }
    box(x,3.491,0,.656,.53,.698,ash,ROCK);
    box(x,3.782,0,.755,.111,.789,slate,SLATE);
    lathe([x,3.829,0],[[.405,0],[.304,.28],[.249,.31],[.108,.88],[.145,.932],[0,1.276]],6,slate,SLATE);
    // The mitre at the apex is vertical. At the spring it is level.
    const edge=(t,d)=>[s*(.005+(2.226+d)*cos(t*PI*.5)),3.25+2.166*sin(t*PI*.39)+d*sin(t*PI*.5)];
    const trim=[];
    for(let j=0;j<10;j++){
      const a=j*.1,b=a+.1;
      const stone=[edge(a,0),edge(b,0),edge(b,.397),edge(a,.397)];
      const w=j===9?.42:rnd(.33,.365);
      villagePlate(facePlane,stone,w,-w,mul(ash,rnd(.65,1.08)),ROCK);
      const border=[edge(a,.066),edge(b,.066),edge(b,.162),edge(a,.162)];
      for(const t of [-1,1])villagePlate(facePlane,border,(w+.028)*t,(w-.005)*t,slate,SLATE);
      if(j>1&&j<9&&j%2===0){
        const [px,h]=edge(a+.05,.264);
        tube([px,h,-w-.025],[px,h,w+.025],.047,.047,bronze,BRASS,6,true);
      }
      if(!j)trim.push([...edge(0,.37),0]);
      trim.push([...edge(b,.37),0]);
    }
    wire(trim,.083,slate,SLATE,6);
  }
  // A suspended, faceted drop hanging from the keystone.
  const peak=3.25+2.166*sin(PI*.39);
  box(0,peak+.18,0,.149,.463,.917,slate,SLATE);
  lathe([0,peak+.37,0],[[.19,0],[.114,.109],[.069,.242],[.108,.318],[0,.595]],8,bronze,BRASS);
  tube([0,peak+.013,0],[0,peak-.271,0],.019,.019,dark,IRON,5);
  gateDrop([0,peak-.713,0]);
  for(const s of [-1,1]){
    wire([[0,peak-.18,0],[.221*s,peak-.432,0],[0,peak-.841,0]],.023,bronze,BRASS,5);
  }
}

// A rack for the passing bells, its trestles braced from both sides.
// The shortest cord ends in a frayed knot where a bell has been cut down.
function passingBells(ground,base){
  const oak=tint(0x594539),iron=tint(0x352e2b),rim=tint(0xc4915f);
  const claret=tint(0x742837);
  const beamHeight=4.26;
  for(const s of [-1,1]){
    const x=2.45*s;
    base(x,0,.48,2.53,beamHeight);
    post(x,2.18,0,.297,4.94,.319,oak,WOOD);
    for(const d of [-1,1]){
      const foot=ground(x,d*1.201);
      box(x,foot+.027,1.201*d,.497,.466,.49,tint(0x77716c),ROCK);
      beam([x,foot+.21,d*1.201],[x,2.53,0],.208,.195,oak,WOOD);
      // The braces must miss the end bells and their drops even at the
      // widest point of the bronze lip.
      beam([x,2.86,d*.065],[2.047*s,beamHeight,d*.065],.132,.121,oak);
    }
    for(const y of [.379,.552,2.56,3.03,4.037,4.493]){
      box(x,y,0,.32,.103,.349,iron,IRON);
      tube([x,y,-.182],[x,y,.182],.036,.036,rim,BRASS,6,true);
    }
    tube([x,4.558,0],[x,4.968,0],.253,.014,iron,IRON,4,true,PI/4);
  }
  box(0,beamHeight,0,5.967,.31,.293,mul(oak,.81));
  box(0,beamHeight+.18,0,6.021,.063,.327,iron,IRON);
  for(let i=-3;i<=3;i++){
    const x=i*.642,r=.291-.034*abs(i);
    const h=3.377+.165*cos(i*2.01);
    box(x,beamHeight,0,.078,.33,.33,iron,IRON);
    const top=[x,4.11,0];
    tube(top,[x,h+r*.44,0],.017,.017,iron,IRON,5);
    // Red burial tabs are folded over the beam towards the viewer.
    const end=h+.51;
    for(const d of [-1,1]){
      const tip=[x+d*.166,end-.15*(i%2),.271*d];
      wire([[x,4.333,d*.171],[x,4.119,d*.176],tip],.031,claret,CLOTH,4);
    }
    if(i===-2){
      for(const k of [-1,0,1])tube([x,h+.1,0],[x+.092*k,h-.263+.085*k,.091],.014,0,oak,WOOD,4);
      continue;
    }
    const p=[x,h,0],patina=tint(i%2?0x617062:0x977249);
    lathe(p,[[0,.208*r],[.4*r,.208*r],[.644*r,-.684*r],[.898*r,-r],
      [1.056*r,-r],[.761*r,-.686*r],[.543*r,.343*r],[.41*r,.53*r],[0,r*.53]],10,patina,BRASS);
    tube(at(p,Y,-.91*r),at(p,Y,-1.018*r),r*1.003,r*1.082,rim,BRASS,10);
    tube(at(p,Y,r*.25),at(p,Y,-r*1.16),.021,.021,iron,IRON,5);
    lump(at(p,Y,-r*1.157),[.065,.083,.065],iron,IRON,6,3,.01);
    aside(seed,()=>{
      tube(at(p,Y,r*.491),at(p,Y,r*.78),.073,.042,rim,BRASS,7,true);
      lathe(p,[[.572*r,.227*r],[.596*r,.235*r],[.581*r,.287*r],[.543*r,.301*r]],10,rim,BRASS);
    });
  }
}

// A box vault half buried in the hillside. The slab in front has slid
// sideways on its runners. The candles inside are behind the grille.
function vaultDoor(ground,base,light){
  const ash=tint(0x877b72),slate=tint(0x574e50),iron=tint(0x302832);
  const bronze=tint(0xb08349),wax=tint(0xe1ca9b);
  const wall={o:[0,0,0],u:X,n:Z};
  base(0,-.159,3.796,2.345,3.1);
  box(0,-.146,-.076,3.757,.677,2.361,slate,ROCK);
  box(0,.229,-.076,3.836,.146,2.439,ash,ROCK);
  box(0,1.119,-1.074,3.62,1.698,.311,iron,ROCK);
  for(const s of [-1,1]){
    const x=1.365*s;
    box(x,1.127,-.081,.861,1.711,1.933,slate,ROCK);
    for(let i=0;i<6;i++){
      box(x,.45+i*.283,-.094,.91,.272,2.011,mul(ash,rnd(.66,.964)),ROCK);
    }
    const col=[x,.285,.904];
    lathe(col,[[.237,0],[.21,.178],[.136,.237],[.114,1.288],[.171,1.404],[.237,1.426],[.26,1.676]],8,slate,SLATE);
    for(const y of [.252,1.259])tube(at(col,Y,y),at(col,Y,y+.066),.162,.157,bronze,BRASS,8,true);
    // Lidded urns before the edge of the roof.
    const urn=[s*1.617,2.184,.761];
    lathe(urn,[[.217,0],[.214,.082],[.082,.108],[.106,.197],[.219,.317],[.221,.49],[.131,.629],
      [.168,.685],[.18,.761],[.051,.806],[.065,.846],[0,.993]],8,mul(ash,.86),ROCK);
    tube(at(urn,Y,.461),at(urn,Y,.524),.231,.224,bronze,BRASS,8,true);
    for(const d of [-1,1])wire([[urn[0]+.137*d,2.786,.772],[urn[0]+.347*d,2.727,.772],
      [urn[0]+.293*d,2.58,.772],[urn[0]+.177*d,2.549,.772]],.026,bronze,BRASS,5);
  }
  box(0,2.016,-.173,3.838,.161,2.296,slate,SLATE);
  box(0,2.144,-.173,3.948,.097,2.367,ash,ROCK);
  const pediment=[[-1.377,2.179],[1.377,2.179],[0,2.942]];
  villagePlate(wall,pediment,.952,-1.278,slate,ROCK);
  for(const s of [-1,1]){
    villageMember(wall,s*1.474,2.187,0,2.994,.112,2.383,-1.311,ash,ROCK);
    villageMember(wall,s*.958,2.262,0,2.771,.047,.036,.95,bronze,BRASS);
  }
  tube([0,2.459,.944],[0,2.459,.998],.178,.168,bronze,BRASS,12,true);
  tube([0,2.459,.99],[0,2.459,1.012],.134,.129,iron,IRON,12,true);
  for(let i=0;i<5;i++){
    const a=TAU*i/5;
    tube([0,2.459,1.017],[.111*cos(a),2.459+.111*sin(a),1.017],.023,.011,ash,ROCK,4);
  }
  for(let i=-4;i<=4;i++){
    const x=i*.203;
    if(i===-1||i===0){
      tube([x,.294,.611],[x-.055,.48+.15*i,.611],.024,.021,iron,IRON,5,true);
      tube([x,1.948,.611],[x+.117,1.32+.125*i,.71],.025,.019,iron,IRON,5,true);
    }else tube([x,.294,.611],[x,1.966,.611],.026,.024,iron,IRON,5);
    if(i!==-1&&i!==0){
      box(x,1.32,.628,.065,.09,.064,bronze,BRASS);
      box(x,.679,.628,.065,.076,.064,bronze,BRASS);
    }
  }
  for(const [a,b] of [[-.961,-.318],[.137,.969]])for(const y of [1.317,.675]){
    box((a+b)*.5,y,.621,b-a,.04,.047,iron,IRON);
  }
  box(0,.63,-.487,1.942,.104,.946,mul(ash,.69),ROCK);
  box(0,.48,-.588,1.502,.352,.74,slate,ROCK);
  for(let j=0;j<8;j++){
    const x=-.725+j*.211,p=[x,.678,rnd(-.565,-.267)],q=at(p,Y,rnd(.099,.351));
    tube(p,q,.047,.041,wax,CLOTH,7,true);
    tube(q,at(q,Y,.031),.006,.005,iron,CHAR,4);
    if(j===2||j===4||j===7){
      tube(at(q,Y,.012),at(q,Y,.101),.019,0,[2.08,.518,.131],LAMP,6);
    }
  }
  light(-.327,.986,.138,[1.12,.347,.082],2.83);
  // A burial slab has been pushed clear of one of the gates.
  base(.596,1.497,.963,.742,1.86);
  const y0=ground(.596,1.816)-.054;
  const tilt=villageTilt(.596,y0,1.816,0,-.432,-.068);
  aside(seed,()=>{
    // The displaced cover bears against stops on its two runners.
    for(const s of [-1,1]){
      const x=.596+s*.291,foot=ground(x,1.822)-.143;
      box(x,(foot+y0+.128)/2,1.489,.128,y0+.128-foot,.919,mul(slate,.83),SLATE);
      box(x,y0+.113,1.899,.151,.168,.124,bronze,BRASS);
      const support=tilt.p(s*.284,1.611,-.072);
      beam([support[0],support[1],.604],support,.104,.074,iron,IRON);
    }
  });
  villageIn(tilt,()=>{
    box(0,.962,0,.778,1.933,.164,mul(ash,.83),ROCK);
    box(0,.988,.082,.611,1.576,.047,slate,SLATE);
    box(0,1.155,.119,.54,.085,.046,ash,ROCK);
    post(0,.948,.115,.079,1.29,.044,ash,ROCK);
  });
}

// The coach has lost the driver and both horses. Its body is level, but
// each axle follows the ground under its own pair of wheels; the springs
// connect the two. The velvet curtains frame the open, empty casket.
function emptyHearse(ground,base,light){
  const black=tint(0x29232c),oak=tint(0x563833),brass=tint(0xd39b53);
  const iron=tint(0x352d2d),velvet=tint(0x77243a),satin=tint(0xb39870);
  base(0,0,3.667,1.817,2.74);
  for(const side of [-1,1]){
    const x=side*1.153,r=side>0?.491:.574;
    const axle=s=>[x,ground(x,s*.834)+r-.013,s*.834];
    const a=axle(-1),b=axle(1);
    tube(a,b,.066,.066,iron,IRON,7);
    for(const d of [-1,1]){
      const p=axle(d);
      villageIn(villageFrame(x,p[2],p[1]-r,0),()=>villageWheel(r,0,oak));
      tube(at(p,Z,.098*d),at(p,Z,.121*d),.067,.044,brass,BRASS,8,true);
      const spring=[x,p[1],d*.524];
      for(const i of [-1,1]){
        const end=at([x,.848,d*.524],X,.385*i);
        beam(spring,end,.061,.101,iron,IRON);
        box(end[0],end[1],end[2],.112,.093,.154,brass,BRASS);
      }
    }
  }
  box(0,.903,0,3.366,.137,1.308,black);
  box(0,.98,0,3.456,.061,1.383,brass,BRASS);
  box(0,1.056,0,3.393,.098,1.327,oak);
  // Hexagonal shell in the plane of the bier. Leave the top open:
  // the gold beading runs along both the inner and outer rims.
  const outline=[[-1.207,-.287],[-.609,-.412],[1.084,-.214],[1.084,.214],[-.609,.412],[-1.207,.287]];
  const center=[-.021,1.11,0];
  for(let i=0;i<6;i++){
    const a=outline[i],b=outline[(i+1)%6];
    const atR=(v,k,y)=>[v[0]*k,y,v[1]*k];
    const p=atR(a,.918,1.11),q=atR(b,.918,1.11),u=atR(a,1,1.455),v=atR(b,1,1.455);
    for(const c of [center,q,p])V(c,Y,c[0],c[2],satin,CLOTH);
    // A mitred foot under the satin lining bears on the oak deck.
    villageQuad(atR(a,.94,1.094),atR(a,.932,1.133),atR(b,.932,1.133),atR(b,.94,1.094),black,WOOD);
    villageQuad(atR(a,.932,1.133),atR(a,.918,1.133),atR(b,.918,1.133),atR(b,.932,1.133),brass,BRASS);
    villageQuad(p,u,v,q,oak,WOOD,hypot(...sub(u,v)),.349);
    villageQuad(atR(b,.89,1.11),atR(b,.97,1.455),atR(a,.97,1.455),atR(a,.89,1.11),satin,CLOTH);
    beam(u,v,.044,.058,brass,BRASS);
    if(i===1||i===3)for(const f of [.19,.659]){
      const mount=t=>lerp(lerp(p,q,t),lerp(u,v,t),.56);
      const start=mount(f),end=mount(f+.159);
      const out=[0,-.074,i===1?-.059:.059];
      wire([start,add(start,out),add(end,out),end],.019,brass,BRASS,5);
      aside(seed,()=>{
        for(const h of [start,end])
          tube(at(h,Z,-.012*Math.sign(out[2])),at(h,Z,.013*Math.sign(out[2])),.049,.043,brass,BRASS,8,true);
      });
    }
  }
  for(const s of [-1,1]){
    const x=1.514*s;
    for(const d of [-1,1]){
      const o=[x,1.081,d*.551];
      lathe(o,[[.109,0],[.099,.138],[.063,.236],[.052,.99],[.103,1.191],[.095,1.345]],7,black,WOOD);
      for(const h of [.141,1.144])tube(at(o,Y,h),at(o,Y,h+.049),.092,.092,brass,BRASS,7,true);
      lathe([x,2.576,d*.551],[[.082,0],[.05,.138],[.09,.28],[0,.423]],7,brass,BRASS);
    }
    // Paired swags, pulled back to cords at the corners. Ripples are
    // modelled in the cloth so the frozen drapes read on both sides.
    const curtainPoint=(i,j)=>{
      const t=i/36,f=j/4;
      const sag=.5-.5*cos(t*TAU*2);
      const x=mix(-1.509,1.509,t),z=(.598+.043*cos(t*TAU*12)+.042*sag*f)*s;
      return [x,2.411-f*(.179+sag*.362+.048*sin(t*TAU*12)),z];
    };
    for(let i=0;i<36;i++){
      for(let j=0;j<4;j++){
        const p=curtainPoint(i,j),q=curtainPoint(i+1,j),r=curtainPoint(i+1,j+1),v=curtainPoint(i,j+1);
        const n=norm(cross(sub(v,p),sub(q,p)));
        face(p,q,r,v,mul(n,s),velvet,CLOTH,.088,.118);
      }
      tube(curtainPoint(i,4),curtainPoint(i+1,4),.017,.017,brass,BRASS,4);
    }
    for(const d of [-1,1]){
      const knob=[1.486*d,1.724,.62*s];
      for(let j=0;j<6;j++){
        const a=[d*(1.497-.073*j),2.375,s*(.551+.045*(j%2))];
        const b=at(knob,X,-d*.019*j),c=[d*(1.484-.037*j),1.138+.12*sin(j),a[2]];
        const w=[.082,0,0];
        face(a,add(a,w),add(b,w),b,mul(Z,s),velvet,CLOTH);
        face(b,add(b,w),add(c,w),c,mul(Z,s),mul(velvet,.823),CLOTH);
      }
      tube(at(knob,X,-d*.117),at(knob,X,.093*d),.027,.027,brass,BRASS,5,true);
    }
  }
  box(0,2.449,0,3.431,.139,1.429,black);
  box(0,2.523,0,3.481,.034,1.482,brass,BRASS);
  box(0,2.578,0,3.266,.098,1.298,black);
  for(const d of [-1,1]){
    beam([-1.59,2.616,.579*d],[1.59,2.616,.579*d],.05,.05,brass,BRASS);
    const foot=[1.617,1.388,.42*d];
    tube([1.523,1.491,.514*d],at(foot,Y,.103),.024,.026,brass,BRASS,5);
    lathe(foot,[[0,0],[.097,.069],[.078,.11],[.077,.359],[.117,.412],[0,.484]],6,iron,IRON);
    tube(at(foot,Y,.095),at(foot,Y,.354),.088,.089,[1.14,.334,.094],LAMP,6);
    aside(seed,()=>{
      for(let i=0;i<6;i++){
        const a=i*TAU/6;
        const p=add(foot,[.091*cos(a),0,.091*sin(a)]);
        tube(at(p,Y,.088),at(p,Y,.377),.011,.011,iron,IRON,4);
      }
    });
  }
  lathe([0,2.617,0],[[.189,0],[.156,.157],[.067,.196],[.117,.313],[.085,.423],[0,.551]],8,black,IRON);
  tube([0,2.934,0],[0,2.966,0],.121,.116,brass,BRASS,8,true);
  light(1.41,1.71,.718,[.864,.35,.099],3.6);
}

// An abandoned clinker hull on the inland track. Half the facing planks
// are missing, exposing the ribs. Sample the same cross-section for the
// cradle, the thwarts, and both skins of the hull.
function boatCradle(ground,base){
  base(0,0,4.756,1.746,1.393);
  const oak=tint(0x674933),tar=tint(0x383333),blue=tint(0x455265);
  const bone=tint(0xb5a584),iron=tint(0x514745);
  const hull=(i,j,d,offset=0)=>{
    const t=(i-6)/6,x=2.333*t,h=j*.2;
    const width=(.086+.745*(1-t*t))*(.199+.801*sin(h*1.513));
    return [x,.364+.89*h+.372*t*t,d*(width+offset)];
  };
  for(let i=0;i<12;i++){
    const a=hull(i,0,1),b=hull(i+1,0,1);
    beam([a[0],a[1]-.018,0],[b[0],b[1]-.018,0],.143,.374,tar);
    for(const d of [-1,1]){
      beam(hull(i,5,d),hull(i+1,5,d),.103,.119,tar);
      for(let j=0;j<5;j++){
        if(d===1&&j>0&&i>=3+(j%3)&&i<=9-j%2)continue;
        const p=hull(i,j,d),q=hull(i+1,j,d),r=hull(i+1,j+1,d),v=hull(i,j+1,d);
        const n=mul(norm(cross(sub(q,p),sub(v,p))),d);
        const col=mul(j===4?blue:oak,rnd(.721,1.068));
        face(p,q,r,v,n,col,WOOD,.393,.185);
        const shadow=at(p,n,.018),other=at(q,n,.018);
        face(shadow,other,at(q,Y,.03),at(p,Y,.03),n,tar,WOOD,.39,.03);
        if(j===4)face(at(v,n,.009),at(r,n,.009),at(at(r,n,.011),Y,-.079),
          at(at(v,n,.011),Y,-.079),n,bone,WOOD,.39,.079);
      }
    }
  }
  for(let i=1;i<12;i++){
    for(const d of [-1,1]){
      for(let j=0;j<5;j++){
        const a=hull(i,j,d,-.028),b=hull(i,j+1,d,-.028);
        tube(a,b,.044,.044,mul(oak,.669),WOOD,4,false,PI/4);
      }
      const p=hull(i,5,d);
      tube(at(p,Y,.039),at(p,Y,.071),.022,.017,iron,IRON,5,true);
    }
    if(i===3||i===8){
      const a=hull(i,3,-1),b=hull(i,3,1);
      beam(a,b,.065,.26,oak);
    }
  }
  for(const i of [0,12]){
    const p=hull(i,0,1),q=hull(i,5,1);
    post(p[0],(p[1]+q[1])*.5,0,.166,q[1]-p[1]+.352,.189,tar);
  }
  for(const i of [3,9]){
    const keel=hull(i,0,1),x=keel[0];
    box(x,keel[1]-.135,0,.241,.153,1.814,tar);
    for(const s of [-1,1]){
      const z=s*.69,y0=ground(x,z)-.132;
      post(x,(keel[1]-.192+y0)*.5,z,.254,keel[1]-.192-y0,.258,tar);
      const p=[x,keel[1]-.11,.796*s],q=hull(i,2,s,.04);
      beam(p,q,.107,.161,mul(oak,.8));
    }
  }
  // A lone oar caught between the thwarts. Align the blade with the
  // shaft rather than lowering it through the keel.
  const a=at(hull(3,3,-1),Z,.38),b=at(hull(8,3,1),Z,-.539);
  const o=at(a,Y,.061),p=at(b,Y,.072),axis=norm(sub(p,o));
  const end=at(p,axis,.151);
  tube(at(o,axis,-.282),end,.027,.042,bone,WOOD,7,true);
  // Taper the blade inside the remaining starboard planks.
  const side=norm(cross(axis,Y)),up=cross(side,axis);
  const edge=(x,w)=>at(at(at(end,axis,x),side,w),up,.021);
  const blade=[[-.022,.034],[.247,.069],[.461,.084],[.531,.086],[.616,.071],[.648,.052]];
  for(let j=1;j<blade.length;j++){
    const [x,w]=blade[j-1],[y,v]=blade[j];
    villageSlab(edge(x,-w),edge(x,w),edge(y,v),edge(y,-v),.042,j===3?blue:oak,WOOD,w+v,y-x);
  }
  aside(seed,()=>{
    tube(at(end,axis,-.049),end,.046,.046,iron,IRON,7);
    for(const pt of [o,p]){
      const eye=(s,h)=>at(at(pt,side,s),Y,h);
      wire([eye(-.064,-.044),eye(-.057,.038),eye(0,.065),eye(.057,.038),eye(.064,-.044)],.007,iron,IRON,5);
    }
  });
  skip(4);
}

// A discharged anchor hangs in the high-water mark frame. Each fluke
// has its own pointed palm, and the stock passes through the shank.
function tideMarker(ground,base){
  const wood=tint(0x524238),iron=tint(0x3c3940),bronze=tint(0xb68e64);
  const stone=tint(0x76716b),copper=tint(0x617876);
  const wall={o:[0,0,0],u:X,n:Z};
  base(0,0,2.67,1.176,2.885);
  box(0,-.036,0,2.701,.584,1.283,stone,ROCK);
  box(0,.262,0,2.819,.116,1.338,mul(stone,.767),SLATE);
  for(const s of [-1,1]){
    const x=1.132*s;
    post(x,1.617,0,.246,2.763,.266,wood);
    for(const y of [.361,.553,2.434,2.919])box(x,y,0,.277,.087,.291,iron,IRON);
    lathe([x,2.983,0],[[.196,0],[.093,.164],[.116,.224],[0,.492]],6,copper,BRASS);
    beam([x,2.283,0],[.699*s,2.69,0],.105,.114,wood);
    for(let j=0;j<13;j++){
      const y=.844+j*.109;
      box(x,y,.138,j%4===0?.177:.087,.019,.022,bronze,BRASS);
    }
  }
  box(0,2.692,0,2.943,.272,.245,wood);
  box(0,2.834,0,2.973,.048,.27,copper,BRASS);
  const eye=[0,2.332,0];
  tube([0,2.73,0],at(eye,Y,.146),.022,.022,iron,IRON,6);
  wire(Array.from({length:13},(_,i)=>at(eye,[cos(i*PI/6),sin(i*PI/6),0],.151)),.042,bronze,BRASS,5);
  tube([0,2.227,0],[0,.618,0],.069,.091,iron,IRON,8,true);
  box(0,2.018,0,1.369,.126,.119,copper,BRASS);
  for(const s of [-1,1]){
    const arm=[[.009,.58],[.345,.675],[.578,.862],[.742,1.113]];
    const top=(v,dy=0)=>[v[0]*s,v[1]+dy];
    for(let i=1;i<arm.length;i++){
      const a=arm[i-1],b=arm[i];
      villagePlate(wall,[top(a),top(b),top(b,.127),top(a,.127)],.082,-.082,iron,IRON);
    }
    villagePlate(wall,[[s*.478,1.157],[s*.793,1.431],[s*.862,1.001]],.094,-.094,copper,BRASS);
    box(.643*s,2.019,0,.053,.14,.142,bronze,BRASS);
    const a=[s*1.129,2.094,.13],b=[s*.551,2.016,.062];
    const rope=[];
    for(let j=0;j<=7;j++){
      const t=j/7;
      rope.push(at(lerp(a,b,t),Y,-.382*4*t*(1-t)));
    }
    wire(rope,.017,bronze,BRASS,4);
  }
}

// A roof for travellers walking to the halt. The train never comes.
// The opening faces the track. Keep the floor earth, and register the
// bench separately so the player can step in under the overhang.
function porterShelter(ground,base,light){
  const slate=tint(0x4a4750),oak=tint(0x5b4739),wood=tint(0x433933);
  const iron=tint(0x342d31),brass=tint(0xc3935a),paper=tint(0xbbac86);
  const W={o:[0,0,0],u:X,n:Z};
  base(0,-.871,3.724,.23,2.607);
  base(0,-.402,3.232,.508,.61);
  for(const z of [-1.105,1.105]){
    post(0,2.827,z,.084,.941,.114,oak);
    box(0,2.385,z,3.485,.147,.171,oak);
  }
  for(const z of [-.566,-.313])box(0,.542,z,3.192,.076,.241,oak);
  const roof=x=>3.377-abs(x)*(1.036/2.183);
  for(let i=0;i<19;i++){
    const x=(i-9)*.177,low=ground(x,-.884)-.154,high=roof(x)-.062;
    post(x,(low+high)/2,-.884,.173,high-low,.081,mul(oak,rnd(.81,1.107)));
  }
  for(const d of [-1,1]){
    const x=1.742*d;
    base(x,0,.258,1.928,2.39);
    for(const z of [-.871,.867]){
      const foot=ground(x,z);
      box(x,foot+.077,z,.434,.573,.419,slate,SLATE);
      post(x,1.354+foot*.5,z,.177,2.199-foot,.194,wood);
      for(const y of [foot+.379,2.114,2.433])box(x,y,z,.194,.087,.206,iron,IRON);
      beam([x,1.794,z],[1.082*d,2.392,Math.sign(z)*1.105],.099,.103,oak);
    }
    box(x,2.374,0,.242,.21,2.388,wood);
    for(let j=0;j<3;j++)block([x,.478+j*.257,0],[0,0,1.771],[0,.251,0],[.089,0,0],oak);
    block([x,1.139,0],[0,0,1.759],[0,.097,0],[.191,0,0],wood);
    for(let j=0;j<6;j++){
      const z=-.629+.252*j;
      const y0=ground(x,z)-.106;
      post(x,(.364+y0)*.5,z,.073,.364-y0,.079,iron,IRON);
      post(x,1.739,z,.064,1.11,.064,wood);
    }
    for(const z of [-1.105,1.105]){
      beam([0,3.306,z],[2.128*d,2.293,z],.151,.12,wood);
    }
    const l=1.234*d;
    villageSlab([0,3.377,-l],[0,3.377,l],[2.183*d,2.341,l],[2.183*d,2.341,-l],.071,slate,SLATE,2.47,2.417);
    aside(seed,()=>{
      box(2.156*d,2.297,0,.058,.128,2.514,wood);
      for(const z of [-.561,0,.561])beam([0,3.233,z],[2.105*d,2.233,z],.129,.083,oak);
      for(const z of [-1.105,1.105]){
        tube([x,2.376,z-.102],[x,2.376,z+.102],.026,.026,brass,BRASS,6,true);
        beam([0,2.442,z],[.773*d,2.895,z],.076,.074,oak);
      }
    });
    // Cast brackets and the seat below the timetable.
    for(const z of [-.566,-.313]){
      const q=1.375*d,y0=ground(q,z)-.143;
      post(q,(.463+y0)*.5,z,.084,.463-y0,.088,iron,IRON);
      box(q,.469,z,.132,.114,.242,iron,IRON);
    }
  }
  tube([0,3.346,-1.273],[0,3.346,1.273],.066,.066,iron,IRON,6,true);
  villageHangingLantern([0,2.334,1.105],.311);
  light(0,1.984,.942,[1.039,.594,.276],3.8);
  // An old timetable with an engraved line diagram on its other half.
  villageBlock(W,0,1.629,-.791,1.277,1.198,.138,wood);
  villageBlock(W,0,1.629,-.708,1.152,1.073,.041,paper,CLOTH);
  for(let j=0;j<12;j++){
    const y=1.237+j*.067;
    villageBlock(W,-.282,y,-.687,rnd(.252,.445),.016,.012,iron,IRON);
    if(j%3===0)villageBlock(W,.299,y,-.688,.311,.012,.014,slate,SLATE);
  }
  wire([[.133,1.198,-.668],[.291,1.482,-.668],[.273,1.834,-.668],[.466,2.044,-.668]],.018,tint(0x801e28),CLOTH,4);
  for(const [x,y] of [[.133,1.198],[.291,1.482],[.273,1.834],[.466,2.044]]){
    tube([x,y,-.686],[x,y,-.654],.039,.037,brass,BRASS,6,true);
  }
  // Luggage with corner guards and a bent leather handle.
  const leather=tint(0x71392c);
  box(-.65,.841,-.456,.896,.53,.408,leather,CLOTH);
  for(const s of [-1,1]){
    box(-.65+s*.292,.84,-.456,.052,.542,.426,wood);
    box(-.65+s*.292,.844,-.231,.079,.097,.031,brass,BRASS);
    for(const y of [.611,1.073])box(-.65+s*.419,y,-.265,.079,.084,.077,brass,BRASS);
  }
  wire([[-.815,1.099,-.467],[-.747,1.196,-.467],[-.549,1.196,-.467],[-.486,1.099,-.467]],.025,wood,CLOTH,6);
  aside(seed,()=>{
    for(const s of [-1,1]){
      box(.601*s,1.629,-.704,.053,1.127,.061,oak);
      box(0,1.629+s*.554,-.701,1.276,.044,.068,oak);
      for(const y of [1.153,2.102])tube([.604*s,y,-.693],[.604*s,y,-.655],.016,.014,brass,BRASS,6,true);
      box(-.65+s*.158,1.105,-.467,.086,.024,.091,brass,BRASS);
    }
    box(-.65,.905,-.456,.902,.021,.416,wood);
    box(-.65,.845,-.239,.106,.097,.024,brass,BRASS);
    box(-.65,.843,-.225,.019,.038,.006,iron,IRON);
    for(const y of [.443,.338])box(0,y,-.554,2.735,.058,.062,mul(oak,.7));
  });
}

// ---- The country: lamps along the paths, trees wherever the sites leave room, stones,
// brush, fallen wood and frost grass.
function country(){
  const {clear,reserve}=countrySpacing();
  reserve(...burntFountain,1.681);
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
        // The trail doglegs just before the bridge. The ordinary track
        // normal puts its lamp in the middle of the straight approach.
        // Seat it on the east bank, a metre back from the north guy.
        if(t===farTracks.ravine&&k===1)lamp(bx+2.36,bz+1.9);
        else lamp(bx+px,bz+pz,k===1||k===t.length-1||count%5!==3);
        run=0;count++;
      }
    }
  }
  for(const site of vigilSites)aside(farSeed('vigil/'+site[0]),()=>waysideVigil(site,clear,reserve));
  funeralRoad(reserve);
  burialPlots(reserve);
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
