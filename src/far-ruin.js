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
  for(const band of farBands){
    const half=band[1],d=abs(z-band[0]);
    if(d<=half)return 1;
    if(d<half+4)open=max(open,1-smooth(half,half+4,d));
  }
  // Asked for every tuft and tree, and most stand well outside every ring: the square of the
  // distance settles those, and the ones well inside. It is smooth(.85, 1.15) in between.
  for(const ring of farClearings){
    const u=(x-ring[0])/ring[2];
    if(u*u>=1.3225)continue;
    const v=(z-ring[1])/ring[3],d=u*u+v*v;
    if(d<=.7225)return 1;
    if(d<1.3225)open=max(open,1-smooth(.85,1.15,hypot(u,v)));
  }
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
  const segs=[],feet=[];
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
    feet.push({f,L:hypot(e[0],e[2]),seg:segs[segs.length-1]});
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
  // The first so many pieces are the trunk; feet are the roots, by direction and reach.
  return Object.assign(segs,{kind,feet,trunk:steps});
}
// Joins the pieces of each limb of a skeleton back into one line, so that it can be drawn
// as a single skin: {order, p: points, r: radii}.
function farLimbs(segs){
  const open=new Map(),limbs=[];
  for(const [a,b,ra,rb,order] of segs){
    const key=a.join();
    let limb=open.get(key);
    if(limb&&limb.order===order)open.delete(key);
    else limbs.push(limb={order,p:[a],r:[ra]});
    limb.p.push(b);limb.r.push(rb);open.set(b.join(),limb);
  }
  return limbs;
}
// A round limb through points with its radius at each. Neighbouring pieces share their
// rings, so a bend never opens; a last radius of nothing closes it to a point.
// Gives back its first and last rings.
function farSweep(points,radii,sides,col,mat=BARK){
  const end=points.length-1,s=rnd(0,9),t=rnd(0,9);
  let x,prev,first,run=0;
  for(let i=0;i<=end;i++){
    const d=norm(sub(points[min(end,i+1)],points[max(0,i-1)]));
    x=x?norm(at(x,d,-dot(x,d))):norm(cross(d,abs(d[1])<.92?Y:Z));
    const y=cross(x,d),ring=[],tone=typeof col==='function'?col(i,points[i]):col;
    if(i)run+=hypot(...sub(points[i],points[i-1]));
    for(let j=0;j<=sides;j++){
      const f=j*TAU/sides,n=add(mul(x,cos(f)),mul(y,sin(f)));
      ring.push([at(points[i],n,radii[i]),n,s+run,t+radii[0]*f,tone,mat]);
      if(!prev||!j)continue;
      if(radii[i]){V(...prev[j-1]);V(...ring[j-1]);V(...ring[j])}
      V(...prev[j-1]);V(...ring[j]);V(...prev[j]);
    }
    prev=ring;first??=ring;
  }
  return [first,prev];
}
// A constant section with a continuous grain through each bend. Keep
// the random sequence of the separate lengths of wire it replaces.
function farMoulding(points,r,col,m=SLATE,k=5){
  farSweep(points,points.map(()=>r),k,col,m);
  skip(2*(points.length-2));
}
// The same line with a point set on the curve between every two.
function farBend({p,r}){
  const P=[p[0]],R=[r[0]],q=i=>p[clamp(i,0,p.length-1)];
  for(let i=1;i<p.length;i++){
    P.push(sub(mul(add(p[i-1],p[i]),.5625),mul(add(q(i-2),q(i+1)),.0625)),p[i]);
    R.push((r[i-1]+r[i])*.5,r[i]);
  }
  return [P,R];
}
// A twig too fine for a tube: one sliver, w across where it leaves a and nothing at b. It
// stands on edge, which is how it shows from the ground. rime is how far its light side
// turns up to where the frost settles. A long one can bend at knee, where it is still over
// half as wide.
function farTwig(a,b,w,col,rime=.2,knee=null){
  const d=sub(b,a),up=[rnd(-.7,.7),1,rnd(-.7,.7)],n=norm(cross(d,up)),s=mul(norm(cross(n,d)),w*.5);
  const lit=norm(add(n[2]>0?mul(n,-1):n,[0,rime,0]));
  let l=[sub(a,s),0,0],r=[add(a,s),0,w];
  const put=(...q)=>{for(const [p,u,v] of q)V(p,lit,u,v,col,BARK)};
  if(knee){
    const L=[at(knee,s,-.6),.5,.2*w],R=[at(knee,s,.6),.5,.8*w];
    put(l,r,R,l,R,L);l=L;r=R;
  }
  put(l,r,[b,1,0]);
}
// The girth of an upright trunk at t pieces up it, on the side a: ribbed, and spread at the
// foot into a buttress over every root.
function farGirth(segs,t,a){
  const i=clamp(floor(t),0,segs.trunk-1),[A,B,r0,r1]=segs[i],y=mix(A[1],B[1],t-i),R=segs[1][2];
  let foot=0;
  for(const {f} of segs.feet)foot+=max(0,cos(a-f))**7;
  return mix(r0,r1,t-i)*(1+.05*sin(a*3+y*.7)+.028*sin(a*7-y*1.9))+R*exp(-2.7*max(0,y+.05))*(.16+.62*foot);
}
const farTrunkRings=[[0,.12,.24,.4,.6,.9,1.3,1.9,2.7,3.6,4.6,5.7,6.8,8],[0,.2,.55,1.3,2.8,5,8],[0,.6,3.5,8],[0,.9,8]];
// Draws a skeleton at level lod: 0 all of it down to the twigs, 1 its branches, 2 the trunk
// and limbs with the crown in slivers, broad enough to read on a far hill. boughs hangs a
// dead conifer with what is left of its ragged foliage. A level spends the random numbers of
// what it leaves out too, so whatever it draws stands where the others have it.
function farTreeEmit(segs,lod,col,boughs=false){
  const {feet,trunk}=segs,widen=[0,.008,.03][lod],standing=!!feet;
  const roots=new Set(standing?feet.map(f=>f.seg):[]),limbs=farLimbs(segs.filter(s=>!roots.has(s)));
  const spar=segs.kind==='spar';
  let top=null;
  if(standing){
    // One fluted trunk. Soot climbs it from where the ground fire passed.
    const sides=[14,7,3][lod],R=segs[0][2];
    let prev;
    for(const k of farTrunkRings[lod>1&&spar?3:lod]){
      const t=k*trunk/8,i=min(trunk-1,floor(t)),o=lerp(segs[i][0],segs[i][1],t-i),ring=[];
      const tone=mul(col,.48+.59*smooth(-.1,2.15,o[1])),slope=.02+.6*exp(-3*max(0,o[1]));
      for(let j=0;j<=sides;j++){
        const f=TAU*j/sides;
        ring.push([at(o,dir(f),farGirth(segs,t,f)+widen),norm(dir(f,slope)),o[1],R*f,tone,BARK]);
        if(prev&&j){
          V(...prev[j-1]);V(...ring[j-1]);V(...ring[j]);
          V(...prev[j-1]);V(...ring[j]);V(...prev[j]);
        }
      }
      prev=ring;
    }
    top=prev;
    for(const {f,L} of feet)farRoot(f,L,R,lod,mul(col,.52),rnd(-.9,.9),rnd(-.2,-.1));
  }
  let nth=0;
  // The limb in two pieces, or the one it has, drawn down to a point.
  const spare=({p,r},wide,collar=1)=>{
    const k=p.length-1,on=k>1?[0,k>>1,k]:[0,k];
    return [on.map(i=>p[i]),on.map((i,j)=>i===k?0:(j?r[i]:r[i]*collar)+wide*(j?.7:1))];
  };
  for(const limb of limbs){
    const {order,p,r}=limb,last=p.length-1,tip=p[last];
    if(!order){
      if(!standing)farSweep(p,r.map(q=>q+widen),[9,7,4][lod],col);
      continue;
    }
    nth++;
    if(spar&&last===1){
      // A dead bough sags along its length and lifts a little at the end.
      const L=hypot(...sub(tip,p[0])),end=at(tip,Y,L*.1),bow=t=>at(lerp(p[0],tip,t),Y,L*(.1*t-.2*t*(1-t)));
      if(lod<2&&order<3)farSweep(lod?[p[0],end]:[p[0],bow(.26),bow(.52),bow(.77),end],lod?[r[0]*1.15+widen,0]:[r[0]*1.3,r[0]*.95,r[0]*.7,r[0]*.42,0],lod||order===2?3:4,col);
      else if(lod<2)farTwig(p[0],tip,r[0]*2+widen,col);
      else if(!boughs&&nth%2)farTwig(p[0],end,r[0]*2+widen*2.7,col);
      else skip(2);
      continue;
    }
    if(lod===0){
      if(order===1){
        const [P,R]=farBend(limb);
        // The collar where the limb leaves the trunk.
        R[0]*=1.45;R[1]*=1.1;
        farSweep(P,R,6,col);
      }else if(order===2)farSweep(p,r,4,col);
      else farSweep(...spare(limb,0),3,col);
    }else if(lod===1){
      if(order===1)farSweep(p,r.map((q,i)=>q*(i?1:1.3)+widen),4,col);
      else if(order===2)farSweep(...spare(limb,widen),3,col);
      else farTwig(p[0],tip,r[0]*2+widen*1.4,col);
    }else if(order===1)farSweep(...spare(limb,widen,1.2),3,col);
    else if(order===2||nth%2)farTwig(p[0],tip,r[0]*2+widen*1.8,col);
    else skip(2);
  }
  if(segs.kind!=='snag')aside(farSeed('spray')+limbs.length,()=>farSpray(limbs,lod,col,spar,boughs));
  if(standing&&lod<2)aside(farSeed('stubs')+limbs.length,()=>farStubs(segs,lod,col));
  return top;
}
// A root leaves its buttress on a shoulder, snakes over the ground and goes under. wander is
// how far it strays to one side, and those that stray one way throw off a second. top is how
// high it leaves the trunk, which on a stump has to stay under the cut.
function farRoot(f,L,R,lod,col,wander,sink,top=R*1.05){
  const u=dir(f),v=dir(f+PI*.5),p=(r,y,w=0)=>at(at([0,y,0],u,r),v,w),w=R*wander;
  if(lod){
    if(lod<2)farSweep([p(R*.55,top),p(R*1.6,R*.22,w*.1),p(L*1.1,sink,w)],[R*.42,R*.27,0],3,col);else skip(2);
    if(w>0)skip(2);
    return;
  }
  farSweep([p(R*.55,top),p(R*1.15,R*.44),p(R*1.9,R*.15,w*.12),p(L*.7,.012,w*.55),p(L*1.1,sink,w)],[R*.46,R*.36,R*.25,R*.13,.02],6,col);
  if(w>0)farSweep([p(R*1.35,R*.5),p(L*.62,.02,-L*.24),p(L*.88,-.14,-L*.46)],[R*.26,R*.13,0],4,col);
}
// The haze of twigs at the ends of the limbs, and what hangs from a dead conifer's boughs.
// Farther levels keep fewer and make them broader, so the crown holds its weight.
function farSpray(limbs,lod,col,spar,boughs){
  const every=(spar?[1,3,1e9]:[1,2,7])[lod],w=[.017,.026,.085][lod],dark=mul(col,.8),needle=tint(0x2f2c22,.8);
  let k=0;
  for(const {order,p,r} of limbs){
    if(!order||r[0]>.09&&p.length<3)continue;
    const last=p.length-1,tip=p[last],L=hypot(...sub(tip,p[0])),run=norm(sub(tip,p[last-1]));
    if(spar){
      if(order>2)continue;
      const side=norm(cross(run,Y)),seat=t=>add(lerp(p[0],tip,t),[0,L*(.1*t-.2*t*(1-t)),0]);
      if(boughs){
        // Ragged, frost-bitten foliage: flat sprays along the bough and a fringe below it. Level
        // 1 keeps four of the seven, two a side. Level 2 has a blade from the trunk to the tip
        // that sags to the middle of one spray, and on a long bough the end of another as a
        // tooth below it, so the sky still shows between the boughs.
        const long=L>1.6,blade=(a,b,c,rime)=>{
          const n=norm(cross(sub(c,a),Y)),lit=norm(add(n[2]>0?mul(n,-1):n,[0,rime,0]));
          for(const q of [a,b,c])V(q,lit,q[0]+q[2],q[1],rime<.5?needle:dark,BARK);
        };
        for(let j=0;j<7;j++){
          const t=.12+.8*(j+rnd(0,.8))/7,s=j%2?1:-1,f=(1.15-t)*L*rnd(.36,.62),low=-f*rnd(.1,.75);
          const a=seat(t),b=at(at(at(a,run,f*.75),side,s*f*.62),Y,low);
          if(!lod||lod===1&&![1,4,6].includes(j)){farTwig(a,b,(lod?.13:.075)*(.5+.5*min(1.6,L)),j%3?needle:dark,j%3?.15:.8);continue}
          skip(2);
          if(lod===1)continue;
          if(j===(long?3:0))blade(seat(long?.25:0),seat(1),lerp(a,b,.6),k++%2?.15:.8);
          else if(j===2&&long)blade(seat(0),seat(.33),b,.15);
        }
        continue;
      }
      // Bare branchlets that droop from either side.
      const n=order===1?4:3;
      for(let j=0;j<n;j++){
        const t=.25+.7*(j+rnd(0,.9))/n,f=L*rnd(.16,.34)*(1.2-t*.5),s=j%2?1:-1;
        const b=at(at(at(seat(t),run,f*.7),side,s*f*.55),Y,-f*rnd(.15,.8));
        if(k++%every===0)farTwig(seat(t),b,w,col);else skip(2);
      }
      continue;
    }
    // One long twig from near the tip, then shorter ones back along the limb, each forked.
    const n=order===1?2:3;
    for(let j=0;j<n;j++){
      const t=(j?rnd(.35,.95):1)*last,i=min(last-1,floor(t)),a=lerp(p[i],p[i+1],t-i);
      const out=norm([run[0]*.9+rnd(-.9,.9),run[1]*.7+rnd(-.35,.85),run[2]*.9+rnd(-.9,.9)]);
      const f=clamp(L*rnd(.3,.62),.24,1.15),b=at(a,out,f),fork=[rnd(.3,.75),rnd(.3,.75)],bend=[0,1].map(()=>norm(add(out,[rnd(-.8,.8),rnd(-.5,.8),rnd(-.8,.8)])));
      if(k++%every){skip(6);continue}
      farTwig(a,b,w+(lod?r[0]*.5:0),col,.45);
      if(lod)skip(4);
      else for(const e of [0,1]){const o=lerp(a,b,fork[e]);farTwig(o,at(o,bend[e],f*(1-fork[e]*.5)*.6),w*.7,col,.5)}
    }
  }
}
// Snapped-off limbs: short stubs up the trunk with pale broken ends.
function farStubs(segs,lod,col){
  if(segs.kind==='whip')return;
  const count=segs.kind==='spar'?3:4;
  for(let j=0;j<count;j++){
    const t=rnd(1.1,segs.trunk*.62),a=rnd(0,TAU),i=floor(t),R=farGirth(segs,t,a),r=min(.075,R*rnd(.2,.36)),L=rnd(.1,.34);
    const o=lerp(segs[i][0],segs[i][1],t-i),d=norm(dir(a,rnd(.1,.7))),p=at(o,dir(a),R*.7),q=at(p,d,R*.3+L);
    const cut=farSweep([p,q],[r*1.35,r],lod?3:5,col);
    if(lod)skip(10);else farSnap(cut[1],d,col,r*1.6);
  }
}
// Bark has pulled away in narrow strips near the burn line. Use the
// same tapered axis as the trunk instead of assuming a vertical cylinder.
// Only a handful of close tree instances ever use these faces.
function splitBark(segs,kind,col){
  const sap=mul(col,1.96),scorch=mul(col,.436);
  const seat=(t,a,lift=0)=>{
    const i=floor(t),[A,B]=segs[i];
    return at(lerp(A,B,t-i),dir(a),farGirth(segs,t,a)+lift);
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
          face(prev[k],next[k],next[k+1],prev[k+1],n,scorch,BARK,.24,.06,i*.24,k*.06);
          face(prev[k+3],next[k+3],next[k+4],prev[k+4],n,k===0?sap:base,BARK,.24,.06,i*.24+2,k*.06);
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

function farTreeKit(kind,tone,boughs=false){
  let segs=null,col=null,next;
  const build=lod=>{
    // Every level goes on from the number the skeleton ended with.
    if(!segs){segs=farTreeSkeleton(kind);col=mul(tone,rnd(.8,1.15));next=seed}
    seed=next;
    const top=farTreeEmit(segs,lod,col,boughs);
    if(kind==='snag'&&lod<2)farSnap(top,Y,col,lod?.3:.5);
    if(!lod&&kind!=='whip')aside(farSeed('scars/'+kind)+floor(col[0]*1000),()=>splitBark(segs,kind,col));
  };
  // The sprays of a living conifer show against the sky from farther off than bare twigs.
  return farKit([[build,13],[build,boughs?60:49],[build,Infinity]]);
}

// ---- Smaller kits.
// The bend of a dead stem from p, heading v: lean is how far it stands from upright at the
// root and fall how much further over its tip has come. Gives the point at t along it.
function grassBend(p,v,L,lean,fall){
  const d=dir(v),k=L/fall;
  return t=>{const f=lean+fall*t;return at(at(p,d,k*(cos(lean)-cos(f))),Y,k*(sin(f)-sin(lean)))};
}
// One blade, w across at the root. Its upper face turns skyward as it lies over, which is
// where the hoarfrost settles, so upright blades stay straw and fallen ones go white. rime
// frosts the tip of one that stands.
function grassBlade(p,v,L,lean,fall,w,col,pieces,rime=.45){
  const s=dir(v+PI*.5),d=dir(v),bend=grassBend(p,v,L,lean,fall);
  const row=t=>{
    const f=lean+fall*t,n=norm([-d[0]*cos(f),sin(f)+rime*t,-d[2]*cos(f)]),c=mul(col,.34+1.1*smooth(0,.62,t)),h=w*.5*(1-t*.72);
    return [bend(t),n,c,h];
  };
  let a=row(0);
  for(let i=1;i<=pieces;i++){
    const b=row(i/pieces),A=at(a[0],s,-a[3]),B=at(a[0],s,a[3]),t0=(i-1)/pieces,t1=i/pieces;
    if(i===pieces){V(A,a[1],0,t0,a[2],GRASS);V(B,a[1],1,t0,a[2],GRASS);V(b[0],b[1],.5,1,b[2],GRASS)}
    else{
      const C=at(b[0],s,b[3]),D=at(b[0],s,-b[3]);
      V(A,a[1],0,t0,a[2],GRASS);V(B,a[1],1,t0,a[2],GRASS);V(C,b[1],1,t1,b[2],GRASS);
      V(A,a[1],0,t0,a[2],GRASS);V(C,b[1],1,t1,b[2],GRASS);V(D,b[1],0,t1,b[2],GRASS);
    }
    a=b;
  }
}
// Three ways winter leaves the grass. 'tussock' is a dense clump with last year's growth
// fallen round it, 'mat' is short stuff beaten flat over a pace of ground, with leaves
// caught in it, and 'seed' a loose spray under a few tall stems that still hold their heads.
function farTuftKit(form,tone){
  const build=lod=>{
    const blade=(j,every,p,v,L,lean,fall,w,col,pieces)=>{
      // Each farther level keeps every so many blades and widens them to hold the tone.
      const rime=rnd(.1,.9);
      if(j%[1,every,every*3][lod]===0)grassBlade(p,v,L,lean,fall,w*[1,2,5][lod],col,[pieces,max(1,pieces-1),1][lod],rime);
    };
    const straw=(a,b)=>mul(lerp(tone,tint(0x6f5a3c),rnd(0,.55)),rnd(a,b));
    if(form==='tussock'){
      const wind=rnd(0,TAU);
      for(let j=0;j<46;j++){
        const v=j*2.4+rnd(-.4,.4),r=.13*sqrt(rnd()),inner=1-r/.13;
        blade(j,2,[cos(v)*r,-.03,sin(v)*r],v+rnd(-.5,.5),rnd(.2,.5)*(.8+.3*inner),rnd(.02,.4)*(1.4-inner),rnd(.4,1.9),rnd(.007,.012),straw(.62,1.3),j%5?2:3);
      }
      // The skirt: longer blades that have gone right over, most of them downwind.
      for(let j=0;j<18;j++){
        const v=j%3?wind+rnd(-.9,.9):rnd(0,TAU);
        blade(j,2,[cos(v)*.1,-.01,sin(v)*.1],v,rnd(.26,.46),rnd(.75,1.05),rnd(.5,.78),rnd(.008,.012),straw(.5,1.05),2);
      }
    }else if(form==='mat'){
      let j=0;
      for(let k=0;k<24;k++){
        const a=k*2.4,r=.84*sqrt((k+.3)/24),x=cos(a)*r+rnd(-.09,.09),z=sin(a)*r+rnd(-.09,.09),n=floor(rnd(4,8)),tall=rnd(.7,1.25);
        for(let i=0;i<n;i++){
          const v=i/n*TAU+rnd(-.6,.6),up=rnd()<.5;
          blade(j++,4,[x+cos(v)*.022,-.016,z+sin(v)*.022],v,rnd(.07,.17)*tall,up?rnd(.1,.7):rnd(.8,1.15),rnd(.3,.62),rnd(.008,.014),straw(.6,1.3),1);
        }
      }
      // Old thatch lying every way between them.
      for(let i=0;i<34;i++){
        const a=rnd(0,TAU),r=.8*sqrt(rnd());
        blade(i,4,[cos(a)*r,rnd(0,.02),sin(a)*r],rnd(0,TAU),rnd(.14,.34),rnd(1.25,1.45),rnd(.12,.3),rnd(.006,.009),straw(.4,.95),1);
      }
      const leaf=[tint(0x5a3a26),tint(0x6d5238),tint(0x4b3a30)];
      for(let i=0;i<9;i++){
        const a=rnd(0,TAU),r=.8*sqrt(rnd()),o=[cos(a)*r,.012,sin(a)*r],v=rnd(0,TAU),s=rnd(.028,.055),curl=rnd(.2,.75),c=mul(pick(leaf),rnd(.6,1.2));
        if(lod)continue;
        const u=mul(dir(v),s),w=mul(dir(v+PI*.5),s*.55),A=sub(o,u),B=at(add(o,u),Y,s*curl);
        for(const e of [-1,1]){
          const E=at(at(o,w,e),Y,s*curl*.7),n=norm(add(Y,mul(w,-e*curl/s)));
          for(const q of e>0?[A,E,B]:[A,B,E])V(q,n,q[0],q[2],e>0?c:mul(c,.7),CLOTH);
        }
      }
    }else{
      for(let j=0;j<16;j++){
        const v=j*2.4+rnd(-.5,.5),r=rnd(0,.07);
        blade(j,2,[cos(v)*r,-.02,sin(v)*r],v,rnd(.2,.46),rnd(.25,.8),rnd(.6,1.3),rnd(.006,.009),straw(.55,1.1),2);
      }
      const husk=mul(lerp(tone,tint(0x9a8662),.7),.95);
      for(let j=0;j<6;j++){
        const v=rnd(0,TAU),r=rnd(.01,.08),p=[cos(v)*r,-.02,sin(v)*r],L=rnd(.52,.92),lean=rnd(.02,.2),fall=rnd(.25,.75),c=straw(.7,1.1);
        const seeds=Array.from({length:14},()=>[rnd(-1,1),rnd(.016,.034),rnd(.2,.9)]);
        if(lod>1&&j%2)continue;
        grassBlade(p,v,L,lean,fall,[.005,.009,.024][lod],c,[3,2,1][lod]);
        const bend=grassBend(p,v,L,lean,fall);
        if(lod===2)continue;
        // The head: husks set alternately up the last of the stem, nodding with it.
        seeds.forEach(([a,l,h],i)=>{
          if(lod&&i%3)return;
          const t=.64+.36*i/14,o=bend(t),d=norm(sub(bend(min(1,t+.05)),bend(t-.05))),s=dir(v+PI*.5+a),e=i%2?1:-1,q=at(at(o,d,l*h),s,e*l*.42);
          const w=mul(norm(cross(d,s)),l*(lod?.42:.2)),n=norm([-d[2]*e,.35,d[0]*e]);
          V(sub(o,w),n,0,.8,husk,GRASS);V(add(o,w),n,1,.8,husk,GRASS);V(q,n,.5,1,husk,GRASS);
        });
      }
    }
  };
  return farKit(form==='mat'?[[build,6],[build,20],[build,40]]:[[build,8],[build,24],[build,56]],{shadow:false});
}
// Dead brush: a crown of thin stems that arch out and over, with side shoots along them. A
// few dark red hips have come through the frost.
function farBrushKit(tone){
  const build=lod=>{
    const stems=9;
    for(let k=0;k<stems;k++){
      const v=k/stems*TAU+rnd(-.4,.4),L=rnd(.55,1.35),p=[cos(v)*rnd(.02,.12),-.05,sin(v)*rnd(.02,.12)];
      const bend=grassBend(p,v,L,rnd(.08,.5),rnd(.45,1.25)),r=rnd(.006,.011),c=mul(tone,rnd(.7,1.2));
      if(!lod)farSweep([bend(0),bend(.3),bend(.65),bend(1)],[r,r*.8,r*.5,0],3,c);
      else farTwig(p,bend(1),r*3,c,.2,bend(.5)); // Bent, so that its shoots meet it.
      const shoots=8;
      for(let j=0;j<shoots;j++){
        const t=.28+.68*(j+rnd(0,.7))/shoots,o=bend(t),run=norm(sub(bend(min(1,t+.05)),bend(t-.05))),s=j%2?1:-1;
        const d=norm([run[0]+s*-sin(v)*rnd(.5,1.2)+rnd(-.3,.3),run[1]+rnd(.1,.8),run[2]+s*cos(v)*rnd(.5,1.2)+rnd(-.3,.3)]);
        const f=L*rnd(.16,.4)*(1.25-t),b=at(o,d,f),fork=norm(add(d,[rnd(-.8,.8),rnd(-.4,.6),rnd(-.8,.8)])),hip=rnd()<.09;
        if(lod&&(j+k)%3){skip(4);continue}
        farTwig(o,b,lod?.024:.0075,c,.4);
        if(lod){skip(2);continue}
        farTwig(lerp(o,b,.45),at(lerp(o,b,.45),fork,f*.5),.006,c,.5);
        if(hip)aside(seed,()=>{
          const fruit=at(b,Y,-.02);
          farTwig(b,fruit,.004,c);
          lump(fruit,[.012,.016,.012],tint(0x812930),CLOTH,5,3,0);
        });
      }
    }
  };
  return farKit([[build,13],[build,62]],{shadow:false});
}
// The height at [x, , z] of the highest of some triangles.
function farTop(tris,[x,,z]){
  let top=-Infinity;
  for(const [a,b,c] of tris){
    const e=(p,q)=>(q[0]-p[0])*(z-p[2])-(q[2]-p[2])*(x-p[0]),u=e(b,c),v=e(c,a),w=e(a,b),all=u+v+w;
    if(abs(all)>1e-9&&min(u/all,v/all,w/all)>-1e-6)top=max(top,(u*a[1]+v*b[1]+w*c[1])/all);
  }
  return top;
}
// A stone split along its planes: a block bounded by a tilted top, a ring of steep faces and
// broken shoulders between. Every corner is dressed back and takes its light from all the
// faces that meet there, so the edges read as worn. Snow lies on what faces the sky and thins
// out to bare stone at its rim. ledges [[x, y, z], shape] are lower blocks of the same bed
// standing round the first, which makes an outcrop of it.
function farRockKit(shape,tone,until=Infinity,ledges=[]){
  let blocks=null,colour;
  const split=(from,shape,bed)=>{
    const planes=[[[0,-1,0],.78]],corners=[];
    const cut=(a,up,d)=>planes.push([norm(dir(a,up)),d]);
    planes.push([bed?norm([bed[0]+rnd(-.07,.07),1,bed[2]+rnd(-.07,.07)]):norm([rnd(-.26,.26),1,rnd(-.26,.26)]),rnd(.92,1.06)]);
    const turn=rnd(0,TAU);
    for(let i=0;i<8;i++)cut(turn+i*TAU/8+rnd(-.24,.24),rnd(-.16,.34),rnd(.74,1));
    for(let i=0;i<6;i++)cut(turn+i*TAU/6+rnd(-.4,.4),rnd(.7,1.7),rnd(.86,1.04));
    // Corners that all but meet become one, for every face alike, so none leaves a gap.
    const corner=p=>{
      let c=corners.find(q=>hypot(...sub(q.at,p))<.07);
      if(!c){
        let m=[0,0,0];
        for(const [q,e] of planes)if(abs(dot(q,p)-e)<.04)m=add(m,q);
        corners.push(c={at:p,p:p.map((v,k)=>from[k]+v*.965*shape[k]),n:norm(norm(m).map((v,k)=>v/shape[k]))});
      }
      return c;
    };
    // Far off the corners on top sink out of the way of the snow, which is laid in longer
    // straights there.
    const faces=[],low=q=>at(q.p,Y,-.12*shape[1]*smooth(.74,.92,q.n[1]));
    for(const [n,d] of planes.slice(1)){
      const u=norm(cross(n,abs(n[1])<.9?Y:X)),v=cross(n,u),o=mul(n,d);
      let poly=[[-3,-3],[3,-3],[3,3],[-3,3]].map(([a,b])=>at(at(o,u,a),v,b));
      for(const [m,e] of planes){
        if(m===n)continue;
        const next=[];
        poly.forEach((p,k)=>{
          const q=poly[(k+1)%poly.length],a=dot(m,p)-e,b=dot(m,q)-e;
          if(a<=0)next.push(p);
          if(a*b<0)next.push(lerp(p,q,a/(a-b)));
        });
        poly=next;
      }
      poly=poly.map(corner).filter((c,k,all)=>c!==all[(k+1)%all.length]);
      if(poly.length<3)continue;
      const m=norm(n.map((c,k)=>c/shape[k])),mid=mul(poly.reduce((s,q)=>add(s,q.p),[0,0,0]),1/poly.length);
      // The face itself lies inside a worn border.
      faces.push({poly,n:m,mid,inner:poly.map(q=>at(lerp(q.p,mid,.2),m,.02*shape[1]))});
    }
    // What faces up of the finished stone, as either level draws it.
    const near=[],far=[];
    for(const {poly,inner,n} of faces)if(n[1]>.05)poly.forEach((a,i)=>{
      const j=(i+1)%poly.length,b=poly[j];
      near.push([a.p,b.p,inner[j]],[a.p,inner[j],inner[i]]);
      if(i&&j){near.push([inner[0],inner[i],inner[j]]);far.push([low(poly[0]),low(a),low(b)])}
    });
    // The snow: a single drift over everything that faces up, out to where the stone ends or turns
    // too steep to hold it. over gives the height of the stone at (x, z) and its slope.
    const over=(x,z)=>{
      let y=9,up=1;
      for(const [n,d] of planes)if(n[1]>.05){const h=(d-n[0]*x-n[2]*z)/n[1];if(h<y){y=h;up=norm(n.map((c,k)=>c/shape[k]))[1]}}
      return [y,up];
    };
    const count=15,wander=rnd(0,TAU),reach=Array.from({length:count},(_,j)=>{
      const a=j*TAU/count;
      let r=0;
      const holds=(x,z)=>over(x,z)[1]>.69&&farTop(near,[from[0]+x*shape[0],0,from[2]+z*shape[2]])>-Infinity;
      while(r<1&&holds(cos(a)*(r+.04),sin(a)*(r+.04)))r+=.04;
      return max(.04,r*(.84+.14*sin(a*3+wander)+rnd(-.09,.04)));
    });
    // No tongue runs far ahead of its neighbours, or the stone would cut through between them.
    for(let i=0;i<2;i++)for(let j=0;j<count;j++)reach[j]=min(reach[j],(reach.at(j-1)+reach[(j+1)%count])/2+.08);
    const sheet=reach.map((r,j)=>[0,.38,.68,.88,1].map((f,k)=>{
      const a=j*TAU/count,x=cos(a)*r*f,z=sin(a)*r*f;
      return [from[0]+x*shape[0],from[1]+over(x,z)[0]*.965*shape[1]+(k<4?.02*shape[1]:0)+[.052,.05,.038,.014,-.012][k],from[2]+z*shape[2]];
    }));
    // Each corner of it as [point, normal, depth]. It lies thinner where the stone is steep.
    const crust=sheet.map((row,j)=>row.map(([x,y,z],k)=>{
      const p=[x,y,z],next=sheet[(j+1)%count],last=sheet.at(j-1),n=norm(k?cross(sub(next[k],last[k]),sub(row[min(4,k+1)],row[k-1])):sheet.reduce((s,q,i)=>add(s,cross(sub(sheet[(i+1)%count][1],p),sub(q[1],p))),[0,0,0]));
      return [p,n,[1,1,.7,.3,0][k]*(.2+.8*smooth(.7,.92,n[1]))];
    }));
    // Laid on the finished stone, and let into it wherever too little lies to cover it. The rim
    // goes under the stone of either level.
    for(const row of crust){
      row[0]=crust[0][0];
      for(const [p,,u] of row)p[1]=farTop(near,p)+mix(-.02,.05,smooth(0,.5,u));
      const [[x,,z],n]=row[4];
      row.push([[x,farTop(far,row[4][0])-.02,z],n,0]);
    }
    // It lies thicker over an edge of the stone that would come through the middle of it.
    crust.forEach((row,j)=>{
      const [,b,c]=crust[(j+1)%count];
      for(const [p,q] of [[row[0],row[1]],[row[1],row[2]],[row[1],b],[row[1],c],[row[2],c]])for(const f of [.25,.5,.75]){
        const o=lerp(p[0],q[0],f),rise=farTop(near,o)+.01-o[1];
        if(rise>0&&min(p[2],q[2])>.3){p[0][1]+=rise;q[0][1]+=rise}
      }
    });
    return {faces,crust,from,shape,low,bed:planes[1][0]};
  };
  const build=lod=>{
    if(!blocks){
      blocks=[split([0,0,0],shape)];
      colour=mul(tone,rnd(.84,1.17));
      for(const [from,size] of ledges)blocks.push(split(from,size,blocks[0].bed));
    }
    const under=mul(lerp(colour,tint(0xb9c2cc),.12),.9);
    closedDepth++;
    for(const {faces,crust,from,shape,low} of blocks){
      for(const f of faces){
        const {poly,n,mid,inner}=f,steep=n[1]<.62;
        const uv=abs(n[1])>.68?[0,2]:abs(n[0])>abs(n[2])?[2,1]:[0,1];
        const tone2=p=>mul(colour,.42+.62*smooth(-.7*shape[1],.8*shape[1],p[1]-from[1]));
        const put=(p,m,c,mat=ROCK)=>V(p,m,p[uv[0]],p[uv[1]],c,mat);
        // A steep face is broken into flakes about a boss, the same one at either level.
        const boss=steep&&(f.boss??=at(lerp(mid,poly[0].p,.3),n,rnd(.07,.15)*shape[1]));
        if(lod){
          // Far off a face has no worn border, but still turns a little toward its corners.
          const corner=(q,m)=>put(low(q),norm(lerp(m,q.n,.4)),tone2(q.p));
          for(let i=steep?0:1;i<poly.length-(steep?0:1);i++){
            const a=poly[i],b=poly[(i+1)%poly.length],m=steep?norm(cross(sub(low(a),boss),sub(low(b),boss))):n;
            if(steep)put(boss,m,tone2(boss));else corner(poly[0],m);
            corner(a,m);corner(b,m);
          }
          continue;
        }
        for(let i=0;i<poly.length;i++){
          const j=(i+1)%poly.length,a=poly[i],b=poly[j],A=inner[i],B=inner[j],ca=tone2(a.p),cb=tone2(b.p);
          put(a.p,a.n,ca);put(b.p,b.n,cb);put(B,n,cb);
          put(a.p,a.n,ca);put(B,n,cb);put(A,n,ca);
          if(steep){const m=norm(cross(sub(A,boss),sub(B,boss)));for(const q of [boss,A,B])put(q,m,tone2(q))}
          else if(i>0&&i<poly.length-1)for(const q of [inner[0],A,B])put(q,n,tone2(q));
        }
      }
      // The same drift at either level. Far off it keeps every other ring and its own rim.
      const spokes=crust.map(([a,b,c,d,e,rim])=>lod?[a,c,rim]:[a,b,c,d,e]);
      spokes.forEach((row,j)=>{
        const next=spokes[(j+1)%spokes.length];
        for(let k=1;k<row.length;k++)for(const [p,n,u] of k>1?[row[k-1],next[k],row[k],row[k-1],next[k-1],next[k]]:[row[0],next[1],row[1]])V(p,n,u,0,under,SNOW);
      });
    }
    closedDepth--;
  };
  // An outcrop is big enough for its rounded edges to be missed from twice as far.
  return farKit([[build,until<Infinity?12:ledges.length?34:22],[build,until]]);
}
// The torn end of a trunk or a limb: splinters standing round the rim of ring, along d, and
// the pale heart inside them.
function farSnap(ring,d,col,jag,sides=null){
  const n=ring.length-1,c=mul(ring.slice(0,n).reduce((s,v)=>add(s,v[0]),[0,0,0]),1/n);
  const heart=at(c,d,jag*.08),pale=mul(col,1.75);
  for(let j=0;j<n;j++){
    const a=ring[j][0],b=ring[j+1][0],mid=lerp(a,b,.5),out=norm(sub(mid,c)),h=jag*(sides?.12+.88*max(0,cos(j*TAU/n-sides))*rnd(.5,1):rnd(.15,1));
    for(const q of [heart,a,b])V(q,d,dot(sub(q,c),X)+dot(sub(q,c),Z),dot(sub(q,c),Y),pale,END_GRAIN);
    const tip=at(lerp(mid,c,rnd(.02,.3)),d,h);
    for(const q of [a,b,tip])V(q,out,q===tip?h:0,q===b?.06:0,col,BARK);
  }
}
// A fallen trunk along its local x axis, about L long: bowed, tapering, torn off at both
// ends, with the stubs of its limbs and snow lying in patches along the top.
function farLogKit(tone,L){
  const build=lod=>{
    const R=rnd(.18,.3),bend=rnd(-.2,.2),roll=rnd(0,TAU),steps=6,points=[],radii=[];
    const knots=Array.from({length:5},()=>[rnd(.1,.9),rnd(-.6,PI+.6),rnd(.12,.75),rnd(.18,.32)]);
    const lumps=Array.from({length:steps+1},()=>rnd(.93,1.07)),patches=[.16,.5,.8].map(t=>[t+rnd(-.08,.08),rnd(.4,.85)]);
    // How far each stub leans along the trunk, and each patch of snow to one side.
    const leans=knots.map(()=>rnd(-.5,.5)),sides=patches.map(()=>rnd(-.2,.2));
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      points.push([(t-.5)*L,R*(.62-.12*t),bend*sin(PI*t)]);radii.push(R*(1-.3*t)*lumps[i]);
    }
    const some=a=>lod?[a[0],a[3],a[6]]:a,ends=farSweep(some(points),some(radii),lod?5:9,tone);
    farSnap(ends[0],[-1,0,0],tone,lod?.12:.3,lod?null:roll+.1);
    farSnap(ends[1],[1,0,0],tone,lod?.1:.22);
    const on=t=>{const f=t*steps,i=min(steps-1,floor(f));return [lerp(points[i],points[i+1],f-i),mix(radii[i],radii[i+1],f-i)]};
    for(const [i,[t,a,l,w]] of knots.entries()){
      if(lod&&l<.3)continue;
      const [o,r]=on(t),d=norm([leans[i],sin(a),cos(a)]),p=at(o,d,r*.75),q=at(p,d,r*.25+l);
      const cut=farSweep([p,q],[r*w*1.5,r*w],lod?3:5,tone);
      if(!lod)farSnap(cut[1],d,tone,.07);
    }
    // Snow follows the bow of the trunk in long uneven runs. It lies thickest a little to one
    // side and thins out to the bark all round. Far off the same runs lie in three strips.
    for(const [j,[t,l]] of patches.entries()){
      const n=lod?3:Math.ceil(l*L*.6/.17),across=lod?[0,2,4]:[0,1,2,3,4],P=[],D=[],side=sides[j];
      for(let i=0;i<=n;i++){
        const f=2*i/n-1,[o,r]=on(clamp(t+f*l*.3,.015,.985)),full=sqrt(max(0,1-f*f)),a0=full*(.45+.75*farNoise(i*.61+t*40,2.5)),a1=full*(.45+.75*farNoise(i*.61+t*40,7.5)),p=[],d=[];
        for(const k of across){
          const a=mix(-a0-.03,a1+.03,k/4)+side,h=[-.009,.55,1,.6,-.009][k],up=h>0?.034*full*h*(.6+.8*farNoise(i*.9+k,t*30)):h;
          p.push([o[0],o[1]+(r+up)*cos(a),o[2]+(r+up)*sin(a)]);d.push(h>0?up*1.6:-.012);
        }
        P.push(p);D.push(d);
      }
      villageSheet(P,D,{paint:(i,j)=>[mul(tone,.8),SNOW,smooth(-.012,.045,D[i][j])]});
    }
  };
  return farKit([[build,28],[build,Infinity]]);
}
// What is left of a felled or a snapped tree, on its own spread of roots.
function farStumpKit(tone,sawn){
  const build=lod=>{
    const R=rnd(.25,.42),h=rnd(.3,.62),high=rnd(0,TAU),feet=[0,1,2,3,4].map(j=>({f:j/5*TAU+rnd(-.3,.3),L:R*rnd(2.4,3.9)}));
    let ring;
    const levels=lod?[-.2,.1,h]:[-.2,0,.09,.2,h*.7,h],sides=lod?6:13;
    for(const y of levels){
      const next=[];
      for(let j=0;j<=sides;j++){
        const a=j*TAU/sides;
        let foot=0;
        for(const {f} of feet)foot+=max(0,cos(a-f))**7;
        const r=R*(1+.045*sin(a*3+y)+.03*sin(a*8))+R*exp(-6*max(0,y+.03))*(.14+.55*foot);
        next.push([at([0,y,0],dir(a),r),norm(dir(a,.5*exp(-6*max(0,y)))),y,a*R,mul(tone,.55+.45*smooth(-.05,h,y)),BARK]);
        if(ring&&j){
          V(...ring[j-1]);V(...next[j-1]);V(...next[j]);
          V(...ring[j-1]);V(...next[j]);V(...ring[j]);
        }
      }
      ring=next;
    }
    for(const {f,L} of feet)farRoot(f,L,R*.8,lod,mul(tone,.6),rnd(-.7,.7),rnd(-.2,-.1),min(R*.84,h-R*.45));
    if(!sawn){farSnap(ring,Y,tone,lod?.3:.55,high);return}
    // Sawn through, all but a hinge of torn wood, and capped with old snow.
    const heart=[0,h+.004,0],pale=mul(tone,1.6);
    for(let j=0;j<sides;j++){
      const a=ring[j][0],b=ring[j+1][0];
      for(const q of [heart,b,a])V(q,Y,q[0],q[2],pale,END_GRAIN);
      // Far off a side is twice as wide, so its splinters stand two to a side.
      if(cos(j*TAU/sides-high)>(lod?.5:.72))for(const [e,f] of lod?[[0,.5],[.5,1]]:[[0,1]])
        for(const q of [lerp(a,b,e),lerp(a,b,f),at(at(lerp(a,b,(e+f)/2),Y,rnd(.06,.17)),dir(high),rnd(-.02,.03))])V(q,dir(high),q[1],q[0],mul(tone,1.3),BARK);
    }
    const count=lod?6:11,o=at([0,h,0],dir(high+PI),R*.16),snow=(j,f,y)=>{const a=j*TAU/count;return at(at(o,dir(a),R*f*(.7+.45*farNoise(cos(a)*1.8+high,sin(a)*1.8))),Y,y)};
    for(let j=0;j<count;j++){
      if(lod){for(const [q,u] of [[at(o,Y,.04),1],[snow(j+1,.95,.012),.25],[snow(j,.95,.012),.25]])V(q,Y,u,0,pale,SNOW);continue}
      const a=snow(j,.95,-.004),b=snow(j+1,.95,-.004),A=snow(j,.62,.022),B=snow(j+1,.62,.022),n=norm(add(mul(dir((j+.5)*TAU/count),.3),Y));
      for(const [q,m,u] of [[a,n,0],[B,Y,.62],[b,n,0],[a,n,0],[A,Y,.62],[B,Y,.62],[at(o,Y,.04),Y,1],[B,Y,.62],[A,Y,.62]])V(q,m,u,0,pale,SNOW);
    }
  };
  return farKit([[build,28],[build,Infinity]]);
}
// The same hour on the cottage, chapel and railway clocks. Reuse the cabin
// dial, cropped to the outer ink ring, in the ordinary opaque mesh.
function farStoppedDial(o,n,r,paper=tint(0xe5d9bd)){
  const u=cross(Y,n),ink=tint(0x251a19),count=24;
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
    if(lod)tube([0,.35,0],[0,2.55,0],.045,.035,iron,IRON,k);
    else{skip(2);weatheredTurn([0,0,0],[[.05,.35,.17],[.038,2.55,.17]],24,(j,i)=>mul(iron,i%3?.8:1.1),IRON,{lobes:8})}
    tube([0,2.55,0],[0,2.62,0],.06,.05,iron,IRON,k,true);
    if(!lod){
      tube([0,2.3,0],[.22,2.48,0],.012,.012,iron,IRON,4);
      aside(1487,()=>{
        tube([-.49,2.48,0],[.49,2.48,0],.016,.016,iron,IRON,6,true);
        tube([0,2.3,0],[-.22,2.48,0],.012,.012,iron,IRON,4);
        tube([.33,2.48,0],[.33,2.336,0],.007,.007,iron,IRON,4);
        votive([.33,2.29,0],.31,lit?[.38,.035,.011]:[.062,.009,.005]);
      });
      // Raised beads on a continuous socket. The hollow bands used
      // to show sky between the post and the foot on the uphill side.
      skip(8);
      lathe([0,.338,0],[[.079,0],[.081,.014],[.054,.038],[.066,.054],
        [.055,.066],[.052,.12],[.064,.132],[.039,.151]],8,iron);
    }
    // The lantern: a cage of four posts round its glass, a sloped cap and a ring on top.
    const y=2.62,glass=lit?tint(0xffb56a,1.6):tint(0x1d1d20);
    box(0,y+.02,0,.2,.04,.2,iron,IRON);
    if(lod||!lit)box(0,y+.196,0,.15,.32,.15,glass,lit?LAMP:IRON);
    else{
      // Soot collects at the hood. The lower lip is amber, with the
      // brightest part of the glass level with the flame. Interpolate
      // on the panes so there is no new texture or light.
      const pane=[tint(0xb65a26),tint(0xffcc87,2.13),tint(0xffb159,1.58),tint(0x713317)];
      const rows=[.034,.157,.236,.358];
      for(const axis of [X,Z])for(const s of [-1,1]){
        const normal=mul(axis,s),u=cross(Y,normal);
        const q=(x,h)=>at(at([0,y+h,0],normal,.076),u,x);
        for(let i=1;i<rows.length;i++){
          const a=rows[i-1],b=rows[i],low=pane[i-1],high=pane[i];
          tonedQuad([q(-.076,a),q(.076,a),q(.076,b),q(-.076,b)],normal,
            [low,low,high,high],LAMP,[[0,a],[.152,a],[.152,b],[0,b]]);
        }
      }
      skip(2);
    }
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
        lathe([0,2.5,0],[[.03,0],[.055,.038],[.049,.055],[.086,.11],[.086,.12]],7,iron);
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
          tube(p(.47,2.48),p(.564,2.48),.024,0,iron,IRON,6);
        }
        lathe([0,.306,0],[[.08,0],[.091,.041],[.063,.061]],8,brass,BRASS);
        lathe([0,2.125,0],[[.031,0],[.057,.044],[.06,.06],[.031,.073]],8,iron);
      });
      // No flame keeps the snow off the cap of a dead lamp.
      if(!lit)for(let j=0;j<12;j++){
        const cap=(i,f,up)=>{
          const a=i*TAU/12+TAU/8,g=f<.75?f:f+.22*farNoise(cos(a)*3.1,sin(a)*3.1),r=.119*g/max(abs(cos(a)),abs(sin(a)));
          return [cos(a)*r,y+.36+.159*(1-g)+up,sin(a)*r];
        };
        const row=i=>[cap(i,.77,-.004),cap(i,.6,.017),cap(i,.16,.016)],a=row(j),b=row(j+1),n=i=>norm(add(mul(dir(i*TAU/12+TAU/8),.6),Y));
        for(const [q,m,u] of [[a[0],n(j),0],[b[1],n(j+1),.75],[b[0],n(j+1),0],[a[0],n(j),0],[a[1],n(j),.75],[b[1],n(j+1),.75],
          [a[1],n(j),.75],[b[2],n(j+1),1],[b[1],n(j+1),.75],[a[1],n(j),.75],[a[2],n(j),1],[b[2],n(j+1),1]])V(q,m,u,0,iron,SNOW);
      }
    }else{
      // Far off: the hood still comes to a point, and the arm keeps its charm.
      tube([0,y+.35,0],[0,y+.54,0],.165,.012,iron,IRON,4,false,PI/4);
      tube([-.49,2.48,0],[.49,2.48,0],.018,.018,iron,IRON,3);
      aside(seed,()=>tube([.33,2.48,0],[.33,2.314,0],.009,.009,iron,IRON,3));
      box(.33,2.29,0,.27,.06,.02,mul(agedGold,.7),BRASS);
      box(.33,2.29,0,.07,.065,.036,lit?[.38,.035,.011]:[.062,.009,.005],GLOW);
    }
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
    skip(5212); // Sets where the country's trees and stones stand.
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
    const radius=r0*(1-cut*(1-abs(sin(lobes*a*.5+phase))**.6));
    if(!wear||r0<=.02)return radius;
    // Blend into the start of the same noise field on the last
    // radian. Position and slope now meet at the closing meridian.
    const sample=t=>farNoise(t*3.1+j*1.7+o[0],j*2.3+o[2]);
    const grain=a<TAU-1?sample(a):mix(sample(a),sample(a-TAU),smooth(TAU-1,TAU,a));
    return radius+wear*(grain-.5);
  };
  const P=(j,a)=>{
    a=a<0?a+TAU:a>=TAU?a-TAU:a;
    const e=r(j,a);
    return [o[0]+e*cos(a),o[1]+profile[j][1],o[2]+e*sin(a)];
  };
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
    // Keep the edge we just drew. Each panel still shades its own
    // four corners in order, including the closing edge at a full turn.
    const corner=(q,a,d)=>{
      const g=P(q,a);
      return [g,normal(q,a,d),level?g[0]:a*wide,level?g[2]:L[q],null,m];
    };
    let A=corner(j-1,0,lo),B=corner(j,0,hi);
    for(let i=0;i<k;i++){
      const a=(i+1)/k*TAU,C=corner(j,a,hi),D=corner(j-1,a,lo);
      A[4]=tone(j-1,i,A[0]);B[4]=tone(j,i,B[0]);
      C[4]=tone(j,i,C[0]);D[4]=tone(j-1,i,D[0]);
      if(profile[j][0])V(...A),V(...B),V(...C);
      if(profile[j-1][0])V(...A),V(...C),V(...D);
      A=D;B=C;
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
        // Stagger exposed end grain by a few millimetres so that two
        // overlapping courses don't share a face at a sawn corner.
        const cut=(j%2?.004:-.004)*min(1,(b-a)*10);
        const Q=(x,f,d)=>P(x+(x===start?cut:x===x1?-cut:0),y+f*(rise+.018)-slip+rake*(x-a)/(b-a),lap*(1-f)+d);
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
          const r=min(rnd(.1,.24),(q-p)*.25),k0=p>a+.001,k1=q<b-.001;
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
    // Keep the course and the chips where they were laid. The middle
    // of each flag has been rubbed smooth, the border is spalling and
    // there is a little silvery ash in the hollows of the stone.
    aside(seed,()=>{
      const angle=rnd(-.36,.36),c=cos(angle),s=sin(angle),grain=rnd(0,8);
      const cut=p.map((a,i)=>at(lerp(center,a,rnd(.72,.91)),Y,rnd(-.002,.003)));
      const salt=p.map(a=>lerp(crown,tint(0x8f918d),.51*smooth(.37,.79,farNoise(a[0]*5.7,a[2]*6.9))));
      const mids=mul(crown,rnd(1.05,1.35));
      const put=(a,n,col)=>V(a,n,a[0]*c-a[2]*s,(a[0]*s+a[2]*c)*.76+grain,col,SLATE);
      for(let i=0;i<8;i++){
        const j=(i+1)%8,U=sub(p[j],p[i]),out=norm(cross(U,Y));
        const n=norm(cross(sub(cut[i],center),sub(cut[j],center)));
        put(center,n,mids);put(cut[i],n,crown);put(cut[j],n,crown);
        const k=norm(cross(sub(p[i],cut[i]),sub(p[j],cut[i])));
        put(cut[i],k,crown);put(p[i],k,salt[i]);put(p[j],k,salt[j]);
        put(cut[i],k,crown);put(p[j],k,salt[j]);put(cut[j],k,crown);
        face(p[i],p[j],q[j],q[i],norm(add(out,Y)),side,ROCK,hypot(...U),.02);
        face(q[i],q[j],at(q[j],Y,-.089),at(q[i],Y,-.089),out,soot,ROCK,hypot(...U),.089);
      }
    });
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
    tube(p(t,y-.004),p(t,y+.108),.034,0,i%3?iron:bronze,IRON,5,true);
    if(i+1<count&&!snapped(i+1)){
      const mid=t+.5*step;
      farMoulding([p(t,h-.193),p(mid,height(mid)-.033),p(t+step,height(t+step)-.193),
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
    // Bent straps follow the leaning sill. The two nail heads sit
    // proud of the iron while their shanks bite into the char.
    const a=p(x,sill,-.093),up=[-.03,.176,.024];
    block(a,[.094,0,0],up,[0,0,.026],iron,IRON);
    for(const k of [-.31,.31])pin(at(at(a,up,k),Z,.023),.016,.051);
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
    farMoulding([v,add(v,[s*.194,.051,0]),add(v,[s*.247,.167,.018]),
      add(v,[s*.184,.231,.031])],.019,iron,IRON,5);
  }
  tube(lerp(foot,end,.99),add(end,[-.048,.108,0]),.039,0,pewter,IRON,6,true);
}

// The garden fountain after the fire. The rim of the first basin has
// sheared away at the front. A single sweep is used for both skins,
// terminating in exposed stone faces at the two sides of the fracture.
const burntFountain=[6.96,-10.13];
function ruinFountain(){
  const [x,z]=burntFountain,o=[x,farGround(x,z),z];
  const stone=tint(0x7d756a),damp=tint(0x4e4a44),moss=tint(0x545a45);
  const bronze=tint(0x8d7046),copper=tint(0x46605a),ice=tint(0x9fb8c8,.34);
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
  // The lower bowl, gadrooned underneath. Turn the stone back into the
  // ice so that the broken length of rim exposes stone all the way round.
  weatheredTurn(o,[[.314,.98],[.47,1,.05],[.68,1.035,.09],[.87,1.09,.08],[.99,1.142,.03],
    [1.061,1.183],[.964,1.181],[.918,1.153]],40,worn(.92),ROCK,{lobes:20,wear:.012});
  // Its rim has sheared away toward the chopping block. A single sweep makes both skins,
  // ending in broken stone at the two sides of the gap.
  const rim=[[.998,1.165],[1.115,1.2],[1.14,1.235],[1.14,1.275],[1.112,1.3],[1.06,1.296],[1.01,1.25],[.965,1.19],[.94,1.158]];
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
      // Map each facet in its own plane. A projection along the
      // diagonal stretches the grain into lines on the far cheek.
      const u=norm(sub(a,c)),v=cross(m,u);
      for(const q of s?[c,b,a]:[c,a,b])V(q,s?mul(m,-1):m,dot(q,u),dot(q,v),mul(stone,1.15),ROCK);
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
    const lie=Array.from({length:n+1},(_,i)=>[[r1,0],[mix(r0,r1,.7),.8],[mix(r0,r1,.35),1],[r0,0]].map(([r,f])=>{
      const a=mix(a0,a1,i/n),e=sin(PI*clamp(i/n*.96+.02))**.6*(.5+.8*farNoise(a*4+y,2.2)),t=h*f*e-.008;
      return [p(a,r+(r===r1?0:(1-e)*(r1-r0)*.5),y+t),t];
    }));
    villageSheet(lie.map(q=>q.map(e=>e[0])),lie.map(q=>q.map(e=>e[1])));
  };
  drift(3.95,6.4,.62,.985,1.168,.06);drift(4.2,5.9,1.055,1.125,1.293,.032);drift(.5,1.7,1.06,1.12,1.294,.024);
  // The iron stem and the scalloped upper bowl, green where the water ran.
  weatheredTurn(o,[[.31,1.15],[.3,1.19],[.25,1.215],[.16,1.25,.05],[.115,1.33,.1],[.1,1.45,.12],[.098,1.58,.12],[.125,1.625],[.17,1.645],[.17,1.675],[.12,1.7],[.09,1.74]],16,aged,BRASS,{lobes:8});
  weatheredTurn(o,[[.085,1.735],[.16,1.775,.04],[.33,1.835,.09],[.47,1.93,.09],[.535,2.01,.06],[.55,2.045,.04],[.535,2.065,.04],[.5,2.045,.03],[.36,1.985],[0,1.96]],44,aged,BRASS,{lobes:11});
  // Four swan-necked spouts under it, the pipe drawn round in one bend.
  for(let i=0;i<4;i++){
    const a=PI*.25+i*PI*.5,neck=Array.from({length:9},(_,j)=>{const t=j/8;return p(a,.09+.35*t+.03*sin(t*PI),1.5+.19*sin(t*PI*.86)-.03*t)});
    farSweep(neck,neck.map((_,j)=>mix(.036,.024,j/8)),7,(j,p)=>j%4===1?bronze:aged(0,0,p),BRASS);
    skip(14); // The eight separate pipes used two grain offsets each.
    const d=norm(sub(neck[8],neck[7])),m=neck[8];
    tube(at(m,d,-.012),at(m,d,.05),.026,.045,bronze,BRASS,8,true);
    tube(at(neck[0],dir(a),-.02),at(neck[0],dir(a),.03),.062,.05,bronze,BRASS,8,true);
    // The last of the water froze as it ran out.
    const tip=at(m,d,.045),low=i%2?rnd(.14,.24):rnd(.28,.36);
    tube(tip,at(at(tip,dir(a),.012),Y,-low*.5),.03,.02,ice,ICE,6);
    tube(at(at(tip,dir(a),.012),Y,-low*.5),at(at(tip,dir(a),.014),Y,-low),.02,.002,ice,ICE,6);
  }
  // Icicles round the upper bowl in bunches, and on two sides of it a frozen fall.
  const falls=[2.45,5.35],icicle=(q,l,out)=>{
    const r=.008+l*rnd(.035,.055),m=at(at(q,Y,-l*.4),out,rnd(-.008,.004));
    tube(q,m,r,r*.62,mul(ice,rnd(.8,1.3)),ICE,5);tube(m,at(m,Y,-l*.6),r*.62,.001,ice,ICE,5);
  };
  for(let i=0;i<30;i++){
    const a=i/30*TAU+rnd(-.09,.09),near=min(...falls.map(f=>abs(((a-f+PI*3)%TAU)-PI))),bunch=farNoise(cos(a)*2.4+3,sin(a)*2.4);
    if(near<.4||bunch<.36)continue;
    icicle(p(a,.519,2.044),rnd(.03,.09)+.42*smooth(.36,.8,bunch)*rnd(.3,1),dir(a));
  }
  for(const f of falls)aside(farSeed('fountain/fall'+f),()=>fountainFall(p,f,ice));
  // What ran on over the big bowl's lip hangs below it under each fall.
  for(const f of falls)for(const [c,n] of [[-.2,4],[.13,3]])for(let i=0;i<n;i++){
    const a=f+c+(i-(n-1)/2)*.042+rnd(-.014,.014);
    icicle(p(a,1.106,1.222),i===1?rnd(.2,.3):rnd(.05,.17),dir(a));
  }
  weatheredTurn(o,[[.075,1.955],[.06,2.03],[.1,2.07],[.105,2.1],[.075,2.12],[.12,2.17,.1],[.15,2.24,.12],[.125,2.33,.12],[.07,2.4,.08],[.04,2.43],[.055,2.46],[.04,2.5],[0,2.57]],14,aged,BRASS,{lobes:7});
}

// Water frozen as it spilled over the upper bowl at the angle f: ribs of ice of every length
// and thickness that have run together into one sheet. The long ones reach the bowl below and
// spread there; the rest end in points at odd heights. p(a, r, y) places a point round it.
function fountainFall(p,f,ice){
  const lip=2.052,floor=1.172,drop=lip-floor,ribs=[];
  // Each rib: its angle from the middle, half its width (radians) and its length. Two or
  // three stand on the ice below, never side by side at the same width.
  for(let c=-.4;c<.4;){
    const w=rnd(.022,.05)+(rnd()<.3?rnd(.02,.04):0),mid=1-smooth(.1,.4,abs(c+w));
    ribs.push([c+w,w,drop*clamp(rnd(.16,.4)+rnd(0,.95)*mid,.1,1.25)]);
    c+=w*rnd(1.1,1.7);
  }
  ribs.push([rnd(-.12,-.05),rnd(.07,.09),drop*1.4],[rnd(.1,.17),rnd(.045,.06),drop*1.3]);
  const C=40,R=10,swell=[],web=a=>.07+.15*farNoise(a*9+f,2)*(1-smooth(.2,.42,abs(a)));
  const cols=Array.from({length:C+1},(_,i)=>{
    swell.push([]);
    const a=mix(-.43,.43,i/C)+.012*(farNoise(i*1.3,f)-.5);
    // How far down the ice hangs here: the longest rib over this column, or the thin web.
    let l=web(a);
    for(const [c,w,len] of ribs){const e=abs(a-c)/w;if(e<1)l=max(l,len*(1-e**3))}
    l=min(l,drop+.012);
    return Array.from({length:R},(_,j)=>{
      const t=j/(R-1),h=l*t**.9,y=lip-h,k=h/drop;
      let out=0;
      for(const [c,w,len] of ribs){
        // A rib tapers to its own tip, wavers a little and thickens where it stands on the ice.
        const live=1-(h/len)**2.2;
        if(live<=0)continue;
        const q=w*(.45+.55*live)*(1+.35*(farNoise(h*9,c*31)-.4)),e=(a-c-.02*(farNoise(h*4,c*17)-.5))/q;
        if(abs(e)<1)out=max(out,.75*q*sqrt(1-e*e)*(1-.35*k));
      }
      swell[i][j]=out;
      // Over the lip in a round bead, then down and a little outward, and out along the bowl.
      const over=j?0:-.045,foot=l>=drop?.13*smooth(.72,1,k)**2:0;
      return p(f+a*(1+.25*foot),.553+over+.055*k+out*(j?1:.4)+foot*(.6+.9*farNoise(a*8,f)),y-(j?0:.004));
    });
  });
  const rows=Array.from({length:R},(_,j)=>cols.map(c=>c[R-1-j]));
  // Clear and dark in the furrows between the ribs, cloudy along their backs.
  weatheredSkin(rows,(j,i)=>mul(ice,.45+1.5*smooth(.004,.05,swell[i][R-1-j])+.5*farNoise(i*.42,j*.6+f)),ICE);
  // The splash froze in low lobes round the foot.
  const lobes=16;
  weatheredSkin([[1,0],[.74,.55],[.4,.9],[.06,1]].map(([q,h])=>Array.from({length:lobes},(_,i)=>{
    const a=i/lobes*TAU,w=.12+.12*farNoise(cos(a)*1.9+f,sin(a)*1.9),m=p(f+.02,.71,floor-.012+.075*h*(.7+.6*farNoise(i*.9,q*3)));
    return add(m,[cos(a)*w*q*1.25,0,sin(a)*w*q*1.25]);
  })),mul(ice,1.25),ICE,{loop:true});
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
        const back=.09,sunk=rnd(0,.026),g=.004,bevel=rnd(.01,.02);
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

// The kitchen garden on the level of the yard, between the fountain and the gate, as the last
// autumn left it: two raised beds two boards high, one of cabbages and kale gone to rags under
// the frost, the other half dug, with bell glasses still set over its last row.
function ruinGarden(){
  const board=tint(0x584a3d),earth=tint(0x4a423a),green=tint(0x6b7862),pale=tint(0x9aa39a),iron=tint(0x3c3733);
  const rim=.3,snowOver=(P,D,under,ground)=>villageSheet(P,D,{ground,paint:(i,j)=>[under,SNOW,smooth(-.012,.05,D[i][j])]});
  // spot(a, b, h) is a metres along a bed and b across it, h above the yard.
  const bed=(x,z,lean,L,w,turned)=>{
    const u=norm([lean,0,1]),v=cross(Y,u),g=farGround(x,z),spot=(a,b,h=0)=>[x+u[0]*a+v[0]*b,g+h,z+u[2]*a+v[2]*b];
    // Two boards to a side, one over the other, each a little out of line with the next.
    for(const y of [.065,.215])for(const s of [-1,1]){
      const cut=y>.1?rnd(-.35,.1)*L:rnd(.1,.35)*L,sag=()=>rnd(-.008,.008);
      for(const [a0,a1] of [[-L-.02,cut-.006],[cut+.006,L+.02]])
        beam(spot(a0,s*(w+.02)+sag(),y+sag()),spot(a1,s*(w+.02)+sag(),y+sag()),.144,.036,mul(board,rnd(.65,1.15)),WOOD);
      const end=s*(L-(y>.1?.004:0));
      beam(spot(end,-w,y+sag()),spot(end,w,y+sag()),.144,.036,mul(board,rnd(.65,1.15)),WOOD);
    }
    for(const s of [-1,1])for(const e of [-1,0,1]){
      const [px,py,pz]=spot(e*(L-.042),s*(w-.017),.1);
      block([px,py,pz],mul(Y,e?.54:.42),mul(u,.059),mul(v,.059),mul(board,rnd(.7,.95)),WOOD);
      // The boards are pinned through the stakes on the inside of the bed.
      aside(seed,()=>{
        for(const h of [.074,.22]){
          const pt=spot(e*(L-.042),s*(w+.009),h);
          tube(pt,at(pt,v,s*.042),.013,.009,iron,IRON,5,true);
        }
      });
    }
    // The soil has sunk away from the boards. One bed lies in rows, the other as the spade left it.
    const soil=(a,c)=>rim-.075-.05*smooth(.6,1,abs(c)/w)+(turned?.07*(farNoise(a*3.1+x,c*4.2)-.4)*smooth(-L*.1,L*.3,a):.018*cos(c/w*PI*2.5))+.03*(farNoise(a*2.3+x,c*3+9)-.5);
    const n=Math.ceil(L*4);
    weatheredSkin(Array.from({length:7},(_,j)=>Array.from({length:n+1},(_,i)=>{const a=-L+2*L*i/n,c=w-2*w*j/6;return spot(a,c,soil(a,c))})),earth,SOIL);
    // Snow lies where the boards keep the wind off it.
    const P=[],D=[];
    for(let i=0;i<=14;i++){
      const p=[],d=[];
      for(let j=0;j<=6;j++){
        const a=mix(-L,L,i/14)*.995,c=mix(-w,w,j/6)*.99,t=.17*(farFbm(a*1.1+x*3,c*1.6+z,3)-.47)+.035*smooth(.2,1,c/w*(turned?-1:1));
        p.push(spot(a,c,soil(a,c)+max(t,-.03)));d.push(max(t,-.03));
      }
      P.push(p);D.push(d);
    }
    snowOver(P,D,mul(earth,.8),0);
    const side=(a0,b0,a1,b1)=>{const p=spot(a0,b0),q=spot(a1,b1);farWall(p[0],p[2],q[0],q[2],.05,g-.4,g+rim)};
    for(const s of [-1,1]){side(-L,s*w,L,s*w);side(s*L,-w,s*L,w)}
    return {spot,soil,u,v};
  };
  const kitchen=bed(3.68,-12.05,.05,1.25,.5,false),dug=bed(5.45,-12.72,-.06,1.22,.48,true);
  const set=({spot,soil},a,b,h=0)=>spot(a,b,soil(a,b)+h);
  // The rib runs between two narrow rows. Each side of a leaf
  // crumples separately, with a little hoarfrost on the high folds.
  const leaf=(q,curve,col,ruffle)=>aside(seed,()=>{
    const cold=lerp(col,pale,.38),rib=lerp(col,pale,.49);
    const rows=curve.map(([a,w,y,curl],j)=>[-1,-.042,.042,1].map(s=>{
      const edge=abs(s)===1,fold=clamp(j/2)*ruffle;
      return edge?q(a+fold*rnd(-.069,.049),w*s*(1+fold*rnd(-.19,.18)),y+curl+fold*rnd(-.082,.078)):
        q(a,w*s,y+.019);
    }));
    weatheredSkin(rows,(j,k,p)=>{
      const c=k===1||k===2?lerp(rib,col,smooth(3,7,j)):lerp(col,cold,smooth(.47,.82,farNoise(p[0]*37,p[2]*33+p[1]*24)));
      return mul(c,.6+.51*smooth(0,3,j));
    },CLOTH,{facet:.2});
  });
  // The cupped outside leaves of the cabbage have fallen away from
  // the head. Little inner leaves still lap over its crown.
  const cabbage=(c,r)=>{
    const turn=rnd(0,TAU),n=6;
    lump(at(c,Y,r*.42),[r*.5,r*.46,r*.5],mul(lerp(green,pale,.55),rnd(.4,.6)),PLASTER,7,4,.1);
    for(let i=0;i<n;i++){
      const f=turn+i*TAU/n+rnd(-.2,.2),d=dir(f),e=cross(Y,d),l=r*rnd(.9,1.2),rise=rnd(.6,1.1),col=mul(lerp(green,pale,rnd(0,.6)),rnd(.3,.55));
      leaf((s,t,h)=>at(at(at(c,d,s*l),e,t*l),Y,h*r*rise),[
        [.08,.095,0,.045],[.34,.31,.24,.23],[.52,.47,.43,.27],
        [.82,.53,.48,.27],[1,.396,.46,.293],[1.12,.29,.39,.16],[1.18,.042,.339,.034]
      ],col,1);
    }
    for(let i=0;i<4;i++){
      const d=dir(turn+(i+.5)*PI*.5),e=cross(Y,d);
      leaf((s,t,h)=>at(at(at(c,d,s*r),e,t*r),Y,h*r),[
        [.29,.17,.18,.031],[.55,.41,.47,.105],[.43,.318,.765,.045],[.212,.306,.941,-.025],[.065,.035,.966,-.026]
      ],lerp(green,pale,i*.1),.45);
    }
  };
  for(let i=0;i<3;i++)for(const s of [-1,1])if(i!==1||s>0)cabbage(set(kitchen,-.96+i*.46+rnd(-.05,.05),s*.23,-.01),rnd(.13,.18));
  // Kale: the leaves hang from the head of a bare stalk.
  for(const [a,b,h] of [[.42,-.22,.44],[.55,.2,.32],[.98,-.2,.28],[1.0,.22,.5]]){
    const p=set(kitchen,a,b,-.03),t=add(p,[rnd(-.06,.06),h,rnd(-.06,.06)]),turn=rnd(0,TAU);
    tube(p,t,.019,.014,mul(green,.45),BARK,5);
    for(let i=0;i<7;i++){
      const d=dir(turn+i*2.4),e=cross(Y,d),l=rnd(.15,.24),col=mul(lerp(green,pale,rnd(0,.5)),rnd(.26,.5));
      // Each blade droops differently from the leaning stalk.
      const o=lerp(t,p,(.006+.02*i)/h),drop=.61+.22*sin(i*3.7+turn);
      leaf((s,w,y)=>at(at(at(o,d,s*l),e,w*l),Y,y*l),[
        [.015,.038,0,.01],[.315,.052,.194,.024],[.501,.191,.213,.052],
        [.72,.29,.112,.119],[.82,.242,-.116,.072],[.926,.223,-.42,.134],
        [.872,.155,-drop+.068,.059],[.786,.055,-drop,.006]
      ],col,1.28);
    }
  }
  // Three bell glasses in a row, upright, each with a small lettuce dead inside it.
  for(const a of [-.9,-.32,.26]){
    const c=set(dug,a,.02,-.012);
    farGlass(()=>weatheredTurn(c,[[.215,0],[.219,.014],[.206,.032],[.2,.16],[.182,.255],[.135,.325],[.066,.362],[.03,.37]],18,[.014,.021,.026],GLASS_PANE));
    weatheredTurn(c,[[.214,-.012],[.226,.003],[.215,.018]],18,mul(pale,.62),ICE);
    weatheredTurn(c,[[.032,.364],[.024,.388],[.044,.412],[.04,.438],[0,.45]],10,mul(pale,.55),ICE);
    // An iron carrying loop beds into the glass knob. Bare metal
    // at the crown of the handle, a dark band where it is crimped.
    aside(seed,()=>{
      const q=(x,y)=>at(at(c,dug.v,x),Y,y);
      lathe(c,[[.019,.38],[.029,.385],[.031,.395],[.028,.4]],10,iron);
      farMoulding([q(-.026,.397),q(-.058,.424),q(-.052,.461),q(-.023,.48),
        q(.023,.48),q(.052,.461),q(.058,.424),q(.026,.397)],.0055,mul(iron,1.51),IRON,5);
    });
    cabbage(c,rnd(.075,.095));
  }
  // The spade left standing where the digging stopped.
  {
    const s=set(dug,.8,-.1),v=dug.v,lean=norm([.13,1,-.16]),grip=at(s,lean,1.02),ash=tint(0x6a5642);
    tube(at(s,lean,.2),grip,.018,.016,ash,WOOD,5);
    tube(at(grip,v,-.07),at(grip,v,.07),.015,.015,ash,WOOD,5,true);
    block(at(s,lean,.07),mul(v,.19),mul(lean,.3),mul(norm(cross(v,lean)),.012),iron,IRON);
    // A bent iron socket, rolled-over tread and riveted handle.
    aside(seed,()=>{
      const n=norm(cross(v,lean)),P=(x,y,z=0)=>at(at(at(s,v,x),lean,y),n,z);
      tube(P(0,.067),P(0,.223),.039,.027,iron,IRON,8);
      tube(P(0,.213),P(0,.348),.027,.021,iron,IRON,8,true);
      tube(P(0,.327),P(0,.343),.023,.024,mul(iron,1.44),IRON,8);
      for(const side of [-1,1]){
        beam(P(side*.095,.216),P(side*.015,.216),.018,.034,iron,IRON,lean);
        block(P(side*.099,.073,-.004),mul(lean,.294),mul(at(v,n,-side*.5),.031),mul(n,.011),iron,IRON);
        tube(P(0,.281,side*.018),P(0,.281,side*.029),.009,.007,agedGold,BRASS,6,true);
        tube(P(side*.056,1.02),P(side*.087,1.02),.023,.021,mul(ash,1.17),WOOD,8,true);
      }
      tube(P(0,.899),P(0,.949),.019,.021,iron,IRON,8);
      tube(P(0,.937),P(0,1.02),.021,.026,ash,WOOD,8,true);
      tube(P(0,1.021,.021),P(0,1.021,.03),.007,.006,agedGold,BRASS,6,true);
    });
  }
  // Snow the wind has left between the two.
  villageMound(4.58,-12.45,.4,1.25,.055,.03,farGround,13);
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
    for(const x of [-3.39,3.39])beam([x,.69,-5.545],[x,.69,-.09],.222,.16,soot,CHAR);
  });
  // The floor: charred planks, burned through in three places and sagging into the holes.
  const holes=[[.7,-2.9,1.7,1.3],[-1.9,-1.3,1,.8],[1.9,-4.9,.7,.6]];
  const hole=(x,z)=>holes.reduce((m,[hx,hz,rx,rz])=>min(m,hypot((x-hx)/rx,(z-hz)/rz)),9);
  // Each splice sits over a joist. The random lengths are drawn first,
  // so the burn pattern and what is built after it stay where they are.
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
    {thick:.053,holes:[[-2.96,-1.64,.6,3.16],[.78,1.86,1.49,2.69]],scorch:ruinScorch}));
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
      farMoulding([p,q,[1.32,2.107,-5.759]],.014,lead,IRON,4);
      tube(q,[1.32+s*.52,2.629,-5.759],.012,.012,iron,IRON,4);
    }
    for(let i=0;i<12;i++){
      const x=.8+i*.087;
      const a=[x,1.54,-5.766],b=[x+.085,1.54,-5.766],c=[x+rnd(.01,.083),1.55+rnd(.021,.09)+.286*abs(x-1.32),-5.766];
      const color=mul(pane,rnd(.35,.85));
      for(const p of [a,c,b])V(p,[0,0,-1],p[0],p[1],color,GLASS);
      tube(c,b,.004,.003,lead,IRON,3);
    }
    // Slightly bent lead and four soldered joints hold the last
    // diamond above the gap. A piece of the top light is still in it.
    aside(seed,()=>{
      const L=(x,y)=>[1.32+x,y,-5.759];
      for(const p of [L(0,2.615),L(-.242,2.365),L(.242,2.365),L(0,2.107)]){
        tube(at(p,Z,.022),at(p,Z,-.021),.026,.022,lead,IRON,6,true);
        tube(at(p,Z,-.016),at(p,Z,-.026),.012,.008,agedGold,BRASS,5,true);
      }
      const edge=[L(-.124,2.489),L(-.069,2.512),L(-.043,2.474),L(.008,2.534),L(.084,2.525)];
      for(let i=1;i<edge.length;i++){
        const a=edge[i-1],b=edge[i];
        for(const p of [L(0,2.615),b,a])V(p,[0,0,-1],p[0],p[1],mul(pane,i%2?.49:.37),GLASS);
        tube(a,b,.002,.002,mul(pane,1.56),ICE,3);
      }
      for(const s of [-1,1]){
        const a=L(s*.242,2.365),b=L(s*.411,2.186),end=L(s*.541,2.079);
        farMoulding([a,b,end],.01,mul(lead,.58),IRON,4);
        const foot=L(s*.527,1.537),shard=[foot,L(s*.535,1.979),L(s*.436,1.734)];
        if(s>0)shard.reverse();
        for(const p of shard)
          V(p,[0,0,-1],p[0],p[1],mul(pane,.36),GLASS);
        tube(foot,L(s*.436,1.734),.005,.002,lead,IRON,3);
        tube(L(s*.536,1.904),L(s*.536,2.141),.013,.009,lead,IRON,5,true);
      }
    });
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
    box(x,.92,-6.4,.204,.06,1.44,mul(stone,.7),SLATE);
  }
  aside(1066,()=>{
    // Dead altar lights, their wax hardened over the edges of the steps.
    for(const s of [-1,1]){
      const x=-2.3+s*.76,wax=tint(0xd1b895,.72);
      for(const [z,h] of [[-6.89,.065],[-6.76,s>0?.15:.049]]){
        // Tallow pooled at the foot, then set where it ran over
        // the cold coping. Leave the wicks black and unlit.
        aside(seed,()=>{
          turned([x,.95,z],[[.068,-.002,.66],[.071,.004,.9],[.063,.008,1],[.033,.012,.98]],12,wax,CLOTH,
            (p,j,a)=>at(p,dir(a),(.006+.003*cos(a*5))*sin(3*a+x+z)));
          taper(x,.957,z,h);
        });
        skip(2);
      }
      for(let i=0;i<3;i++){
        const z=-6.911+.047*i,bottom=.924-rnd(.008,.112),d=(i-1)*.009*s;
        aside(seed,()=>{
          const p=(a,y,b=0)=>[x+s*a,y,z+b],stem=.004+rnd(0,.003);
          // A shallow spill, with the last bead hanging off the edge.
          const tip=p(.103,bottom,d),a=rnd(.058,.078);
          farSweep([p(.031,.951),p(a,.949,d*.3),p(.094,.95,d),
            p(.102,.949,d),p(.103,.942,d),p(.101,.926,d),tip],
            [.008,.008+stem,.009,.007,stem,stem*.86,.003],6,wax,CLOTH);
          lump(tip,[stem*1.2,stem*1.85,stem*1.3],wax,CLOTH,6,3,.07);
        });
        skip(4);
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
      // Five lengths of bent wood under one tyre. Follow each arc
      // with the grain, turning it across the two ends at the break.
      const radial=sub(rim((a+b)/2,1),hub),s=i*.115,t=floor(i/6)*.379;
      for(const e of [-1,1]){
        const d=.033*e;
        face(rim(a,.515,d),rim(b,.515,d),rim(b,.577,d),rim(a,.577,d),mul(axis,e),ember,CHAR,.115,.062,s,t);
        face(rim(a,.577,d),rim(b,.577,d),rim(b,.588,d),rim(a,.588,d),mul(axis,e),iron,IRON,.123,.011,s,0);
      }
      for(const r of [.515,.588])face(rim(a,r,-.033),rim(b,r,-.033),rim(b,r,.033),rim(a,r,.033),
        r<.55?mul(radial,-1):radial,r<.55?ember:iron,r<.55?CHAR:IRON,.115,.066,s,t+.065);
      if(i===2||i===5){
        const edge=i===2?b:a,n=mul(cross(axis,sub(rim(edge,1),hub)),i===2?1:-1);
        face(rim(edge,.515,-.033),rim(edge,.588,-.033),rim(edge,.588,.033),rim(edge,.515,.033),n,ember,END_GRAIN,.073,.066);
      }
      skip(4);
      if(!(i%3))tube(rim(a,.068),rim(a,.546),.021,.015,ember,CHAR,5,true);
    }
    // The one snapped spoke is still in its socket.
    tube(rim(TAU/10,.068),rim(TAU/10,.216),.021,.014,ember,CHAR,5,true);
    const boss=h=>at(hub,axis,h),pin=tint(0x907550);
    tube(boss(-.11),boss(.09),.102,.079,soot,CHAR,10,true);
    tube(boss(-.12),boss(-.074),.106,.106,iron,IRON,10,true);
    tube(boss(-.126),boss(-.117),.055,.055,ember,CHAR,8,true);
    aside(seed,()=>{
      // Chased iron around the hub. The end of the oak axle shows
      // through it, split across the old retaining pin.
      tube(boss(-.132),boss(-.119),.092,.106,mul(iron,1.48),IRON,10);
      tube(boss(-.136),boss(-.132),.061,.092,mul(iron,.69),IRON,10);
      tube(boss(-.144),boss(-.115),.05,.064,ember,END_GRAIN,9,true);
      tube(boss(-.15),boss(-.138),.024,.036,iron,IRON,6,true);
      const q=t=>at(boss(-.142),up,t);
      tube(q(-.047),q(.061),.006,.008,pin,BRASS,5,true);
      for(let j=0;j<6;j++){
        const a=j*TAU/6;
        tube(rim(a,.079,-.126),rim(a,.079,-.137),.012,.008,pin,BRASS,6,true);
      }
      // Shoes at the felloe joints, and a pair of fasteners on
      // either side of each strap. All are on the leaning wheel.
      for(let j=0;j<10;j++){
        const a=j*TAU/10;
        if(j===1)continue;
        tube(rim(a,.549,-.03),rim(a,.549,-.041),.0095,.006,iron,IRON,5,true);
        tube(rim(a,.104),rim(a,.143),.027,.021,mul(ember,1.27),CHAR,6,true);
        if(j%2)continue;
        const p=(u,r)=>rim(a+u,r,-.036);
        block(p(0,.55),mul(sub(rim(a+.055,.55),rim(a-.055,.55)),.93),
          mul(sub(rim(a,1),hub),.069),mul(axis,.011),iron,IRON);
        for(const s of [-1,1])tube(rim(a+s*.03,.553,-.037),rim(a+s*.03,.553,-.047),.006,.004,pin,BRASS,5,true);
      }
      for(let j=0;j<5;j++){
        const a=TAU/10+rnd(-.026,.026);
        tube(rim(a,.203,rnd(-.006,.006)),rim(a+rnd(-.041,.041),rnd(.224,.276),rnd(-.009,.012)),
          .006,0,mul(ember,rnd(1.11,1.96)),CHAR,4);
      }
    });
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
      lathe(foot,[[.148,h-.164],[.176,h-.159],[.176,h-.142],[.148,h-.14]],12,iron,IRON);
    }
    // A broken iron tie left by the rafters.
    for(const s of [-1,1]){
      box(cx,4.24,cz+s*.616,1.196,.115,.036,iron,IRON);
      box(cx+s*.58,4.24,cz,.037,.115,1.196,iron,IRON);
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
    // Lay each billet on the two flats below it. Vary the length
    // along the stack, keeping the ends clear of both crossbeams.
    const x=-6.2+i*.26+r*.13+rnd(-.007,.007),y=stackBase+.133+r*.184;
    const end=[x,y,-8.546-.17*farHash(i+1,r+7)];
    tube([x,y,-7.454+.145*farHash(i,r+5)],end,.122,.122,charred(rnd(.6,1)),CHAR,8,true);
    aside(farSeed('ruin/log/'+r+'/'+i),()=>{
      // The fire ate into the cut ends unevenly, leaving a split
      // almost to the pith. Keep one grain centre across the fan.
      const pale=mul(ember,rnd(1.38,2.82)),rim=mul(pale,.76),n=[0,0,-1],pith=[rnd(-.018,.018),rnd(-.016,.016)];
      const point=(a,d)=>[d*cos(a),d*sin(a)];
      const put=([u,v],h,c)=>V(add(end,[u,v,-h]),n,u-pith[0],v-pith[1],c,END_GRAIN);
      const edge=Array.from({length:10},(_,i)=>point(i*TAU/10,rnd(.078,.112)));
      for(let i=0;i<edge.length;i++){
        put(pith,.007,pale);
        put(edge[(i+1)%edge.length],-.0005,rim);
        put(edge[i],-.0005,rim);
      }
      const splits=pick([0,1,1,1,2]);
      for(let j=0;j<splits;j++){
        const a=rnd(0,TAU);
        const tip=point(a+.4,rnd(.012,.06)),left=point(a-.06,.098),right=point(a+.06,.098);
        put(left,.0035,soot);put(tip,.0085,soot);put(right,.0035,soot);
        put(left,.0035,soot);put(right,.0035,soot);put(point(a,.114),-.001,soot);
      }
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
        block(o(z0+.019,end,.06),mul(pitch,end-z0-.019),[.049,0,0],[0,.012,0],mul(stone,1.52),ROCK);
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
      p[1]=farGround(p[0],p[2])+.003+.006*farHash(j,13);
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

// The lean that lays a copy of a kit, turned by turn, along the slope at (x, z).
function farLie(x,z,turn,n=farNormal(x,z)){
  const c=cos(turn),s=sin(turn);
  return [-Math.asin(clamp(c*n[0]+s*n[2],-1,1)),atan2(c*n[2]-s*n[0],n[1])];
}

// Dead umbels stand along the edge of the long paths: a dry ribbed stem, a fork or two, and
// at the head of each a wheel of rays that still hold their seed. They go into the nearby
// chunk's mesh, with no extra kit or draw call.
function deadUmbel(x,z,scale){
  const stem=mul(tint(0x6b5c4b),rnd(.7,1.15)),seed=tint(0xa3917a),v=rnd(0,TAU);
  const bend=grassBend([x,farGround(x,z)-.05,z],v,rnd(.62,1.02)*scale,rnd(.02,.16),rnd(.12,.5));
  const wheel=(o,d,r)=>{
    const u=norm(cross(d,abs(d[1])<.9?Y:X)),w=cross(u,d),rays=r>.07?12:7;
    for(let i=0;i<rays;i++){
      const a=i*TAU/rays+rnd(-.25,.25),out=add(mul(u,cos(a)),mul(w,sin(a))),e=at(at(o,out,r*rnd(.75,1.05)),d,r*rnd(.45,.8)),side=mul(norm(cross(out,d)),.003);
      for(const q of [sub(o,side),add(o,side),e])V(q,out,0,.6,stem,GRASS);
      // A pinch of seed at the end of the ray: two flakes set across each other.
      const s=r*rnd(.06,.1),c=mul(seed,rnd(.6,1.15));
      for(const f of [out,norm(cross(out,d))])
        for(const q of [at(e,f,-s),at(e,f,s),at(at(e,d,s*2.6),f,rnd(-.6,.6)*s)])V(q,norm(add(mul(d,.3),out)),0,1,c,GRASS);
    }
  };
  farSweep([bend(0),bend(.5),bend(1)],[.0075,.006,.0035],3,stem);
  wheel(bend(1),norm(sub(bend(1),bend(.9))),.1*scale);
  for(let i=0;i<2;i++){
    const o=i?lerp(bend(.5),bend(1),.34):lerp(bend(0),bend(.5),.9);
    const a=v+(i?2.3:-1.1)+rnd(-.4,.4),d=norm(dir(a,rnd(1.3,2.2))),tip=at(o,d,rnd(.16,.3)*scale);
    farSweep([o,tip],[.0045,.0025],3,stem);
    wheel(tip,d,.062*scale);
    // The dry sheath of a leaf, curled back where the fork leaves the stem.
    const l=at(at(o,dir(a+.6),.07*scale),Y,-.05*scale),f=mul(dir(a+PI*.5),.012);
    for(const q of [sub(o,f),add(o,f),l])V(q,dir(a,.5),0,.7,mul(stem,1.3),GRASS);
  }
}

// A low drift against something on open ground, rx by rz about (x, z). Its rim is long and
// thin and lets the ground show through, so it has no outline. ground(x, z) is the height it
// lies on.
function groundDrift(x,z,rx,rz,h,turn,ground,n=13){
  const k=x*1.7+z*2.3,c=cos(turn),s=sin(turn),P=[],D=[],U=[],rings=[1,.8,.56,.28];
  const spot=(u,v,t)=>{const X=x+c*u-s*v,Z=z+s*u+c*v;return [X,ground(X,Z)+t,Z]};
  for(let i=0;i<n;i++){
    const a=i/n*TAU,w=.62+.6*farNoise(cos(a)*1.4+k,sin(a)*1.4-k)+.22*farNoise(cos(a)*4+k,sin(a)*4+k);
    const lie=rings.map(q=>q<1?h*(1-q*q)**2*(.85+.3*farNoise(cos(a)*q*3+k,sin(a)*q*3)):-.018);
    P.push(rings.map((q,j)=>spot(rx*(cos(a)*w*q+.12*(1-q)),rz*sin(a)*w*q,lie[j])));D.push(lie);
    U.push([0,.17+.24*farNoise(cos(a)*3+k,sin(a)*3),.72,1]);
  }
  villageSheet(P,D,{round:true,ground:1,paint:(i,j)=>[villageUnder,SNOW,U[i][j]]});
  const o=spot(rx*.12,0,h*.97);
  for(let i=0;i<n;i++)for(const p of [o,P[(i+1)%n][3],P[i][3]])V(p,Y,1,1,villageUnder,SNOW);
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
        deadUmbel(pt[0],pt[2],rnd(.55,1.2));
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

// What years of carts have left on the roads: two ruts between crusts of frozen mud, ice
// standing in them, and here and there a puddle frozen right across.
function trackWear(){
  const mud=tint(0x39312a),murk=tint(0x20272e),frozen=tint(0x465560);
  for(const [name,path] of Object.entries(farTracks)){
    if(name==='ravine')continue;
    const lengths=[0];
    for(let k=1;k<path.length;k++)lengths.push(lengths[k-1]+hypot(path[k][0]-path[k-1][0],path[k][1]-path[k-1][1]));
    const total=lengths[lengths.length-1];
    // The point s metres along the road and w to one side of its middle, h over the ground.
    const on=(s,w,h)=>{
      let k=1;while(k<path.length-1&&lengths[k]<s)k++;
      const f=clamp((s-lengths[k-1])/(lengths[k]-lengths[k-1])),way=i=>{const a=path[max(0,i-1)],b=path[min(path.length-1,i+1)];return norm([b[0]-a[0],0,b[1]-a[1]])};
      const u=norm(lerp(way(k-1),way(k),f)),x=mix(path[k-1][0],path[k][0],f)-u[2]*w,z=mix(path[k-1][1],path[k][1],f)+u[0]*w;
      return [x,farGround(x,z)+h,z];
    };
    const strip=(rows,put)=>{
      for(let i=1;i<rows.length;i++)for(let j=1;j<rows[0].length;j++)
        for(const [k,l] of [[i-1,j-1],[i-1,j],[i,j],[i-1,j-1],[i,j],[i,j-1]])put(rows[k][l],l,j);
    };
    const kept=s=>s<total-1&&farOpen(...[0,2].map(i=>on(s,0,0)[i]))<.7;
    // Puddles come first, so that the ruts can stop at the edge of the water.
    const pools=[];
    for(let s=rnd(6,11);s<total-4;s+=rnd(9,19)){
      const a0=on(s-.7,0,0)[1],a1=on(s+.7,0,0)[1];
      if(!kept(s)||abs(a0-a1)>.09)continue;
      const long=rnd(.5,1);pools.push([s-long*.9,s+long*.9]);
      const wide=rnd(.28,.46),off=rnd(-.3,.3),wave=rnd(0,90),count=26,deep=mul(murk,rnd(.7,1.1));
      const ring=(j,scale,seed)=>farNoise(cos(j*TAU/count)*scale+wave,sin(j*TAU/count)*scale+seed);
      const rim=(j,f,h,out=0)=>{const a=j*TAU/count,r=f*(.4+.75*ring(j,1.5,0)+.22*ring(j,4.6,9)+.16*ring(j,9.3,3));return on(s+cos(a)*(long*r+out),off+sin(a)*(wide*r+out),h)};
      // Rings from the bare road inward: thin snow, deepest a hand's breadth from the water and
      // ragged where it meets the ice, then clear ice to the middle.
      const rings=[],heart=on(s,off,.013);
      for(let j=0;j<=count;j++)rings.push([[rim(j,1,-.009,.16+.24*ring(j,2.3,31)),0],[rim(j,1,.014,.055),.2+.42*ring(j,3.1,17)],[rim(j,1,.013),.13+.3*ring(j,5.3,23)],[rim(j,1,.0125)],[rim(j,.5,.013)]]);
      strip(rings,([q,u],l,j)=>{if(j!==3)j<3?V(q,Y,u,j<2?1:0,frozen,SNOW):V(q,Y,q[0],q[2],deep,ICE)});
      for(let j=0;j<count;j++)for(const q of [heart,rings[j+1][4][0],rings[j][4][0]])V(q,Y,q[0],q[2],deep,ICE);
    }
    for(const side of [-1,1]){
      let s=rnd(.8,2.5);
      while(s<total-2){
        const pool=pools.find(q=>q[1]>s),l=min(rnd(2.4,7.5),total-1-s,pool?pool[0]-s:99);
        if(l<1.1){s=pool&&pool[0]-s<1.1?pool[1]:total;continue}
        const n=Math.ceil(l/.62),gauge=side*rnd(.42,.5),phase=rnd(0,9),sway=q=>.16*(farNoise(q*.7,phase+3)-.5);
        if(kept(s)&&kept(s+l)){
          // The crusts thrown up on either side of the wheel, broken and uneven.
          for(const e of [-1,1]){
            const rows=[];
            for(let i=0;i<=n;i++){
              const t=i/n,q=s+l*t,fade=min(1,5*t*(1-t)+.02),lump=farNoise(q*3.1+phase,e*3),h=(.004+.026*lump*lump)*fade,w=gauge+sway(q)+e*(.14+.07*(farNoise(q*1.9,phase+e)-.5)),b=.045+.05*lump;
              rows.push([on(q,w-b,-.007),on(q,w-e*.02,h),on(q,w+b,-.007)]);
            }
            // The inner side is bare mud. Snow has caught on the outer one here and there.
            const a=on(s,0,0),b=on(s,.5,0),lie=[-.45,0,.45].map(k=>norm(add(Y,mul(norm([b[0]-a[0],0,b[2]-a[2]]),k)))),col=mul(mud,rnd(.8,1.2)),outer=e>0?2:1;
            strip(rows,(q,l,j)=>j===outer?V(q,lie[l],l===1?.05+.36*smooth(.35,.85,farNoise(q[0]*2.7,q[2]*2.7)):0,1,col,SNOW):V(q,lie[l],q[0],q[2],col,SOIL));
          }
          let p=s+rnd(.3,.8);
          while(p<s+l-.8){
            const m=min(rnd(.5,2.4),s+l-.3-p),r=rnd(.05,.085),k=max(5,Math.ceil(m/.28)),rows=[];
            // The ice runs in under the crusts on either side, so they give it its edge.
            for(let i=0;i<=k;i++){
              const t=.5-.5*cos(PI*i/k),q=p+m*t,w=max(.08,sqrt(1-(2*t-1)**4)),e=(farNoise(q*2.1,phase)-.5)*.05+sway(q);
              const l=w*(.7*r+.05*farNoise(q*3.7+9,phase)),g=w*(.7*r+.05*farNoise(q*3.7,phase+4));
              rows.push([[-l-.05*w,-.012],[-l,.007],[g,.007],[g+.05*w,-.012]].map(([x,h])=>on(q,gauge+e+x,h)));
            }
            const col=mul(murk,rnd(.7,1.2));
            strip(rows,q=>V(q,Y,q[0],q[2],col,ICE));
            p+=m+rnd(.25,1.6);
          }
        }
        s+=l+rnd(.6,4);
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
    for(let j=1;j<arch.length;j++)plumbBeam(arch[j-1],arch[j],.068,.08,mortar,ROCK);
    farMoulding(arch.map(v=>at(v,n,.047)),.013,gilt,BRASS,5);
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
    if(j===1)face(...a,mul(Y,-1),iron,SLATE,1.326,1.098);
    for(let i=0;i<4;i++){
      const k=(i+1)%4,N=norm(cross(sub(b[i],a[i]),sub(a[k],a[i])));
      face(a[i],a[k],b[k],b[i],N,j===1?iron:slate,SLATE,.87,.28);
      // Only the lowest hip lies flat enough to hold any snow.
      if(j===2)villageSnowOn(a[i],a[k],b[k],b[i],.055,{step:.45,lip:.03,bare:.3});
      tube(a[i],b[i],.024,.024,iron,IRON,5);
    }
  }
  rock(p(0,3.337),.314,.088,.298,mortar);
  const tip=p(0,3.366);
  lathe(tip,[[.116,0],[.082,.076],[.07,.106],[.087,.167],[.065,.219],[0,.359]],8,gilt,BRASS);
  // The bronze device and the coloured border are independent of the
  // arch, so the same stonework can shelter four very different silhouettes.
  const badge=(x,y,d=.232)=>p(x,y+1.794,d);
  const disk=(r,z,col,m)=>tube(badge(0,0,z),badge(0,0,z+.023),r,r,col,m,32,true,PI/32);
  disk(.314,.034,mortar,ROCK);disk(.286,.056,gilt,BRASS);
  disk(.261,.078,iron,IRON);disk(.232,.1,glow,LAMP);
  disk(.207,.122,iron,IRON);
  for(let i=0;i<8;i++){
    const a=TAU*i/8;
    nail(badge(.28*cos(a),.28*sin(a),.077),.014);
  }
  const motif=(x,y)=>badge(x,y,.144);
  // A continuous strip of enamel between the two bevels of a brass
  // channel. Mitre the corners in the plane of the badge so light
  // follows the stroke even at the pointed bow of the boat.
  const line=(points,r=.012)=>{
    const count=points.length-1,pt=points.map(([x,y])=>motif(x,y));
    const loop=hypot(...sub(pt[count],pt[0]))<1e-5;
    const across=i=>norm(cross(n,sub(pt[i+1],pt[i])));
    const row=pt.map((q,i)=>{
      const a=across(i?i-1:loop?count-1:0),b=across(i<count?i:loop?0:count-1);
      const turn=norm(add(a,b)),width=mul(turn,r/max(.48,dot(a,turn)));
      return [[-1,0],[-.52,.89],[.52,.89],[1,0]].map(([w,d])=>at(at(q,width,w),n,r*d));
    });
    const enamel=mul(glow,.72);
    for(let i=0;i<count;i++){
      const a=row[i],b=row[i+1],out=across(i),length=hypot(...sub(pt[i],pt[i+1]));
      for(let j=0;j<3;j++)face(a[j],b[j],b[j+1],a[j+1],norm(at(n,out,(j-1)*1.85)),
        j===1?enamel:gilt,j===1?LAMP:BRASS,length,r);
    }
    if(!loop)for(const i of [0,count]){
      const outward=norm(sub(pt[i],pt[i?i-1:1]));
      face(...row[i],outward,gilt,BRASS,r*2,r);
    }
    skip(count*4); // the two round wires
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
    for(let j=0;j<=32;j++){
      const a=TAU*j/32;
      rim.push([.163*cos(a),.163*sin(a)]);
      if(j%4===2)line([[0,0],rim[j]],.009);
    }
    aside(seed,()=>line(rim,.018));skip(4*16);
    nail(motif(0,0),.041);
    for(const d of [-1,1])line([[.095*d,-.116],[.184*d,-.103],[.216*d,-.056]]);
  }
  // Two candles are still alight. The enamel and the flames both
  // belong to the night lighting on this side of the glass.
  for(let i=0;i<5;i++){
    const foot=p(-.239+.112*i,1.265,rnd(.169,.301)),h=rnd(.058,.164),lit=i===1||i===4;
    aside(seed,()=>{
      lathe(foot,[[.048,-.002],[.046,.007],[.039,.008],[.036,.003],[0,.003]],10,gilt,BRASS);
      taper(...at(foot,Y,.003),h,lit?[1.38,.48,.091]:null,LAMP);
    });
    skip(lit?6:4);
  }
  // Pinned strips of mourning silk, with a woven border that
  // follows the folds and a little fork in the cut ends.
  for(const d of [-1,1]){
    const cloth=(s,t)=>{
      const f=(.421+sin(t*4)*.097)*d,w=.049-.019*t;
      const cut=t>.93?(1-abs(s))*(t-.93)*.31:0;
      return p(f+w*s,1.127-t*(d>0?.574:.311)+cut,
        .497+.026*sin(9*t)+.011*s+.009*sin(6*t+4*s)*smooth(0,.3,t));
    };
    const red=tint(0x771935),hem=tint(0xc2885d,.73);
    roomSheet(cloth,[-1,-.92,-.81,-.4,0,.46,.81,.92,1],Array.from({length:13},(_,i)=>i/12),n,
      (s,t,i)=>i===1||i===2||i===6||i===7?hem:mul(red,.8+.37*sin(t*6+4*s)),CLOTH,.04,.58);
    const head=p(.421*d,1.127,.479);
    nail(head,.043);
    aside(seed,()=>{
      nail(at(head,n,.034),.028,iron);
      nail(at(head,n,.05),.016,gilt);
    });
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
      // Fieldstones of every length laid dry in rough courses over a dark core, each face
      // dressed to a cushion, with a cap of tilted slabs where the wall still has one.
      const out=cross(d,Y),span=(t,y)=>at(lerp(a,b,t),Y,y);
      const capped=i%3!==2,beds=[-.2];
      // Bring the core right under the tilted caps, even on the
      // downhill side. Keep it lower where the coping is gone.
      const core=capped?H-.003:H-.06;
      block(span(.5,core*.5-.17),mul(sub(b,a),.985),mul(Y,core+.34),mul(out,.32),mul(mortar,.6),ROCK);
      while(H-beds[beds.length-1]>.24)beds.push(beds[beds.length-1]+rnd(.11,.21));
      beds.push(H);
      for(let k=1;k<beds.length;k++)for(let t=0,skew=0;t<.99;){
        const w=rnd(.16,.52),end=t+w>.85?1:t+w,lean=end<1?rnd(-.02,.02):0,top=k===beds.length-1;
        // Where the wall has lost its cap it has lost a stone here and there besides.
        if(!top||capped||rnd()<.72){
          const g=[.007,.007,.007+rnd(0,.02),.007+rnd(0,.02)],deep=rnd(.18,.222),c=mul(stone,rnd(.48,1.12));
          const rim=[[t-skew+.01,beds[k-1]+g[0]],[end-lean-.01,beds[k-1]+g[1]],[end+lean-.01,beds[k]-g[2]],[t+skew+.01,beds[k]-g[3]]];
          const mt=(t+end)/2,my=(beds[k]+beds[k-1])/2,wide=(end-t)*.716,high=beds[k]-beds[k-1];
          // Bed both faces in the core, including the proudest blocks.
          const back=(j,e)=>at(span(...rim[j]),out,e*.153);
          for(const e of [-1,1]){
            const n=mul(out,e),F=rim.map(([x,y])=>at(span(mix(x,mt,rnd(.1,.34)),mix(y,my,rnd(.16,.52))),out,e*(deep+rnd(.012,.034))));
            face(...F,n,c,ROCK,wide*1.4,high*1.4,t*3,beds[k]);
            for(let j=0;j<4;j++){
              const h=(j+1)%4,A=back(j,e),B=back(h,e),away=sub(lerp(A,B,.5),at(span(mt,my),out,e*.153));
              face(A,B,F[h],F[j],norm(add(n,mul(norm(away),.8))),mul(c,.8),ROCK,.2,.05,t*3+j,beds[k]);
            }
          }
          if(top)face(back(3,-1),back(2,-1),back(2,1),back(3,1),Y,mul(c,.95),ROCK,wide*1.4,.5,t*3,H);
          // The two ends of the run show the stones' whole depth.
          if(i===0&&t===0)face(back(0,-1),back(0,1),back(3,1),back(3,-1),mul(d,-1),mul(c,.8),ROCK,.5,high*1.4,0,beds[k]);
          if(end===1)face(back(1,-1),back(1,1),back(2,1),back(2,-1),d,mul(c,.8),ROCK,.5,high*1.4,0,beds[k]);
        }
        t=end;skew=lean;
      }
      if(capped){
        const p=span(.5,H+.03),tilt=rnd(-.05,.05),turn=rnd(-.05,.05);
        const along=at(mul(sub(b,a),1.01),out,turn),wide=at(mul(out,.5),Y,tilt*.5),top=(x,z)=>at(add(add(p,mul(along,x)),mul(wide,z)),Y,.0375);
        block(p,along,add(mul(Y,.075),mul(out,tilt*.075)),wide,mul(slate,rnd(.8,1.15)),SLATE);
        villageSnowOn(top(-.5,-.5),top(.5,-.5),top(.5,.5),top(-.5,.5),.05,{step:.3,lip:.03,bare:.32});
      }else for(let k=0;k<3;k++){
        // Stones that have come off lie along the foot.
        const r=rnd(.09,.17),q=at(at(lerp(a,b,rnd(0,1)),out,(rnd()<.5?-1:1)*rnd(.34,.6)),Y,0);
        lump([q[0],farGround(q[0],q[2])+r*.25,q[2]],[r,r*.62,r*.85],mul(stone,rnd(.6,1)),ROCK,7,4,.16);
      }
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
  // Pin the two crossbars into the rolled bead. Follow the actual
  // lower bevel for the ice, including the mitre at its point.
  aside(seed,()=>{
    for(const i of [1,2,4,5])
      tube(P(bead[i],.449),P(bead[i],.484),.025,.016,bronze,BRASS,6,true);
  });
  for(let i=0;i<4;i++){
    const f=rnd(.1,.9),q=lerp(P(bead[i%2?1:5],.466),P(bead[0],.466),f);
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
      skip(6); // Keeps the tones of the masonry that follows.
      for(const d of [-1,1]){
        const q=x+d*.336;
        lathe([q,.552,.368*t],[[.108,0],[.095,.252],[.065,.311],[.058,2.091],[.098,2.234],[.114,2.36]],6,slate,SLATE);
        for(const h of [.864,2.609])
          lathe([q,h,.368*t],[[.058,0],[.078,.008],[.078,.032],[.061,.041]],6,bronze,BRASS);
      }
      aside(farSeed('gate/rime'+x+t),()=>{
        ledgeSnow([x-.477,3.269,.366*t],[x+.477,3.269,.366*t],.183,.054,[0,0,t]);
        ledgeSnow([x-.392,.577,.392*t],[x+.392,.577,.392*t],.08,.039,[0,0,t]);
      });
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
      // Stop the band just shy of each joint so that its returns
      // don't fight the end faces of the stone from oblique angles.
      const border=[edge(a+.001,.066),edge(b-.001,.066),edge(b-.001,.162),edge(a+.001,.162)];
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
  lathe([0,peak-.101,0],[[.018,0],[.052,.021],[.059,.045],[.092,.063],[.092,.085]],8,bronze,BRASS);
  lathe([0,peak-.3,0],[[.077,0],[.079,.018],[.042,.086],[.017,.103]],8,bronze,BRASS);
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
      beam([x,foot+.21,d*1.201],[x,2.53,d*.083],.208,.195,oak,WOOD);
      // The braces must miss the end bells and their drops even at the
      // widest point of the bronze lip.
      beam([x,2.86,d*.065],[2.047*s,beamHeight,d*.065],.132,.121,oak);
    }
    for(const y of [.379,.552,2.56,3.03,4.037,4.493]){
      box(x,y,0,.32,.103,.349,iron,y>2&&y<4?SLATE:IRON);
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
    // Red burial tabs folded over the beam and tacked to both
    // sides. Each strip has torn along a different bias.
    for(const d of [-1,1]){
      const end=min(4.014,h+.51-.15*(i%2));
      const fall=[[4.476,0,0],[4.475,.16,0],[4.463,.17,0],[4.26,.173,0],
        [4.09,.176,.012],[mix(4.09,end,.76),.205,.039*d],[end,.19,.05*d]];
      const rows=fall.map(([y,z,t],j)=>[-1,-.735,0,.735,1].map(k=>{
        const hem=j===fall.length-1,fold=j>3?.008*sin(1.84*k+.6*j):0;
        return [x+t+.036*k,y+(hem?.019*(1-abs(k))+.014*k*d:0),d*(z+fold)];
      }));
      weatheredSkin(rows,(j,k)=>k===0||k===4?mul(rim,.55):mul(claret,j>2?.82:1),CLOTH);
      aside(seed,()=>{
        tube([x,4.286,.148*d],[x,4.286,.183*d],.022,.017,rim,BRASS,6,true);
      });
    }
    if(i===-2){
      for(const k of [-1,0,1])tube([x,h+.1,0],[x+.092*k,h-.263+.085*k,.091],.014,0,oak,WOOD,4);
      continue;
    }
    const p=[x,h,0],patina=tint(i%2?0x617062:0x977249);
    // The thick, polished return of the casting is visible from
    // below. The dark patina carries up into the two waist rings.
    const turn=(rows,col)=>lathe(p,rows.map(([a,b])=>[a*r,b*r]),16,col,BRASS);
    turn([[0,.208],[.4,.208],[.644,-.684],[.898,-1],
      [1.056,-1],[.761,-.686],[.543,.343],[.41,.53],[0,.53]],patina);
    turn([[.89,-.97],[.918,-1.022],[1.067,-1.023],[1.079,-.983],[1.004,-.917],[.929,-.916]],rim);
    skip(2);
    tube(at(p,Y,r*.25),at(p,Y,-r*1.16),.021,.021,iron,IRON,5);
    lump(at(p,Y,-r*1.157),[.065,.083,.065],iron,IRON,6,3,.01);
    aside(seed,()=>{
      tube(at(p,Y,r*.491),at(p,Y,r*.78),.073,.042,rim,BRASS,8,true);
      turn([[.527,.216],[.591,.23],[.594,.267],[.524,.3]],rim);
      turn([[.704,-.648],[.785,-.63],[.764,-.582],[.699,-.568]],mul(rim,.7));
      turn([[.683,-.54],[.75,-.52],[.756,-.508],[.685,-.499]],rim);
      // Cast drops repeat the little nail heads down the posts.
      for(let j=0;j<8;j++){
        const d=dir(j*PI/4);
        tube(at(p,d,.601*r),at(p,d,.701*r),.083*r,.051*r,rim,BRASS,5,true);
      }
      tube([x,4.09,0],[x,4.127,0],.052,.067,iron,IRON,7,true);
    });
  }
}

// A box vault half buried in the hillside. The slab in front has slid
// sideways on its runners. The candles inside are behind the grille.
function vaultDoor(ground,base,light){
  const ash=tint(0x877b72),slate=tint(0x574e50),iron=tint(0x302832);
  const bronze=tint(0xb08349);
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
    villageTurned(col,[[.237,0],[.21,.178],[.136,.237],[.114,1.288],[.171,1.404],[.237,1.426],[.26,1.676]],10,slate,SLATE);
    for(const y of [.252,1.259])tube(at(col,Y,y),at(col,Y,y+.066),.162,.157,bronze,BRASS,8,true);
    // Lidded urns before the edge of the roof.
    const urn=[s*1.617,2.184,.761];
    villageTurned(urn,[[.217,0],[.214,.082],[.082,.108],[.106,.197],[.219,.317],[.221,.49],[.131,.629],
      [.168,.685],[.18,.761],[.051,.806],[.065,.846],[0,.993]],9,mul(ash,.86),ROCK);
    tube(at(urn,Y,.461),at(urn,Y,.524),.231,.224,bronze,BRASS,8,true);
    for(const d of [-1,1])farMoulding([[urn[0]+.137*d,2.786,.772],[urn[0]+.347*d,2.727,.772],
      [urn[0]+.293*d,2.58,.772],[urn[0]+.177*d,2.549,.772]],.026,bronze,BRASS,5);
  }
  box(0,2.016,-.173,3.838,.161,2.296,slate,SLATE);
  box(0,2.144,-.173,3.948,.097,2.367,ash,ROCK);
  const pediment=[[-1.377,2.179],[1.377,2.179],[0,2.942]];
  villagePlate(wall,pediment,.952,-1.278,slate,ROCK);
  for(const s of [-1,1]){
    plumbBeam([s*1.474,2.187,-.1195],[0,2.994,-.1195],.112,2.383,ash,ROCK);
    plumbBeam([s*.958,2.262,.968],[0,2.771,.968],.047,.036,bronze,BRASS);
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
      // Clipped bronze collars hold the straps shut around each
      // bar. Only the broken pair have lost both rivets.
      for(const [y,h] of [[1.32,.045],[.679,.038]]){
        const W={o:[x,y,.628],n:Z,u:X},w=.0325;
        villagePlate(W,[[w,h-.01],[w-.01,h],[-w+.01,h],[-w,h-.01],
          [-w,-h+.01],[-w+.01,-h],[w-.01,-h],[w,-h+.01]],.032,-.032,bronze,BRASS);
        aside(seed,()=>{
          const p=[x,y,.657];
          tube(p,at(p,Z,.01),.021,.019,mul(iron,.81),IRON,8,true);
          tube(p,at(p,Z,.016),.014,.011,bronze,BRASS,6,true);
        });
        skip(2);
      }
    }
  }
  for(const [a,b] of [[-.961,-.318],[.137,.969]])for(const y of [1.317,.675]){
    box((a+b)*.5,y,.621,b-a,.04,.047,iron,IRON);
  }
  box(0,.63,-.487,1.942,.104,.946,mul(ash,.69),ROCK);
  box(0,.48,-.588,1.502,.352,.74,slate,ROCK);
  for(let j=0;j<8;j++){
    const x=-.725+j*.211,p=[x,.682,rnd(-.565,-.267)],h=rnd(.099,.351);
    const lit=j===2||j===4||j===7;
    aside(seed,()=>taper(...p,h,lit?[2.08,.518,.131]:null,LAMP,.043));
    skip(lit?6:4);
  }
  light(-.327,.986,.138,[1.12,.347,.082],2.83);
  for(const s of [-1,1]){
    const eave=[1.51*s,2.226,0],ridge=[.02*s,3.05,0];
    villageSnowOn(at(eave,Z,1.05),at(eave,Z,-1.29),at(ridge,Z,-1.29),at(ridge,Z,1.05),.085,{lip:.04});
  }
  villageSnowOn([-1.9,.301,1.13],[.1,.301,1.13],[.1,.301,.72],[-1.9,.301,.72],.06,{lip:.02,bare:.32});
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
        plumbBeam(spring,end,.061,.101,iron,IRON);
        box(end[0],end[1],end[2],.112,.093,.154,brass,BRASS);
      }
    }
  }
  box(0,.903,0,3.366,.137,1.308,black);
  box(0,.95,0,3.424,.03,1.36,brass,BRASS);
  box(0,.988,0,3.456,.05,1.383,black);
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
    villageQuad(u,v,q,p,oak,WOOD,hypot(...sub(u,v)),.349);
    villageQuad(atR(b,.89,1.11),atR(b,.97,1.455),atR(a,.97,1.455),atR(a,.89,1.11),satin,CLOTH);
    // The bead turns with the sides of the shell. Meet at the
    // corners without doubling the highlight on the flat of the rim.
    const lip=(end,k,h)=>atR(end,k,1.455+h);
    for(const [r,h,s,g] of [[1.018,-.022,1.018,.013],[1.018,.013,1.006,.023],
      [1.006,.023,.965,.023],[.965,.023,.955,.01],[.955,.01,.955,-.023],[.955,-.023,1.018,-.022]])
      villageQuad(lip(a,r,h),lip(a,s,g),lip(b,s,g),lip(b,r,h),brass,BRASS,.045,hypot(...sub(u,v)));
    skip(2);
    if(i===1||i===3)for(const f of [.19,.659]){
      const mount=t=>lerp(lerp(p,q,t),lerp(u,v,t),.56);
      const start=mount(f),end=mount(f+.159);
      const out=[0,-.074,i===1?-.059:.059];
      farMoulding([start,add(start,out),add(end,out),end],.019,brass,BRASS,6);
      aside(seed,()=>{
        const d=Math.sign(out[2]),a=add(start,out),b=add(end,out);
        tube(lerp(a,b,.16),lerp(a,b,.84),.024,.023,black,WOOD,8,true);
        for(const t of [.156,.84]){
          const m=lerp(a,b,t),axis=norm(sub(b,a));
          tube(at(m,axis,-.007),at(m,axis,.007),.027,.026,brass,BRASS,8,true);
        }
        for(const h of [start,end]){
          const p=at(h,Z,.011*d),q=at(h,Z,.023*d);
          tube(p,q,.033,.031,black,IRON,8,true);
          tube(h,at(h,Z,.031*d),.018,.015,brass,BRASS,6,true);
        }
        for(const h of [start,end])
          tube(at(h,Z,-.012*Math.sign(out[2])),at(h,Z,.013*Math.sign(out[2])),.049,.043,brass,BRASS,8,true);
      });
    }
  }
  for(const s of [-1,1]){
    const x=1.514*s;
    for(const d of [-1,1]){
      const o=[x,1.081,d*.551];
      villageTurned(o,[[.109,0],[.099,.138],[.063,.236],[.052,.99],[.103,1.191],[.095,1.345]],9,black,IRON);
      for(const [h,r] of [[.15,.106],[1.16,.112]])tube(at(o,Y,h),at(o,Y,h+.035),r,r,brass,BRASS,9,true);
      lathe([x,2.576,d*.551],[[.082,0],[.05,.138],[.09,.28],[0,.423]],7,brass,BRASS);
    }
    // A pleated valance in two swags with a bullion fringe under it, and at either end a
    // drape gathered to the post by a cord. All of it is stiff with frost and hangs still.
    const wave=48,hem=(t,f)=>{
      const sag=.5-.5*cos(t*TAU*2),pleat=sin(t*TAU*9+.8*sin(t*17));
      return [mix(-1.509,1.509,t),2.411-f*(.16+.3*sag**.8+.014*pleat),(.594+(.012+.034*f)*pleat+.035*sag*f)*s];
    };
    const cloth=[0,.4,.8,1].map(f=>Array.from({length:wave+1},(_,i)=>hem(i/wave,f)));
    const fringe=[1,1.11].map(f=>cloth[3].map((q,i)=>f>1?add(q,[0,-.047,.004*s*(i%2)]):q));
    for(const [rows,col] of [[cloth,velvet],[fringe,mul(brass,.5)]])weatheredSkin(s>0?rows.reverse():rows,col,CLOTH);
    aside(seed,()=>{
      // Bundles of dull bullion, caught into the lower fold of
      // the valance. Keep the broken edge visible in silhouette.
      for(let j=1;j<wave;j+=2){
        const a=fringe[s>0?0:1][j],b=at(a,Y,-.053-.023*sin(j*5));
        tube(at(a,Y,.016),b,.009,.012,mul(satin,.8),CLOTH,5,true);
        tube(at(a,Y,-.004),at(a,Y,-.018),.013,.013,brass,BRASS,5,true);
      }
      for(const d of [-1,1]){
        const a=[1.486*d,1.721,.632*s];
        tube(at(a,Z,-.027*s),at(a,Z,.029*s),.042,.032,satin,BRASS,8,true);
        tube(at(a,Z,.024*s),at(a,Z,.033*s),.023,.019,velvet,GARNET,7,true);
      }
    });
    for(const d of [-1,1]){
      const rows=[[2.4,.36,.05,.17],[2.15,.27,.05,.13],[1.86,.13,.035,.055],[1.724,.055,.02,0],[1.6,.1,.03,.02],[1.36,.17,.045,.05],[1.125,.2,.05,.06]].map(([y,w,deep,off],j)=>
        Array.from({length:11},(_,i)=>[d*(1.5-off-w*(i/10-.32)),y-.012*sin(i*2.2)*(j===6),s*(.574+deep*sin(i*1.9+j*.13))]));
      weatheredSkin(s*d>0?rows:rows.reverse(),(j,i)=>mul(velvet,.62+.5*abs(sin(i*.95+.4))),CLOTH);
      tube([1.486*d,1.7,.574*s],[1.486*d,1.748,.574*s],.066,.062,mul(brass,.7),BRASS,8);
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
  // The pole the horses were hitched to has been let down in the grass.
  const hitch=[1.19,ground(1.153,0)+.5,0],rest=[3.05,ground(3.05,.12)+.03,.12];
  beam(hitch,rest,.075,.066,oak);
  tube(lerp(hitch,rest,.96),at(rest,sub(rest,hitch),.02),.05,.046,iron,IRON,7,true);
  beam([1.5,lerp(hitch,rest,.17)[1]+.05,-.52],[1.5,lerp(hitch,rest,.17)[1]+.05,.56],.055,.06,oak);
  base(2.16,.05,.62,.2,.5);
  // Snow on the roof, blown against the wheels and lying where the driver would have stood.
  villageSnowOn([-1.62,2.625,.64],[1.62,2.625,.64],[1.62,2.625,-.64],[-1.62,2.625,-.64],.075,{lip:.03});
  villageSnowOn([1.17,1.104,.5],[1.64,1.104,.5],[1.64,1.104,-.5],[1.17,1.104,-.5],.04,{lip:0,step:.24});
  groundDrift(-1.02,-.72,1.4,.6,.17,.12,ground);
  groundDrift(1.3,-.8,.95,.5,.12,-.2,ground);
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
    // The stems rake outward as they rise, so the planks run out longer toward the rail.
    return [x+.27*h*sqrt(h)*t*t*t,.364+.89*h+.372*t*t,d*(width+offset)];
  };
  for(let i=0;i<12;i++){
    const a=hull(i,0,1),b=hull(i+1,0,1);
    block([(a[0]+b[0])/2,(a[1]+b[1])/2-.018,0],[b[0]-a[0],b[1]-a[1],0],[0,.143,0],[0,0,.374],tar);
    for(const d of [-1,1]){
      beam(hull(i,5,d),hull(i+1,5,d),.103,.119,tar);
      for(let j=0;j<5;j++){
        if(d===1&&j>0&&i>=3+(j%3)&&i<=9-j%2)continue;
        const p=hull(i,j,d),q=hull(i+1,j,d),r=hull(i+1,j+1,d),v=hull(i,j+1,d);
        const n=mul(norm(cross(sub(q,p),sub(v,p))),d);
        const col=mul(j===4?blue:oak,rnd(.721,1.068));
        face(p,q,r,v,n,col,WOOD,.393,.185,i*.393,j*.191);
        // Show the thickness and cut ends of the broken strakes.
        const inside=(x,y)=>hull(x,y,d,-.023);
        const P=inside(i,j),Q=inside(i+1,j),R=inside(i+1,j+1),V=inside(i,j+1);
        face(P,Q,R,V,mul(n,-1),mul(col,.74),WOOD,.393,.185,i*.393,j*.191);
        if(d>0&&j>0){
          if(i+1===3+j%3)face(q,r,R,Q,X,col,END_GRAIN,.182,.022);
          if(i===10-j%2)face(p,v,V,P,mul(X,-1),col,END_GRAIN,.182,.022);
        }
        aside(seed,()=>{
          // A rivet near the end of each plank.
          if(i>0){
            const a=lerp(lerp(p,q,.09),lerp(v,r,.09),.362);
            tube(at(a,n,-.009),at(a,n,.009),.013,.009,mul(iron,1.38),IRON,5,true);
          }
        });
        const shadow=at(p,n,.018),other=at(q,n,.018);
        face(shadow,other,at(q,Y,.03),at(p,Y,.03),n,tar,WOOD,.39,.03);
        if(j===4)face(at(v,n,.009),at(r,n,.009),at(at(r,n,.011),Y,-.079),
          at(at(v,n,.011),Y,-.079),n,bone,WOOD,.39,.079);
      }
    }
  }
  for(let i=1;i<12;i++){
    for(const d of [-1,1]){
      const rib=Array.from({length:6},(_,j)=>hull(i,j,d,-.028));
      farMoulding(rib,.044,mul(oak,.669),WOOD,4);
      const p=hull(i,5,d);
      tube(at(p,Y,.039),at(p,Y,.071),.022,.017,iron,IRON,5,true);
    }
    if(i===3||i===8){
      const a=hull(i,3,-1),b=hull(i,3,1);
      beam(a,b,.065,.26,oak);
    }
  }
  for(const i of [0,12]){
    const stem=[0,1,2,3,4,5].map(j=>{const p=hull(i,j,1);return [p[0],p[1],0]}),out=i?1:-1;
    stem[0][1]-=.19;stem.push([stem[5][0]+out*.075,stem[5][1]+.2,0]);
    // Rake the post with the planking. Each section shares the same
    // horizontal end cut as its neighbour at the next strake.
    for(let j=1;j<stem.length;j++)
      block(lerp(stem[j-1],stem[j],.5),sub(stem[j],stem[j-1]),[.18,0,0],[0,0,.189],tar);
    const cap=stem[6];
    box(cap[0]-out*.011,cap[1]+.012,0,.225,.05,.235,bone);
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
  // Snow along both rails and drifted under the lee side.
  for(const d of [-1,1]){
    const P=[],D=[];
    for(let i=0;i<=12;i++){
      const p=hull(i,5,d),h=.05*min(1,i*.8,(12-i)*.8)*(.35+1.1*farNoise(i*.7,d*5));
      P.push([-1,-.4,.3,1].map((k,j)=>[p[0],p[1]+.05+[-.012,h,h*.9,-.012][j],p[2]+k*.064]));D.push([-.012,h,h,-.012]);
    }
    villageSheet(P,D);
  }
  groundDrift(.3,-.62,2.1,.7,.2,.05,ground,15);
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
    for(const [s,h] of [[.37,.03],[.424,.031],[1.571,.04]]){
      const a=at(o,axis,s);
      tube(a,at(a,axis,.032),h+.003,h+.004,blue,WOOD,8,true);
    }
    tube(at(o,axis,-.294),at(o,axis,-.183),.031,.031,mul(oak,1.19),WOOD,7,true);
    for(const i of [0,12]){
      const s=i===0?-1:1,t=hull(i,5,1),base=[t[0]+s*.067,t[1]+.117,0];
      tube(at(base,X,s*.051),at(base,X,s*.103),.047,.029,iron,IRON,7,true);
      farMereHoop(at(base,X,s*.144),X,Y,.057,.012,12,5,IRON,()=>iron);
    }
    tube(at(end,axis,-.049),end,.046,.046,iron,IRON,7);
    for(const pt of [o,p]){
      const eye=(s,h)=>at(at(pt,side,s),Y,h);
      farMoulding([eye(-.064,-.044),eye(-.057,.038),eye(0,.065),eye(.057,.038),eye(.064,-.044)],.007,iron,IRON,5);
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
  villageSnowOn([-1.48,2.857,.134],[1.48,2.857,.134],[1.48,2.857,-.134],[-1.48,2.857,-.134],.055,{lip:.02,step:.22});
  villageSnowOn([-1.4,.319,.66],[1.4,.319,.66],[1.4,.319,-.66],[-1.4,.319,-.66],.06,{lip:.025,bare:.42});
  const eye=[0,2.332,0];
  tube([0,2.73,0],at(eye,Y,.146),.022,.022,iron,IRON,6);
  // Forged eye and shoulders. The stock is wedged against a broad
  // collar, with old green copper between the rings on the shank.
  farMereHoop(eye,X,Y,.151,.042,22,7,BRASS,()=>bronze);
  skip(24);
  tube([0,2.227,0],[0,.618,0],.069,.091,iron,IRON,10,true);
  box(0,2.018,0,1.369,.126,.119,copper,BRASS);
  aside(seed,()=>{
    lathe([0,0,0],[[.067,.536],[.099,.572],[.106,.682],[.095,.711],[.095,.798],[.082,.819]],10,iron);
    for(const y of [.804,1.848,2.142]){
      const r=y<1?.089:.073;
      lathe([0,y,0],[[r-.007,-.03],[r+.012,-.019],[r+.014,.011],[r+.003,.02],[r-.006,.019]],10,bronze,BRASS);
    }
    box(0,2.017,0,.209,.178,.161,iron,IRON);
    tube([0,2.017,-.103],[0,2.017,.103],.049,.049,bronze,BRASS,8,true);
    tube([0,2.017,-.116],[0,2.017,.116],.028,.028,iron,IRON,6,true);
    tube([0,2.548,0],[0,2.597,0],.081,.11,iron,IRON,8,true);
  });
  for(const s of [-1,1]){
    const arm=[[0,.58],[.168,.604],[.345,.675],[.493,.775],[.611,.904],[.742,1.113]];
    const top=(v,dy=0)=>[v[0]*s,v[1]+dy];
    for(let i=1;i<arm.length;i++){
      const a=arm[i-1],b=arm[i];
      villagePlate(wall,[top(a),top(b),top(b,.127),top(a,.127)],.082,-.082,iron,IRON);
    }
    villagePlate(wall,[[s*.478,1.157],[s*.793,1.431],[s*.862,1.001]],.094,-.094,copper,BRASS);
    // A spine on each palm and the hammered edges run right
    // up to its bill. The two lower rivets trap the curved arm.
    aside(seed,()=>{
      const ends=[[.478,1.157],[.793,1.431],[.862,1.001]],mid=[.702,1.195];
      for(const d of [-1,1]){
        const atR=([x,y],z)=>[s*x,y,d*z],c=atR(mid,.127);
        const edges=ends.map(([x,y])=>[mix(x,mid[0],.124),mix(y,mid[1],.124)]);
        for(let j=0;j<3;j++){
          const k=(j+1)%3,a=atR(edges[j],.112),b=atR(edges[k],.112);
          const A=atR(ends[j],.092),B=atR(ends[k],.092);
          const nn=norm(cross(sub(A,B),sub(A,a)));
          face(A,B,b,a,nn[2]*d>0?nn:mul(nn,-1),mul(bronze,.69),BRASS,.42,.022);
          const n=norm(cross(sub(a,c),sub(b,c))),color=mul(copper,1.11-.13*j);
          for(const p of n[2]*d>0?[c,a,b]:[c,b,a])V(p,mul(n,n[2]*d>0?1:-1),p[0],p[1],color,BRASS);
        }
      }
      for(const x of [.657,.751]){
        const y=x>.71?1.128:1.171;
        tube([x*s,y,-.132],[x*s,y,.132],.021,.021,mul(bronze,.72),BRASS,7,true);
      }
      for(const d of [-1,1]){
        const pin=(x,y,z,r)=>tube([x*s,y,d*(z-.017)],[x*s,y,d*(z+.021)],r,r*.76,bronze,BRASS,7,true);
        for(const y of [.554,2.436,2.919])pin(1.132,y,.145,.027);
        pin(.638,2.019,.071,.031);
        pin(1.129,2.094,.13,.04);
        pin(.551,2.016,.062,.034);
        pin(.346,.744,.082,.021);
      }
    });
    box(.643*s,2.019,0,.053,.14,.142,bronze,BRASS);
    const a=[s*1.129,2.094,.13],b=[s*.551,2.016,.062];
    // Alternate the planes of the hanging links. Set them out
    // by length so they interlock at the bottom of the loop as well.
    const curve=t=>at(lerp(a,b,t),Y,-.376*4*t*(1-t));
    const arc=[0];
    for(let j=1;j<=32;j++)arc[j]=arc[j-1]+hypot(...sub(curve(j/32),curve((j-1)/32)));
    const count=15,piece=arc[32]/count;
    const link=j=>{
      const h=piece*j,k=arc.findIndex(x=>x>=h-1e-8);
      return k?curve((k-1+(h-arc[k-1])/(arc[k]-arc[k-1]))/32):a;
    };
    for(let j=0;j<count;j++){
      const p=link(j),q=link(j+1),along=norm(sub(q,p)),side=norm(cross(Z,along));
      farMereHoop(lerp(p,q,.5),along,j%2?side:cross(side,along),
        piece*.63,.009,10,4,BRASS,()=>j%2?mul(bronze,.71):bronze,.025);
    }
    skip(14);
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
      plumbBeam([0,3.306,z],[2.128*d,2.293,z],.151,.12,wood);
    }
    const l=1.234*d;
    villageSlab([0,3.377,-l],[0,3.377,l],[2.183*d,2.341,l],[2.183*d,2.341,-l],.071,slate,SLATE,2.47,2.417);
    aside(seed,()=>{
      box(2.156*d,2.297,0,.058,.128,2.514,wood);
      for(const z of [-.561,0,.561])plumbBeam([0,3.233,z],[2.105*d,2.233,z],.129,.083,oak);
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
  for(const d of [-1,1]){
    villageSnowOn([2.183*d,2.339,1.234],[2.183*d,2.339,-1.234],[.05*d,3.352,-1.234],[.05*d,3.352,1.234],.1,{lip:.05,step:.42});
    groundDrift(2.02*d,-.35,.5,1.25,.15,0,ground);
  }
  villageHangingLantern([0,2.334,1.105],.311);
  light(0,1.984,.942,[1.039,.594,.276],3.8);
  // An old timetable with an engraved line diagram on its other half.
  villageBlock(W,0,1.629,-.791,1.277,1.198,.138,wood);
  villageBlock(W,0,1.629,-.708,1.152,1.073,.041,paper,CLOTH);
  aside(seed,()=>porterBoard(iron,brass,paper));
  skip(58); // twelve lines, four crossbars, a wire and four studs
  // Luggage with corner guards and a bent leather handle.
  const leather=tint(0x71392c);
  box(-.65,.841,-.456,.896,.53,.408,leather,CLOTH);
  for(const s of [-1,1]){
    box(-.65+s*.292,.84,-.456,.052,.542,.426,wood);
    box(-.65+s*.292,.844,-.231,.079,.097,.031,brass,BRASS);
    for(const y of [.611,1.073])box(-.65+s*.419,y,-.265,.079,.084,.077,brass,BRASS);
  }
  aside(seed,()=>farSweep([[-.815,1.099,-.467],[-.771,1.176,-.467],[-.737,1.196,-.467],
    [-.555,1.196,-.467],[-.525,1.177,-.467],[-.486,1.099,-.467]],
    [.021,.023,.026,.026,.023,.021],6,wood,CLOTH));
  skip(6);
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
    // The lid seam passes behind a pair of hinged clasps.
    for(const s of [-1,1]){
      for(const y of [.613,1.07])for(const t of [-1,1]){
        const x=-.65+s*.419+t*.019;
        tube([x,y,-.232],[x,y,-.219],.008,.006,iron,IRON,5,true);
      }
      const u=-.65+s*.292;
      box(u,.904,-.23,.042,.116,.018,mul(brass,.85),BRASS);
      tube([u-.032,.887,-.218],[u+.032,.887,-.218],.012,.012,brass,BRASS,6,true);
      for(const y of [.833,.852])
        tube([u,y,-.219],[u,y,-.212],.007,.007,iron,IRON,6,true);
      for(let i=0;i<7;i++){
        const x=u+s*.015,y=.626+i*.021;
        box(x,y,-.243,.004,.011,.004,mul(paper,.52),CLOTH);
      }
      tube([-.65+s*.158,1.114,-.48],[-.65+s*.158,1.114,-.429],.017,.013,brass,BRASS,6,true);
    }
    // A blank, clipped label tucked under one of the straps.
    const tag={o:[-.803,.761,-.248],u:X,n:Z};
    villagePlate(tag,[[-.143,.029],[-.11,.061],[.058,.04],[.044,-.053],[-.125,-.029]],
      .006,-.007,mul(paper,.84),CLOTH);
    const pin=[-.912,.774,-.249];
    tube(pin,at(pin,Z,.011),.013,.011,brass,BRASS,8,true);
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
    farTreeKit('spar',bark),farTreeKit('spar',ash),farTreeKit('spar',bark,true),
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
    // On the hills the wood keeps to stands: it fills the gullies, climbs the sheltered
    // flanks and thins to a few stunted trees along the crests, where the wind has it.
    const hill=smooth(.08,.42,rim);
    let stand=0;
    if(hill){
      const g=farGround(px,pz),dip=(farGround(px-9,pz)+farGround(px+9,pz)+farGround(px,pz-9)+farGround(px,pz+9))*.25-g;
      stand=smooth(.44,.56,farFbm(px*.031+19,pz*.031-4,3)+.055*clamp(dip,-2,2));
      density=mix(density,.07+1.55*stand,hill);
    }
    if(grow>density*.62)continue;
    // Conifers gather in groves of their own, and make up most of a hillside stand.
    let kind=floor(choice*997)%trees.length;
    if(kind<3||kind===6||kind===7)if(farNoise(px*.045+3,pz*.045-9)+.45*hill*stand>.66)kind=choice*31%1<.3+.5*hill?5:3+kind%2;
    const whip=choice<(hill?.05:.12),kit=whip?whips[floor(choice*16)%2]:trees[kind];
    // Sink the uphill roots of a tree on a slope into the bank.
    const up=rim>.05?farNormal(px,pz)[1]:1;
    if(up<.5||grow>density*.62*mix(1,up,.6))continue;
    const scale=whip?size:size*mix(.85,1.15,thick)*mix(1,.62+.55*stand,hill);
    const radius=(whip?.11:.37)*scale;
    if(!clear(px,pz,radius+.16))continue;
    reserve(px,pz,radius);
    farPlace(kit,px,pz,{turn,scale,lean,y:farGround(px,pz)-(1-up)*scale});
    if(farWalkable(px,pz))farPillar(px,pz,radius);
  }
  // Stones: boulders on the hills and in the woods, smaller ones everywhere.
  // The largest are outcrops: blocks of one bed, stepping down along the hill.
  const outcrop=[[[-2.05,-.42,.55],[1.35,1,1.2]],[[1.85,-.6,-.35],[1.25,.95,1.15]],[[.35,-.72,1.55],[1.05,.8,.85]]];
  const rocks=[
    farRockKit([1.3,.9,1.1],tint(0x5a5752)),farRockKit([.7,.5,.9],tint(0x625e57)),
    farRockKit([.35,.25,.4],tint(0x5d5953),70),farRockKit([2.2,1.5,1.7],tint(0x55524d),Infinity,outcrop),
    farRockKit([.9,.35,1.4],tint(0x4f4c48))
  ];
  for(let i=0;i<2600;i++){
    const x=rnd(-245,245),z=rnd(-390,105),k=floor(rnd(0,rocks.length)),turn=rnd(0,TAU),size=rnd(.6,1.5),keep=rnd();
    if(farOpen(x,z)>.3)continue;
    const rim=max(smooth(110,190,abs(x)),smooth(-270,-350,z),smooth(15,70,z));
    if(k===3&&rim<.3&&keep<.85)continue;
    const s=size*(k===2?1:mix(.8,1.3,rim));
    const radius=[1.3,.9,.4,3.1,1.4][k]*s,down=farNormal(x,z),slope=down[1];
    if(slope<.67||farTrackDistance(x,z)<max(2.2,radius+1)||!clear(x,z,radius))continue;
    reserve(x,z,radius);
    // On a bank a stone leans with it and is half buried, and an outcrop turns its broken
    // front downhill, with its beds running into the slope behind.
    const face=k===3&&slope<.98?atan2(-down[0],down[2])+(turn/TAU-.5)*.7:turn,follow=k===3?.5:.72;
    farPlace(rocks[k],x,z,{y:farGround(x,z)-.12*s-radius*(1-slope)*[.55,.55,.55,.9,.55][k],turn:face,scale:s,lean:farLie(x,z,face,down).map(v=>v*follow)});
    if(k!==2&&farWalkable(x,z)){
      farPillar(x,z,[1.2,.75,0,2,1][k]*s);
      if(k===3)for(const [[a,,b],[r]] of outcrop)farPillar(x+(a*cos(face)-b*sin(face))*s,z+(a*sin(face)+b*cos(face))*s,r*.9*s);
    }
  }
  // Fallen trees and stumps.
  const logs=[farLogKit(bark,5),farLogKit(ash,7),farLogKit(bark,4)],stumps=[farStumpKit(bark,true),farStumpKit(ash,false)];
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
  const tufts=[farTuftKit('tussock',tint(0xa0967e)),farTuftKit('mat',tint(0x8e846c)),farTuftKit('seed',tint(0xa69c86))];
  aside(43423,()=>roadsideDrifts(clear,reserve));
  aside(farSeed('country/wear'),trackWear);
  // Cobbles heaved up along the verges in broken runs, and turf creeping in over the edge.
  aside(farSeed('country/verge'),()=>{
    for(const path of Object.values(farTracks))for(let j=1;j<path.length;j++){
      const [a,b]=path[j-1],[c,d]=path[j],L=hypot(c-a,d-b);
      for(const side of [-1,1])for(let k=0;k<6;k++){
        const t=(k+rnd(0,1))/6,w=side*(1+.85*rnd()**2)/L,x=mix(a,c,t)-(d-b)*w,z=mix(b,d,t)+(c-a)*w,turn=rnd(0,TAU),size=.11+.5*rnd()**2.2,turf=rnd();
        if(k%3===0&&turf<.8&&farOpen(x,z)<.75)farPlace(tufts[1],x+side*rnd(-.1,.2),z,{turn,scale:rnd(.7,1.1),lean:farLie(x,z,turn)});
        if(farNoise(x*.37+side*9,z*.37)<.56||farOpen(x,z)>.6||!clear(x,z,.1)||farTrackDistance(x,z)<.95)continue;
        reserve(x,z,.12);
        farPlace(rocks[2],x,z,{y:farGround(x,z)-.07*size,turn,scale:k%2?size:[size*1.3,size*.8,size]});
      }
    }
  });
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
        // The heel lies in the dirt. Both edges curl up
        // independently, leaving a worn vein along the fold.
        const col=mul(leaf,rnd(.38,1.05)),dry=lerp(col,shale,.28);
        const left=r*rnd(.13,.35),right=r*rnd(.13,.35),lean=.153*sin(angle*4.1);
        const leafRow=(a,w,bend,h,curl)=>[1,.037,-.037,-1].map(side=>{
          const rim=abs(side)===1;
          const j=rim?lean*w*side:0;
          return point(a+j,bend+side*w*(1+2*j),h+curl*(rim?side<0?left:right:r*.047));
        });
        weatheredSkin([
          leafRow(-.827,.046,0,.001,0),leafRow(-.58,.338,0,.003,.63),
          leafRow(-.155,.45,lean*.28,.002,1),leafRow(.371,.319,lean*.52,.047*r,.66),
          leafRow(1,0,lean,r*(.31+.116*sin(angle)),0)
        ],(j,i)=>i===1||i===2?dry:mul(col,i?.65:1),CLOTH,{facet:.16});
        const stem=point(-1,-lean*.47,-.002);
        for(const p of [stem,point(-.827,.046,.001),point(-.827,-.046,.001)])
          V(p,Y,p[0],p[2],dry,CLOTH);
      }
    }
  });
  const portals=spireStones.slice(0,2).map(([deg])=>spirePolar(13.5,deg,0));
  for(let i=0;i<160000;i++){
    const x=rnd(-185,185),z=rnd(-345,58),k=floor(rnd(0,3)),turn=rnd(0,TAU),size=rnd(.6,1.3),keep=rnd();
    const track=farTrackDistance(x,z),meadow=1-smooth(25,70,hypot(x-1,(z+34)*.8));
    const ash=1-smooth(9,18,hypot(x,(z+5)*.9));
    // Clearing a site only reduces the chance of grass. Skip the clearing
    // tests for tufts that already miss their upper bound.
    const want=.44+.5*meadow+.4*(1-smooth(1.2,4,track))*smooth(.8,1.2,track)-.85*ash;
    if(keep>want||track<.8||keep>want-.5*farOpen(x,z)*(1-meadow)||!clear(x,z,.06))continue;
    // Leave the ruin's steps and fire debris clear of meadow grass.
    if(z>-9.1&&z<2.5&&x>-6.55&&x<5.55)continue;
    // Tall growth stands in drifts and the bare places between hold only the short stuff.
    // Either lies on the slope it grows from.
    const lush=farNoise(x*.13+40,z*.13-7)*.65+farNoise(x*.4,z*.4+11)*.35;
    const form=track<1.15||lush<.4?k?1:0:lush>.58&&k===1?0:k;
    let scale=size*(form===1?1.05:.62+.75*lush);
    // Trampled grass at the foot of the two votive steps. Keep
    // each tuft where it grew, but below the brass candle cups.
    if(z>-24&&z<-20&&abs(x)<5){
      const p=portals[x>0?0:1],r=hypot(x-p[0],z-p[2]-.55);
      scale*=mix(.22,1,smooth(1.08,1.43,r));
    }
    farPlace(tufts[form],x,z,{turn,scale,lean:farLie(x,z,turn)});
  }
}
