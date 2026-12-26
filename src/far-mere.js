'use strict';
// Phase 3 of PLAN-FAR-SIDE.md: the Black Mere, west of the meadow at farSites.mere. A still
// black lake that mirrors the moon and the lamps, with ice along its edges, reeds and frozen
// sedge in the shallows, a boardwalk on piles from the meadow path to a boathouse with its
// lamp lit and a rowboat tied up at its jetty, and a small island with a dead tree, reached
// by stepping stones from the south shore. Everything here registers through far.js and
// draws its random numbers inside its own callbacks, never at load.

// ---- The lake's plan, in metres. North is +z, the meadow and the ruin lie to the east.
const farMere={
  // The water's surface. far.waterLevel takes it while the viewer is near.
  level:-2.8,
  // The low flat shore the lake lies in, a little above the water.
  shore:-2.45,
  // The shoreline, a closed loop drawn round clockwise from the reed marsh in the north-east
  // corner, where the meadow path comes down; smoothed and given a wander when first used.
  outline:[
    [-63,-74],[-64.5,-82],[-66.5,-90],[-66.5,-98],[-69.5,-105],[-76,-109.5],[-83.5,-112],
    [-88.8,-113.2],[-91.5,-113.6],[-95,-112.5],[-102,-116.5],[-111,-116],[-119.5,-111],[-125,-102],
    [-126,-91],[-122,-81],[-115,-73.5],[-110.2,-66],[-106.8,-61.4],[-101.6,-61],[-98.6,-64.2],
    [-92,-66],[-83,-66.2],[-75,-68],[-68.5,-70.5]
  ],
  // The island: its middle and the radius of its dry ground.
  island:[-93.2,-100.6],islandRadius:5.4,
  // The stepping stones run from the promontory on the south shore to the island's foot.
  stones:[[-91.2,-113.4],[-91.5,-107.2]],
  // The reed marsh the boardwalk crosses, and the shallow west bay: [x, z, radius, depth].
  shallows:[[-69.5,-77,11,.42],[-121,-96,10,.75],[-118,-110,7,.8]],
  // The boathouse: the middle of its floor, its long axis north-south with the water door
  // at the south gable.
  boathouse:[-104.2,-62.6],
  // The jetty along the boathouse's east wall, out to the deep water: x0, x1, z0 (north),
  // z1 (south), and its deck.
  jetty:[-101.55,-99.05,-58.8,-78.2],
  deck:-2.3,
  // The unloaded boat floats alongside the cleats, bow south. The
  // raised sole in the cockpit must clear both the lake and the heel.
  mooring:{x:-98.25,z:-72.55,draft:.104},
  // The boardwalk from the end of the meadow path to the jetty.
  boardwalk:[[-57.6,-78.6],[-61.5,-76.6],[-66,-74.4],[-71.5,-72.4],[-77.5,-70.7],[-84,-69.4],
    [-90.5,-68.6],[-95.6,-67.6],[-99.1,-66.9]],
  // A dry towpath links the boardwalk to the shore road into the birches.
  towpath:[[-57,-79],[-58.3,-82],[-58.9,-85.6],[-60.7,-90.2],[-60.9,-95.1],
    [-61.8,-99],[-62,-102.8],[-63.7,-107.1],[-63,-112]],
  // The open water's middle [x, z] and half-widths [x, z], for anything that needs to know
  // roughly where the lake lies (its sound, the water level's reach). farSites.mere stands on
  // its east shore, in the reed marsh where the meadow path comes down.
  middle:[-94,-90],half:[31,27],
  // The rectangle the water and its ice are built over, [x0, x1, z0, z1]: the mirror shows
  // only what can be seen in it.
  box:[-129,-59,-121,-56],
  lights:[]
};

// The shoreline as a dense closed loop, worked out once.
let farMereLoop=null;
function farMereLine(){
  if(farMereLoop)return farMereLoop;
  const P=farMere.outline,n=P.length,out=[];
  for(let i=0;i<n;i++){
    const p0=P[(i+n-1)%n],p1=P[i],p2=P[(i+1)%n],p3=P[(i+2)%n];
    const steps=max(2,Math.ceil(hypot(p2[0]-p1[0],p2[1]-p1[1])/1.2));
    for(let s=0;s<steps;s++){
      const t=s/steps,t2=t*t,t3=t2*t;
      const c=k=>.5*(2*p1[k]+(p2[k]-p0[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(3*p1[k]-p0[k]-3*p2[k]+p3[k])*t3);
      out.push([c(0),c(1)]);
    }
  }
  // A wander along the shore, a metre or so either way, stilled where the plan is exact.
  const m=out.length;
  farMereLoop=out.map(([x,z],i)=>{
    const [ax,az]=out[(i+m-1)%m],[bx,bz]=out[(i+1)%m],l=hypot(bx-ax,bz-az)||1;
    const keep=min(1,hypot(x+102,(z+63)*1.3)/9,hypot(x+91.3,z+113.4)/4);
    const w=(farFbm(x*.11+3.1,z*.11-1.7,3)-.5)*2.6*keep;
    return [x+(bz-az)/l*w,z-(bx-ax)/l*w];
  });
  return farMereLoop;
}
// The same line as plain numbers [x, z], closed on itself, and round each run of eight of its
// pieces a box [x0, x1, z0, z1].
let farMereRuns=null;
function farMereCutLine(){
  const L=farMereLine(),n=L.length,P=new Float64Array([L[n-1],...L].flat()),B=new Float64Array(Math.ceil(n/8)*4);
  for(let o=0;o<B.length;o+=4){
    const run=[L[(o*2+n-1)%n],...L.slice(o*2,o*2+8)],xs=run.map(p=>p[0]),zs=run.map(p=>p[1]);
    B.set([min(...xs),max(...xs),min(...zs),max(...zs)],o);
  }
  return farMereRuns={P,B,near:0};
}
// Signed distance to the shoreline in metres: positive over the water, negative ashore.
// The ground, the snow and the plants ask for it many thousand times each, mostly close to
// where they asked last. So it starts at the run that was nearest then, and passes over
// every other whose box is farther off than the best so far, unless that run lies level with
// the point and may count toward which side of the line it is on.
function farMereEdge(x,z){
  const R=farMereRuns||farMereCutLine(),{P,B}=R,first=R.near,all=B.length;
  let best=Infinity,inside=false;
  for(let i=0;i<all;i+=4){
    const o=(first+i)%all;
    if(z<B[o+2]||z>=B[o+3]){
      const p=max(B[o]-x,0,x-B[o+1]),q=max(B[o+2]-z,z-B[o+3]);
      if(p*p+q*q>=best)continue;
    }
    for(let k=o*4,end=min(k+16,P.length-2);k<end;k+=2){
      const ax=P[k],az=P[k+1],bx=P[k+2],bz=P[k+3],dx=bx-ax,dz=bz-az;
      if((az>z)!==(bz>z)&&x<dx*(z-az)/dz+ax)inside=!inside;
      const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)),p=x-ax-dx*t,q=z-az-dz*t,d=p*p+q*q;
      if(d<best){best=d;R.near=o}
    }
  }
  return inside?sqrt(best):-sqrt(best);
}
// How far out from the island's dry ground (0 at its edge, below 0 on it), in metres.
function farMereIsland(x,z){
  const [cx,cz]=farMere.island,a=atan2(z-cz,x-cx);
  const r=farMere.islandRadius*(1+.16*(farNoise(cos(a)*1.6+7,sin(a)*1.6-3)-.5)*2);
  return hypot(x-cx,z-cz)-r;
}
// How deep the snow lies at (x, z), s metres out from the shoreline, where the ground stands
// rise metres above the ice: a bank of it along the line where the ice meets the mud, low in
// one place and high in the next, and long tongues out over the ice, streaming down the
// wind. Below zero is bare.
function farMereDrift(x,z,s,rise){
  const reach=.85+1.05*farNoise(x*.27+4,z*.27-8);
  const line=max(exp(-(((s-.1)/reach)**2)),s<0?exp(-((rise/.1)**2))*smooth(-7,-4,s):0);
  const bank=line*(.4+.6*smooth(.29,.47,farFbm(x*.17-7,z*.17+13,3)))*(.6+.4*farNoise(x*.8,z*.8+5));
  const tongue=s>.2?smooth(.45,.66,farFbm((x*.86+z*.51)*.17+3,(z*.86-x*.51)*.62-5,3))*smooth(.2,1.2,s):0;
  return max(bank*.19,tongue*.1)-.03;
}
// Whether (x, z) lies under the boathouse, the jetty or the boardwalk, within reach metres.
function farMereUnder(x,z,reach=0){
  const [cx,cz]=farMere.boathouse,[x0,x1,z0,z1]=farMere.jetty,B=farMere.boardwalk;
  if(abs(x-cx)<2.6+reach&&abs(z-cz)<4.2+reach)return true;
  if(x>x0-reach&&x<x1+reach&&z<z0+reach&&z>z1-reach)return true;
  for(let k=1;k<B.length;k++)if(segmentDistance(x,z,B[k-1][0],B[k-1][1],B[k][0],B[k][1])<.65+reach)return true;
  return false;
}
// The depth of the water over the bed, from the heightfield (negative ashore).
const farMereDepth=(x,z)=>farMere.level-farGround(x,z);

farArea('mere',{
  shape(field){
    const L=farMere.level,H=far.height,C=far.cover;
    // Keep the woods back from the water and the shore round it.
    farClearings.push([-96,-90,36,33],[-103,-60,14,9]);
    // The low ground the lake lies in, level with the shore.
    field.flatten(-95,-90,38,farMere.shore,16);
    // The bed: a shelf a few metres wide under the edge, then the black deep, with the
    // shallows held up, the island rising from it and a deep cut under the stepping stones.
    const [sa,sb]=farMere.stones;
    farAround(-95,-90,44,(k,x,z)=>{
      const s=farMereEdge(x,z);
      let y;
      if(s>0){
        let depth=.62*smooth(0,3.6,s)+2.7*smooth(2.6,16,s)+(farFbm(x*.09+4,z*.09-7,3)-.5)*.9*smooth(3,10,s);
        for(const [bx,bz,r,d] of farMere.shallows){
          const w=1-smooth(r*.55,r,hypot(x-bx,z-bz));
          depth=mix(depth,min(depth,d*(.75+.5*farNoise(x*.4,z*.4))),w);
        }
        // The channel the stepping stones cross: open water, too deep to wade.
        const t=clamp(((x-sa[0])*(sb[0]-sa[0])+(z-sa[1])*(sb[1]-sa[1]))/((sb[0]-sa[0])**2+(sb[1]-sa[1])**2));
        const across=hypot(x-mix(sa[0],sb[0],t),z-mix(sa[1],sb[1],t));
        depth=max(depth,1.15*smooth(.4,1.6,s)*(1-smooth(2.5,5,across)));
        // The slip dredged under the boathouse and out through its water door.
        const slip=(1-smooth(1.5,2.7,abs(x-farMere.boathouse[0])))*(1-smooth(-61.6,-60.6,z))*(1-smooth(-71,-76,z));
        depth=max(depth,1.35*slip*smooth(.2,1.4,s));
        y=L-depth;
      } else {
        // The bank: a lip just above the water, blending back into the shore's own ground
        // with hummocks of frozen turf.
        const hum=(farFbm(x*.21+2,z*.21+5,3)-.5)*.34*smooth(.8,3,-s);
        y=mix(L+.3*smooth(0,2.4,-s)+.06+hum,H[k],smooth(2.4,9,-s));
      }
      // The island's dry ground, and its steep foot under the water.
      const e=farMereIsland(x,z);
      const isle=e<0?L+.32+.95*smooth(0,4.6,-e)+(farFbm(x*.5,z*.5,2)-.5)*.3:L+.32-2.1*min(e,1.6)-.6*max(0,e-1.6);
      y=max(y,isle);
      // Under the boathouse, the jetty and the boardwalk the ground keeps below the boards.
      if(farMereUnder(x,z,1.1))y=min(y,farMere.deck-.16);
      H[k]=y;
      // Mud at the water's edge, rime on the turf, stone on the island and the promontory.
      if(s>-3&&s<1.5)C[k*4+3]=max(C[k*4+3],floor(255*(1-smooth(.3,1.5+1.7*farNoise(x*.31+4,z*.31),abs(s+.5)))*.85));
      if(s<-1.2)C[k*4]=max(C[k*4],floor(255*clamp(.4+.5*smooth(.45,.7,farFbm(x*.13,z*.13,3)))));
      // Snow has blown in along the edge and over the ice, and lies on the mud. On
      // the bank it thins to the ground's own colour where a drift runs out; on the ice it is
      // white to its edge.
      const blown=s>-7?farMereDrift(x,z,s,y-L-.04):-1,bank=.42*smooth(-.0299,-.012,blown)+.58*smooth(-.006,.045,blown);
      const lying=mix(bank,smooth(-.029,-.009,blown),smooth(-.6,.1,s));
      if(lying>0){C[k*4]=max(C[k*4],floor(255*lying));C[k*4+3]=floor(C[k*4+3]*max(0,1-1.5*lying))}
      // Over the lip of the bank the drift breaks up into tails and patches, fewer the farther
      // inland, so that no line of white stops along the crest.
      if(s<-.8&&s>-9){
        const gap=.3+.34*(1-smooth(-7.5,-1.2,s)),tail=.8*smooth(0,.13,farFbm((x*.86+z*.51)*.3+21,(z*.86-x*.51)*.62-9,4)-gap)*smooth(-9,-7,s);
        if(tail>0){C[k*4]=max(C[k*4],floor(255*tail));C[k*4+3]=floor(C[k*4+3]*(1-tail))}
      }
      // It lies on the boathouse roof too, and in a drift round the walls below.
      const [bx,bz]=farMere.boathouse,wall=1-smooth(.1,1.5,max(abs(x-bx)-2.9,abs(z-bz)-4.4)+.9*(farNoise(x*.9,z*.9)-.5));
      if(wall>0){C[k*4]=max(C[k*4],floor(255*wall));C[k*4+3]=floor(C[k*4+3]*(1-wall))}
      const rocky=max(1-smooth(-1,1.5,e),1-smooth(1.5,4,hypot(x-sa[0],z-sa[1])));
      if(rocky>0)C[k*4+2]=max(C[k*4+2],floor(255*rocky*(.35+.5*farNoise(x*1.3,z*1.3))));
    });
    field.path(farMere.towpath,1.51);
    field.paint(-63.42,-95.73,2.1,'stone',.61);
    field.paint(-64.59,-101.98,2.22,'mud',.64);
  },
  build(){farMereBuild()}
});

// ---- Pieces the builders share.
const farMereTone={
  wood:tint(0x564b41),grey:tint(0x6a6157),dark:tint(0x2e2823),pile:tint(0x322b25),
  slate:tint(0x3b3e44),iron:tint(0x24221f),rope:tint(0x5d5040),straw:tint(0x8d8570),plume:tint(0x8f8279),
  sedge:tint(0x7a735f),head:tint(0x3b2c21),ice:tint(0x35414d),water:tint(0x090b0e),
  stone:tint(0x55524e),bark:tint(0x3b3631),cloth:tint(0x2c2822)
};
// A kit whose levels draw from a seed of its own name, so its look does not depend on how
// many kits other areas made before it.
function farMereKit(name,lods,options){
  return farKit(lods.map(([build,until])=>[lod=>aside(farSeed('mere/'+name),()=>build(lod)),until]),options);
}
// Calls poly(points) for each piece of the region where f > 0 on a grid: runs of cells inside
// as one quad each, up to longest cells in a run (1 where heights or colours differ between
// them), the cells the edge crosses cut along it. show can omit whole cells inside
// the region. For a merged run poly also receives [start,end,row]. join adds
// the midpoint of each east edge where it meets the finer grid.
function farMereRegion(x0,x1,z0,z1,step,f,poly,{longest=Infinity,show,join}={}){
  const nx=Math.ceil((x1-x0)/step),nz=Math.ceil((z1-z0)/step),w=nx+1,v=new Float32Array(w*(nz+1));
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++)v[j*w+i]=f(x0+i*step,z0+j*step);
  for(let j=0;j<nz;j++){
    let run=-1;
    const z=z0+j*step,flush=i=>{
      if(run<0)return;
      const a=x0+run*step,b=x0+i*step;
      poly([[a,z],[b,z],[b,z+step],[a,z+step]],i>run+1?[run,i,j]:null);run=-1;
    };
    for(let i=0;i<nx;i++){
      const c=[v[j*w+i],v[j*w+i+1],v[(j+1)*w+i+1],v[(j+1)*w+i]];
      const x=x0+i*step,split=join&&i+1===nx;
      if(c[0]>0&&c[1]>0&&c[2]>0&&c[3]>0){
        if(show&&!show(x,z,step)){flush(i);continue}
        if(!split){
          if(run<0)run=i;
          if((i+1)%longest===0)flush(i+1);
          continue;
        }
      }
      flush(i);
      if(!split&&c[0]<=0&&c[1]<=0&&c[2]<=0&&c[3]<=0)continue;
      const P=[[x,z],[x+step,z],[x+step,z+step],[x,z+step]],out=[];
      if(split){
        const mid=[x+step,z+step*.5];
        c.splice(2,0,Math.fround(f(...mid)));
        P.splice(2,0,mid);
      }
      for(let k=0;k<c.length;k++){
        const a=c[k],b=c[(k+1)%c.length],q=P[(k+1)%c.length];
        if(a>0)out.push(P[k]);
        if((a>0)!==(b>0)){const t=a/(a-b);out.push([mix(P[k][0],q[0],t),mix(P[k][1],q[1],t)])}
      }
      if(out.length>=3)poly(out);
    }
    flush(nx);
  }
}
// A sheet over the same region with a place, a shading normal and a colour of its own at
// every corner: vert(x, z) gives [point, normal, color], and for SNOW its u and v as well. It
// is asked only at the corners of the grid. Where the edge cuts a cell the corner on the cut
// lies between those two, so a drift runs down to its rim instead of ending in a step.
function farMereSheet(x0,x1,z0,z1,step,f,vert,mat,{longest=1,show,join}={}){
  const nodes=new Map(),wide=Math.ceil((x1-x0)/step)+2,blend=(a,b,t)=>typeof a==='number'?mix(a,b,t):lerp(a,b,t);
  const key=(i,j)=>2*j*wide+i; // Half rows along the finer edge.
  const node=(i,j)=>{
    const k=key(i,j);
    if(!nodes.has(k))nodes.set(k,vert(x0+i*step,z0+j*step));
    return nodes.get(k);
  };
  const corner=([x,z])=>{
    const p=(x-x0)/step,q=(z-z0)/step,r=join&&x===x1?2:1;
    const i=floor(p+1e-6),j=floor(q*r+1e-6)/r,s=p-i,t=(q-j)*r;
    const a=node(i,j);
    if(s<1e-6&&t<1e-6)return a;
    const b=s>t?node(i+1,j):node(i,j+1/r);
    return a.map((v,k)=>blend(v,b[k],max(s,t)));
  };
  const runs=[],triangle=(a,b,c)=>{
    const m=cross(sub(b[0],a[0]),sub(c[0],a[0]));
    if(hypot(...m)<1e-6)return;
    for(const [p,n,col,u=p[0],v=p[2]] of dot(m,a[1])>0?[a,b,c]:[a,c,b])V(p,norm(n),u,v,col,mat);
  };
  farMereRegion(x0,x1,z0,z1,step,f,(points,run)=>{
    const P=points.map(corner);
    if(run)runs.push(run);
    else for(let k=1;k+1<P.length;k++)triangle(P[0],P[k],P[k+1]);
  },{longest,show,join});
  // A row of merged cells may end halfway along the next row. Split
  // that edge at its neighbour's corners so the colours agree.
  for(const [start,end,j] of runs){
    let a=node(start,j),b=node(start,j+1);
    for(let i=start+1;i<=end;i++){
      const lo=nodes.get(key(i,j)),hi=nodes.get(key(i,j+1));
      if(hi){triangle(a,b,hi);b=hi}
      if(lo){triangle(a,b,lo);a=lo}
    }
  }
}
// A sheet through a grid of points P[i][j] with a normal of its own at every corner, turned so
// that most of it faces up. put(i, j, p, n) lays down a corner; cells where show(i, j)
// is false at all four are left out.
function farMereGrid(P,put,show=()=>true){
  const I=P.length,J=P[0].length;
  let up=0;
  const N=P.map((row,i)=>row.map((_,j)=>{
    const m=cross(sub(P[i][min(J-1,j+1)],P[i][max(0,j-1)]),sub(P[min(I-1,i+1)][j],P[max(0,i-1)][j])),n=hypot(...m)>1e-9?norm(m):Y;
    up+=n[1];return n;
  }));
  const s=up<0?-1:1,tri=(...c)=>{
    const [a,b,d]=c.map(([i,j])=>P[i][j]);
    if(hypot(...cross(sub(b,a),sub(d,a)))<1e-7)return;
    for(const [i,j] of s>0?[c[0],c[1],c[2]]:[c[0],c[2],c[1]])put(i,j,P[i][j],mul(N[i][j],s));
  };
  for(let i=0;i+1<I;i++)for(let j=0;j+1<J;j++){
    if(![[i,j],[i+1,j],[i+1,j+1],[i,j+1]].some(c=>show(...c)))continue;
    tri([i,j],[i,j+1],[i+1,j+1]);tri([i,j],[i+1,j+1],[i+1,j]);
  }
}
// Snow lying on something made: P as above, H[i][j] how deep it is there (0 or less at its
// rim), under the colour of the thing below, full the depth that hides it.
function farMereSnowOn(P,H,under,full=.03){
  farMereGrid(P,(i,j,p,n)=>V(p,n,smooth(0,full,H[i][j]),0,under,SNOW),(i,j)=>H[i][j]>0);
}
// A line of snow w metres wide to either side of the top of a rail from a to b, broken where
// the wind has had it off.
function farMereRailSnow(a,b,w,h,under){
  const l=hypot(...sub(b,a)),out=norm(cross(sub(b,a),Y)),n=Math.ceil(l/.3),P=[],H=[];
  for(let i=0;i<=n;i++){
    const c=lerp(a,b,i/n),t=i%n?h*(2.4*farFbm(c[0]*.9+c[1]*3,c[2]*.9,2)-.75):0;
    P.push([-1,-.55,.55,1].map((q,j)=>at(at(c,out,q*w),Y,j%3?max(-.004,t):-.006)));
    H.push([0,t,t,0]);
  }
  farMereSnowOn(P,H,under,h*.5);
}
// A solid skin over rings of points, each ring closed on itself and all wound one way. A
// ring drawn together to a point closes an end. paint(i, j) colours a corner, grain is how
// fine the stuff's own pattern runs. Wrap it over girth metres.
function farMereSkin(rings,paint,m,grain=1,girth=1){
  const n=rings.length-1,K=rings[0].length,mid=rings.map(r=>mul(r.reduce(add),1/K));
  const normal=(i,j)=>{
    const a=max(0,i-1),b=min(n,i+1),axis=norm(sub(mid[b],mid[a])),out=sub(rings[i][j],mid[i]),r=hypot(...out);
    if(r<1e-5)return mul(axis,i?1:-1);
    const m=norm(cross(sub(rings[b][j],rings[a][j]),sub(rings[i][(j+1)%K],rings[i][(j+K-1)%K])));
    return dot(m,out)<0?mul(m,-1):m;
  };
  const N=rings.map((r,i)=>r.map((_,j)=>normal(i,j)));
  let l=0;
  for(let i=1;i<=n;i++){
    const l0=l;l+=grain*hypot(...sub(mid[i],mid[i-1]));
    for(let j=0;j<K;j++){
      const k=(j+1)%K,c=[[i-1,j,l0,j],[i,j,l,j],[i,k,l,j+1],[i-1,k,l0,j+1]];
      for(const q of [[0,1,2],[0,2,3]]){
        const [a,b,d]=q.map(f=>rings[c[f][0]][c[f][1]]),x=cross(sub(b,a),sub(d,a));
        if(hypot(...x)<1e-8)continue;
        // Follow the skin's normals even at a collapsed end, where
        // the radial vector can turn back under a jagged crown.
        const facing=q.reduce((sum,k)=>sum+dot(x,N[c[k][0]][c[k][1]]),0);
        for(const f of facing<0?[q[0],q[2],q[1]]:q){
          const [e,g,s,t]=c[f];
          V(rings[e][g],N[e][g],s,grain*girth*t/K,paint(e,g),m);
        }
      }
    }
  }
}
// A pike. q(u, v, d) gives its place: v runs from the nose at 0 past the root of the tail at
// .9, u from the back to the belly, d to either side, all in lengths of the fish.
function farMerePike(q,{back,flank,belly,fin},m,K=8){
  const S=[[0,.007,.01],[.05,.02,.02],[.12,.036,.031],[.185,.052,.04],[.2,.054,.041],[.212,.06,.046],[.36,.073,.051],
    [.54,.07,.047],[.68,.052,.032],[.79,.031,.017],[.86,.024,.011],[.905,.03,.005],[.919,0,0]];
  const rings=S.map(([v,h,w],i)=>Array.from({length:K},(_,j)=>q(i?h*cos(j*TAU/K):0,v,i?w*sin(j*TAU/K):0)));
  const length=hypot(...sub(q(0,1,0),q(0,0,0)));
  farMereSkin(rings,(i,j)=>{
    const c=cos(j*TAU/K),tone=c<0?lerp(flank,back,smooth(.1,.75,-c)):lerp(flank,belly,smooth(.2,.8,c));
    // Pale blotches along the flank, and the shadow under the edge of the gill cover.
    if(i>4&&abs(c)<.1)return lerp(flank,belly,.48+.23*farHash(i,j));
    return mul(tone,i===4?.3:i<4?.82:abs(c)<.75&&farHash(i*5+j,K*3+i)<.38?1.55:.85);
  },m,1.57,.37*length);
  const ray=(...points)=>{
    const P=points.map(p=>q(...p)),n=norm(cross(sub(P[1],P[0]),sub(P[2],P[0])));
    for(let k=1;k+1<P.length;k++)for(const [e,p] of [P[0],P[k],P[k+1]].entries())V(p,n,e*.2,k*.2,mul(fin,e?1:.45),m===BRASS?BRASS:CLOTH);
  };
  // The one tall fin sits far back over the tail, the vent fin opposite; then the paired fins
  // and the forked tail.
  ray([-.045,.7,0],[-.09,.725,0],[-.104,.775,0],[-.1,.815,0],[-.076,.842,0],[-.026,.815,0]);
  ray([.04,.735,0],[.078,.765,0],[.086,.81,0],[.068,.85,0],[.024,.83,0]);
  ray([0,.88,0],[-.028,.905,0],[-.105,1.03,0],[-.05,1.012,0],[0,.968,0],[.05,1.012,0],[.105,1.03,0],[.028,.905,0]);
  for(const s of [-1,1]){
    ray([.05,.49,.024*s],[.088,.545,.045*s],[.063,.565,.036*s]);
    ray([.03,.225,.03*s],[.052,.3,.068*s],[.016,.327,.061*s],[.018,.235,.035*s]);
    // Amber rim and a dark pupil. Use the same measured length on
    // the roof vane, whose transverse axis is deliberately narrower.
    const eye=d=>q(-.012,.099,d*s);
    tube(eye(.019),eye(.033),.012*length,.01*length,tint(0xb78443),BRASS,7,true);
    roomPipe([eye(.032),eye(.036)],.006*length,farMereTone.iron,IRON,6,true);
  }
}
// A flat polygon at height y, fanned from its first corner.
function farMereFlat(points,y,col,mat){
  const a=points[0];
  for(let k=1;k+1<points.length;k++){
    const b=points[k],c=points[k+1],area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    if(abs(area)<1e-8)continue;
    for(const [x,z] of area<0?[a,b,c]:[a,c,b])V([x,y,z],Y,x,z,col,mat);
  }
}
// A board on the plan from a to b ([x, z]), from ya0 up to ya1 at a and yb0 to yb1 at b
// (so a gable board can slope), its face out along n ([x, z]) and th thick behind it.
// The grain runs up the board. A backed one lies against something and needs no rear face.
function farMereSlab(a,b,ya0,yb0,ya1,yb1,n,th,col,m=WOOD,backed=false){
  const o=[-n[0]*th,0,-n[1]*th],N=[n[0],0,n[1]],M=[-n[0],0,-n[1]];
  const A0=[a[0],ya0,a[1]],B0=[b[0],yb0,b[1]],B1=[b[0],yb1,b[1]],A1=[a[0],ya1,a[1]];
  const C0=add(A0,o),D0=add(B0,o),D1=add(B1,o),C1=add(A1,o);
  const w=hypot(b[0]-a[0],b[1]-a[1]),h=max(ya1-ya0,yb1-yb0),s=rnd(0,8),t=rnd(0,8);
  const side=norm([b[0]-a[0],0,b[1]-a[1]]),top=norm(cross(sub(B1,A1),o));
  face(A0,A1,B1,B0,N,col,m,h,w,s,t);
  if(!backed)face(C0,C1,D1,D0,M,col,m,h,w,s+1,t);
  face(A1,B1,D1,C1,dot(top,Y)<0?mul(top,-1):top,mul(col,.83),m,w,th,s,t+2);
  face(A0,B0,D0,C0,mul(Y,-1),mul(col,.83),m,w,th,s,t+3);
  face(A0,A1,C1,C0,mul(side,-1),mul(col,.83),m,h,th,s,t+.5);
  face(B0,B1,D1,D0,side,mul(col,.83),m,h,th,s,t+.7);
}
// Position on the segments actually emitted for a branch or stem.
// Sampling the analytic curve instead leaves small forks suspended
// beside it when a coarser set of segments is chosen.
function farMereJoint(path,t){
  const f=t*(path.length-1),i=min(floor(f),path.length-2);
  return lerp(path[i],path[i+1],f-i);
}

// A limb of a tree as one unbroken skin: a smooth curve through points, radii[i] thick at
// each, cut into steps between them. lobes flutes a trunk into ribs that wind round it.
// Returns the curve, so that whatever hangs from it can be tied to the wood itself.
// Where the ribs and the bark begin follows from the limb's two ends, so that they stay where
// they are when a kit changes level. The number once drawn for it is skipped.
function farMereLimb(points,radii,col,K,steps=2,lobes=0,root=points[0],snow=false){
  const n=points.length-1,path=[],R=[],a=points[0],b=points[n];
  const turn=TAU*farHash(floor((a[0]+b[1])*1e3),floor((a[2]+b[0])*1e3));
  if(root!==a)points=[root,...points.slice(1)]; // leave the grain in registration
  skip(1);
  for(let i=0;i<n;i++){
    const p0=points[max(0,i-1)],p1=points[i],p2=points[i+1],p3=points[min(n,i+2)];
    for(let s=i?1:0;s<=steps;s++){
      const t=s/steps,t2=t*t,t3=t2*t;
      path.push([0,1,2].map(k=>.5*(2*p1[k]+(p2[k]-p0[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(3*p1[k]-p0[k]-3*p2[k]+p3[k])*t3)));
      R.push(mix(radii[i],radii[i+1],t));
    }
  }
  const girth=TAU*radii[0];
  let u=null,prev=null,l=turn;
  for(let j=0;j<path.length;j++){
    const d=norm(sub(path[min(j+1,path.length-1)],path[max(j-1,0)]));
    u=norm(u?at(u,d,-dot(u,d)):cross(d,abs(d[1])<.9?Y:X));
    const v=cross(d,u),ring=[];
    if(j)l+=hypot(...sub(path[j],path[j-1]));
    for(let i=0;i<=K;i++){
      const a=(i%K)*TAU/K,r=R[j]*(1+(lobes?.13*sin(lobes*a+l*.9+turn)+.07*sin(2*a-l*1.7):.09*sin(3*a+l*5+turn)));
      const n=add(mul(u,cos(a)),mul(v,sin(a)));
      const p=at(path[j],n,r),shade=typeof col==='function'?col(p,n,r):col;
      // Wind scour breaks the narrow ridges of snow on the upper
      // faces. Carry the edge back into the bark on the same rings.
      let h=-min(.006,r*.25);
      if(snow&&j&&j+1<path.length&&r>.04&&n[1]>.46){
        const drift=farNoise(p[0]*1.6+p[1],p[2]*1.9);
        h=max(h,.096*smooth(.04,.12,r)*(drift+smooth(.46,.94,n[1])-1.07));
      }
      ring.push([p,n,l,girth*i/K,shade,h]);
    }
    if(prev)for(let i=0;i<K;i++){
      const A=prev[i],B=prev[i+1],C=ring[i+1],D=ring[i];
      const quad=R[j]>.0005?[A,C,D,A,B,C]:[A,B,D];
      for(const [p,n,s,t,c] of quad)V(p,n,s,t,c,BARK);
      if(snow&&quad.some(q=>q[5]>0))for(const [p,n,s,t,c,h] of quad)V(at(p,n,h),n,smooth(0,.052,h),0,c,SNOW);
    }
    prev=ring;
  }
  return path;
}
// A stone: a block with its corners struck off by cuts flat breaks, half sunk round c. size is
// its half width, half height and half depth; soft (0..1) wears the edges round. The faces
// it lies on are left out unless under asks for them. Returns the corners of each face.
function farMereRock(c,size,turn,col,cuts=11,soft=.28,under=false,snow=false){
  const B=[-1,1],ct=cos(turn),st=sin(turn),rim=lerp(col,tint(0xa7b0b4),.14),shown=[];
  let faces=[];
  for(let a=0;a<3;a++)for(const s of B){
    const e=(p,q)=>{const v=[0,0,0];v[a]=s;v[(a+1)%3]=p*s;v[(a+2)%3]=q;return v};
    faces.push([e(-1,-1),e(1,-1),e(1,1),e(-1,1)]);
  }
  for(let i=0;i<cuts;i++){
    const n=norm(i?[rnd(-1,1),rnd(-.35,.95),rnd(-1,1)]:[rnd(-.35,.35),1,rnd(-.35,.35)]),h=i?rnd(.74,1.04):rnd(.68,.95),cap=[];
    faces=faces.map(f=>{
      const out=[];
      f.forEach((p,k)=>{
        const q=f[(k+1)%f.length],dp=dot(p,n)-h,dq=dot(q,n)-h;
        if(dp<=0)out.push(p);
        if((dp<0)!==(dq<0)&&abs(dp-dq)>1e-9){const m=lerp(p,q,dp/(dp-dq));out.push(m);cap.push(m)}
      });
      return out;
    }).filter(f=>f.length>2);
    if(cap.length<6)continue;
    const mid=mul(cap.reduce(add),1/cap.length),u=norm(cross(n,abs(n[1])<.9?Y:X)),v=cross(n,u);
    faces.push(cap.map(p=>[atan2(dot(sub(p,mid),v),dot(sub(p,mid),u)),p]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]));
  }
  for(const f of faces){
    const P=f.map(([x,y,z])=>[c[0]+x*size[0]*ct-z*size[2]*st,c[1]+y*size[1],c[2]+x*size[0]*st+z*size[2]*ct]).filter((p,k,all)=>hypot(...sub(p,all[(k+1)%all.length]))>.004);
    if(P.length<3)continue;
    const mid=mul(P.reduce(add),1/P.length);
    let n=[0,0,0];
    P.forEach((p,k)=>{n=add(n,cross(sub(p,mid),sub(P[(k+1)%P.length],mid)))});
    n=norm(n);
    if(dot(n,sub(mid,c))<0){n=mul(n,-1);P.reverse()}
    if(!under&&n[1]<-.45)continue;
    shown.push(P);
    const worn=p=>norm(lerp(n,norm([(p[0]-c[0])/size[0],(p[1]-c[1])/size[1],(p[2]-c[2])/size[2]]),soft));
    P.forEach((p,k)=>{
      const q=P[(k+1)%P.length];
      if(hypot(...cross(sub(p,mid),sub(q,mid)))<1e-6)return;
      for(const v of [mid,p,q])V(v,worn(v),v[0]+v[1]*.3,v[2]+v[1]*.75,v===mid?col:rim,ROCK);
      if(snow){
        // The drift follows the top of this exact stone. Pull its
        // skirts just inside the sides as the snow thins away.
        const cover=[mid,p,q].map(v=>{
          const depth=min(.127,.41*size[1])*(.37+.63*farNoise(v[0]*2,v[2]*2));
          const h=smooth(.15,.82,(v[1]-c[1])/size[1])*depth-.014;
          return [at(lerp(c,v,.958),Y,h),worn(v),h];
        });
        if(cover.some(v=>v[2]>0))for(const [v,m,h] of cover)V(v,m,smooth(0,.091,h),0,col,SNOW);
      }
    });
  }
  return shown;
}
// Keeps the walker out of such a stone: a wall along it, as long and as thick as the part of
// it that stands more than a step clear of the ground or the ice. A lower one can be walked over.
function farMereRockWall(faces,c,turn){
  const ct=cos(turn),st=sin(turn),lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
  const take=p=>[(p[0]-c[0])*ct+(p[2]-c[2])*st,(p[2]-c[2])*ct-(p[0]-c[0])*st].forEach((q,k)=>{lo[k]=min(lo[k],q);hi[k]=max(hi[k],q)});
  for(const P of faces){
    const h=P.map(([x,y,z])=>y-max(farGround(x,z),farMere.level+.04)-.25);
    P.forEach((p,k)=>{
      const j=(k+1)%P.length;
      if(h[k]>0)take(p);
      if((h[k]>0)!==(h[j]>0))take(lerp(p,P[j],h[k]/(h[k]-h[j])));
    });
  }
  const half=hi.map((q,k)=>(q-lo[k])/2),r=min(...half),k=half[0]>r?0:1,run=half[k]-r;
  if(r<.1)return;
  const end=s=>{const q=lo.map((l,i)=>l+half[i]+(i===k?s*run:0));return [c[0]+q[0]*ct-q[1]*st,c[2]+q[0]*st+q[1]*ct]};
  farWall(...end(-1),...end(1),2*r);
}
// A loop of rope or wire round (x, y, z), lying flat.
function farMereRing(c,r,thick,col,m,k=10,tilt=[0,0]){
  farMereHoop(c,at(X,Y,tilt[0]),at(Z,Y,tilt[1]),r,thick,k,4,m,()=>col);
  skip(2*k); // the separate lengths of wire
}
// A vertical loop. Alternate the planes of consecutive links on the hoist.
function farMereLink(p,along,w,h,r,k){
  farMereHoop(p,Y,along,h,r,k,4,IRON,()=>farMereTone.iron,w);
  skip(2*k);
}
// A hanging lantern: a ring to hang it by, a cap, four posts round the glass and a base.
// lit glass glows (LAMP); dark glass is only iron.
function farMereLantern(p,lit,scale=1){
  const iron=farMereTone.iron,s=scale,glass=lit?tint(0xffb56a,lit):tint(0x1d1d20);
  const at2=(dx,dy,dz)=>[p[0]+dx*s,p[1]+dy*s,p[2]+dz*s];
  // A blown chimney swells inside its guard and narrows under the
  // rain hood. A turned lip beneath the hood catches the flame.
  const profile=(shape,col,m)=>roomLathe(p,shape.map(([r,h,edge])=>[s*r,s*h,edge]),8,col,m);
  profile([[0,-.18,1],[.092,-.18,1],[.111,-.165,1],[.111,-.143,1],[0,-.143]],iron,IRON);
  profile([[.061,-.147],[.077,-.097],[.077,-.033],[.061,.094],[.061,.147]],glass,lit?LAMP:IRON);
  for(const dx of [-1,1])for(const dz of [-1,1])box(...at2(dx*.072,0,dz*.072),.018*s,.31*s,.018*s,iron,IRON);
  profile([[0,.145,1],[.143,.145,1],[.143,.162,1],[.051,.219,1],[.051,.25,1],[.063,.26,1],[0,.279]],iron,IRON);
  skip(6); // the former base, glass and hood
  farMereLink(at2(0,.305,0),X,.039*s,.041*s,.007*s,8);
  aside(farSeed('mere/lantern'),()=>{
    const trim=tint(0xbc9051);
    for(const h of [-.141,.141])tube(at2(0,h-.01,0),at2(0,h+.01,0),.112*s,.112*s,trim,BRASS,8,true);
    // Protective crossed wires catching the light just in front of the panes.
    for(const side of [-1,1])for(const d of [-1,1]){
      tube(at2(-.07,-.13*d,side*.083),at2(.07,.13*d,side*.083),.005*s,.005*s,iron,IRON,3);
      tube(at2(side*.083,-.13*d,-.07),at2(side*.083,.13*d,.07),.005*s,.005*s,iron,IRON,3);
    }
  });
}
// Oars: a loom from a to b with its blade at b.
function farMereOar(a,b,col,normal,flare=1){
  const d=norm(sub(b,a)),l=hypot(...sub(b,a));
  tube(a,at(a,d,l*.72),.026,.024,col,WOOD,6);
  tube(at(a,d,-.082),a,.017,.026,col,WOOD,6,true);
  // Leather at the rowlock, bound in lighter cord on either edge.
  const wrap=t=>at(a,d,l*t);
  roomPipe([.334,.342,.398,.406].map(wrap),t=>!t||t===1?.023:.031,tint(0x5e3020),CLOTH,7);
  for(const t of [.343,.394])roomPipe([t,t+.001,t+.003,t+.004].map(wrap),q=>!q||q===1?.03:.033,tint(0xb39763),CLOTH,7);
  // A carved shoulder overlaps the loom. Carry the grain continuously
  // across the flared blade to the clipped corners of the thin tip.
  const side=norm(cross(d,normal||(abs(d[1])>.9?X:Y))),up=cross(d,side);
  const u=rnd(0,8),v=rnd(0,8);
  let prev;
  for(const [t,w,h] of [[.705,.023,.017],[.8,.041,.013],[.9,.059,.01],[.932,.06,.009],[.949,.06,.009],[.98,.061,.008],[1,.043,.006]]){
    const c=at(a,d,l*t),width=w*flare,pt=(s,n)=>at(at(c,side,s*width),up,n*h);
    if(prev){
      const length=(t-prev.t)*l,paint=t===.932?tint(0x742b25):t===.949?tint(0xc2ae82):col;
      for(const s of [-1,1]){
        const e=norm(at(mul(up,s),d,(prev.h-h)/length));
        const n=norm(at(mul(side,s),d,(prev.w-width)/length));
        face(prev.pt(-1,s),pt(-1,s),pt(1,s),prev.pt(1,s),e,paint,WOOD,length,width*2,u+prev.t*l,v);
        face(prev.pt(s,-1),pt(s,-1),pt(s,1),prev.pt(s,1),n,paint,WOOD,length,h*2,u+prev.t*l,v);
      }
    }
    if(!prev||t===1)face(pt(-1,-1),pt(1,-1),pt(1,1),pt(-1,1),prev?d:mul(d,-1),col,END_GRAIN,2*width,2*h);
    prev={pt,t,w:width,h};
  }
}

// ---- The whole build, called from the area with batch on the far side's tiles.
function farMereBuild(){
  farMereWater();
  // The ice used to be built here. Skipping the numbers it drew leaves the walks, the boathouse
  // and the boats after it as they were.
  skip(5880);
  farMereBoardwalk();
  farMereJetty();
  farMereBoathouse();
  farMereBoats();
  aside(farSeed('mere/stones'),farMereStones);
  farMereIce();
  aside(farSeed('mere/isle'),farMereIsle);
  aside(farSeed('mere/shore'),farMereShoreLife);
  aside(farSeed('mere/relics'),farMereRelics);
  aside(farSeed('mere/drowned'),farMereChapel);
  aside(farSeed('mere/bell'),farMereBell);
  aside(farSeed('mere/fishery'),farMereFishery);
  aside(farSeed('mere/banks'),()=>{
    farMereShale();
    const willow=farMereWillowKit();
    for(const [x,z,turn,h] of [[-64.4,-90,.933*PI,3.7],[-83,-111.8,1.721,3.381],
      [-125.9,-92,-.254,4.26],[-79.6,-66.18,-1.431,3.163]]){
      farPlace(willow,x,z,{turn,scale:h});
      farPillar(x,z,.107*h,farGround(x,z)-1,farGround(x,z)+.8*h);
    }
  });
  farMereFloors();
}

// A frost-crusted shelter at the old ferry. The bell faces up the
// towpath, framed against the black water, its rope cut below the knot.
function farMereBell(){
  const x=-63.6,z=-96,g=farGround(x,z),T=farMereTone;
  const u=dir(-.82),n=cross(u,Y),p=(a,y,d=0)=>at(at([x,g+y,z],u,a),n,d);
  const verdigris=tint(0x587268),brass=tint(0xbd9350),red=tint(0x79283a),snow=tint(0xb0bbbc);
  const panel=(a,h,d,w,t,b,c,m=WOOD)=>block(p(a,h,d),mul(u,w),mul(Y,t),mul(n,b),c,m);
  const edge=1.113,ridge=3.901,pitch=.951;
  for(const s of [-1,1]){
    const a=s*.762;
    const base=p(a,0),y=farGround(base[0],base[2])-g;
    panel(a,y+.006,0,.5,.34,.588,T.stone,ROCK);
    panel(a,y+.203,0,.366,.117,.465,mul(T.stone,1.327),ROCK);
    beam(p(a,y+.239),p(a,3.135),.188,.231,T.dark,WOOD,u);
    farPillar(base[0],base[2],.218);
    for(const h of [y+.289,y+.53,2.092,2.687]){
      panel(a,h,0,.212,.071,.259,T.iron,IRON);
      for(const d of [-1,1]){
        tube(p(a,h,d*.125),p(a,h,d*.152),.024,.016,brass,BRASS,6,true);
      }
    }
    for(const d of [-1,1]){
      beam(p(a,2.153),p(a,2.86,.519*d),.077,.097,T.wood);
      const tip=p(a,2.79,.533*d);
      lathe(at(tip,Y,-.219),[[0,0],[.069,.121],[.039,.168],[.059,.245]],7,T.dark,WOOD);
      lathe(tip,[[.023,-.168],[.044,-.156],[.069,-.119],[.053,-.111]],7,brass,BRASS);
      skip(2);
    }
    beam(p(a,2.864,-.611),p(a,2.864,.611),.123,.134,T.wood);
    beam(p(a,2.74),p(s*.056,3.601),.101,.113,T.grey,WOOD,n);
    // Slate courses laid from the ridge out, the last one just past
    // the fascia. The snow has slid off the lake-facing side.
    const atRoof=(a,d)=>p(a*s,ridge-pitch*a,d);
    const up=norm(at(Y,u,pitch*s));
    const r0=atRoof(0,0),r1=atRoof(edge,0);
    block(lerp(r0,r1,.5),sub(r1,r0),mul(n,1.253),mul(up,.064),T.wood,WOOD);
    for(let i=0;i<5;i++){
      const v0=i*edge/5,v1=(i+1)*edge/5+.018;
      const a=at(atRoof(v0,0),up,.038),b=at(atRoof(v1,0),up,.086);
      block(lerp(a,b,.5),sub(a,b),mul(n,1.37),mul(up,.041),mul(T.slate,rnd(.83,1.38)),SLATE);
      for(const d of [-1,1]){
        // Butt the verge boards on plumb cuts. Only the slates lap.
        const scale=hypot(1,pitch),along=t=>at(atRoof(t,.629*d),Y,-.052*scale);
        const u0=along(v0),u1=along((i+1)*edge/5);
        block(lerp(u0,u1,.5),sub(u1,u0),mul(n,.053),mul(Y,.131*scale),red,WOOD);
        tube(at(lerp(u0,u1,.5),n,d*.022),at(lerp(u0,u1,.5),n,d*.043),.024,.018,brass,BRASS,6,true);
      }
      if(s>0&&i>=1)skip(2); // the old snow blocks
    }
    if(s>0){
      const P=[],H=[];
      for(let i=0;i<=12;i++){
        const a=mix(.194,edge+.008,i/12),row=[],depth=[];
        const width=.932+.078*sin(i*1.1)+.048*sin(i*2.1);
        for(const t of [0,.095,.44,.73,.92,1]){
          const h=i%12&&t>0&&t<1?.038+.03*farNoise(8*t,a*3):0;
          const p=atRoof(a,-.659+t*width);
          row.push(at(p,up,h?.104+h:.043));
          depth.push(h);
        }
        P.push(row);H.push(depth);
      }
      farMereSnowOn(P,H,T.slate,.046);
    }
    for(let j=0;j<10;j++){
      const q=at(atRoof(edge,rnd(-.631,.631)),up,.065);
      tube(q,at(q,Y,-rnd(.093,.338)),rnd(.011,.028),0,snow,ICE,5);
    }
  }
  beam(p(0,ridge+.043,-.73),p(0,ridge+.043,.73),.143,.106,T.dark);
  for(const d of [-1,1])lathe(p(0,ridge+.082,d*.587),[[.062,0],[.08,.054],[.051,.163],[.063,.219],[0,.484]],7,verdigris);
  panel(0,2.938,0,1.821,.151,.216,T.grey);
  panel(0,2.578,0,1.783,.133,.197,T.wood);
  aside(farSeed('mere/bell truss'),()=>{
    // The two knees bear against a little king post under the ridge.
    panel(0,3.421,0,.151,.976,.157,T.dark);
    panel(0,3.631,0,.182,.173,.176,T.iron,IRON);
    for(const side of [-1,1]){
      tube(p(0,3.631,side*.081),p(0,3.631,side*.114),.032,.025,brass,BRASS,6,true);
      const z=side*.344;
      beam(p(-.762,2.904,z),p(-.762,3.166,z),.112,.113,T.dark);
      beam(p(.762,2.904,z),p(.762,3.166,z),.112,.113,T.dark);
      const t=side*.507;
      panel(t,2.579,0,.075,.165,.239,T.iron,IRON);
      for(const s of [-1,1])tube(p(t,2.578,s*.108),p(t,2.578,s*.134),.019,.021,brass,BRASS,6,true);
    }
  });
  // Bronze shell and recessed flared mouth with its clapper visible
  // from below. The bands share the curve of the bell.
  const mouth=p(0,1.671);
  lathe(mouth,[[.306,.262],[.362,.072],[.421,0],[.463,0],[.474,.038],[.416,.096],
    [.344,.249],[.294,.563],[.279,.653],[.247,.702],[0,.793]],20,verdigris,BRASS);
  lathe(mouth,[[0,.252],[.312,.256]],18,T.dark,IRON);
  lathe(mouth,[[.468,.018],[.484,.033],[.473,.055],[.435,.082]],20,brass,BRASS);
  lathe(mouth,[[.317,.44],[.318,.464],[.306,.489]],20,brass,BRASS);
  lathe(mouth,[[.281,.609],[.296,.618],[.29,.641],[.264,.668]],20,brass,BRASS);
  tube(at(mouth,Y,.75),at(mouth,Y,.905),.084,.095,T.iron,IRON,8);
  tube(at(mouth,Y,.261),at(mouth,Y,-.149),.025,.038,T.iron,IRON,7);
  lump(at(mouth,Y,-.114),[.096,.12,.096],T.iron,IRON,8,5,.016);
  for(let j=0;j<16;j++){
    const v=dir(atan2(n[2],n[0])+TAU*j/16),q=at(at(mouth,v,.323),Y,.393);
    if(j%8){
      tube(q,at(at(q,Y,-.099),v,.012),.022,.002,brass,BRASS,4,true);
    }else{
      // The same rose, cast into the two faces of the bell. Tip
      // the casting back to match the batter of the bronze.
      const normal=norm(at(v,Y,.159)),axis=norm(at(Y,v,-.159)),side=cross(normal,axis);
      const c=at(at(at(mouth,v,.329),Y,.341),normal,.016);
      tube(at(c,normal,-.028),c,.089,.081,mul(verdigris,.69),BRASS,12,true);
      farMereHoop(c,axis,side,.078,.0046,12,4,BRASS,()=>brass);
      const point=(a,r,d)=>at(at(at(c,axis,.194*r*cos(a)),side,.194*r*sin(a)),normal,.001+d*.17);
      farMereCompassRose(point,normal,brass,tint(0x866234));
    }
  }
  const rope=[p(-.491,2.584),p(-.566,2.46),p(-.563,1.44),p(-.579,.946)];
  roomPipe(rope,.013,T.rope,CLOTH,5,true);
  skip(6);
  for(let i=0;i<3;i++)farMereRing(at(rope[3],Y,.019*i),.022,.011,T.rope,CLOTH,7);
  for(let i=0;i<6;i++){
    const end=at(at(rope[3],Y,-rnd(.078,.195)),dir(i),rnd(.011,.073));
    tube(at(rope[3],Y,.012),end,.004,0,T.straw,CLOTH,3);
  }
  // A warm lantern behind it lights the ropes as well as the bell.
  const hook=p(.762,2.245,-.849),light=at(hook,Y,-.433);
  beam(p(.762,2.245),hook,.059,.067,T.wood);
  beam(p(.762,1.813),p(.762,2.244,-.629),.056,.053,T.wood);
  farMereLantern(light,1.416,1.073);
  tube(hook,at(light,Y,.353),.009,.009,T.iron,IRON,4);
  farLight(light,[3.1,1.42,.52],8);
}

// East-bank fishery. The drying rack holds a row of pike. A pair of wicker
// traps stands at the foot of the rack in the frozen mud.
function farMereFishery(){
  const T=farMereTone,x=-64.73,z=-102.086,g=farGround(x,z);
  const p=(u,h,d=0)=>[x+d,g+h,z-u];
  const flesh=tint(0x6f746a),back=tint(0x2c3a36),belly=tint(0xa9a697),fibre=tint(0x7d6a4c);
  for(const s of [-1,1]){
    const top=p(s*1.6,2.066),base=p(s*1.6,0);
    base[1]=farGround(base[0],base[2])-.138;
    tube(base,top,.071,.061,T.dark,WOOD,7,true);
    beam(p(s*1.6,1.429),p(s*1.126,1.869),.051,.042,T.wood);
    farPillar(base[0],base[2],.085);
  }
  farWall(x,z-1.553,x,z+1.553,.079,g+.8,g+2);
  tube(p(-1.789,1.903),p(1.767,1.903),.059,.054,T.wood,WOOD,7,true);
  const line=u=>p(u,1.886-.278*(1-(u/1.6)**2),.051);
  farMoulding(Array.from({length:17},(_,j)=>line(-1.6+.2*j)),.011,fibre,CLOTH,4);
  for(const s of [-1,1])for(let j=0;j<3;j++)
    farMereHoop(p(s*1.6,1.814-.022*j),X,Z,.066,.012,9,4,CLOTH,()=>fibre);
  const tones={back,flank:flesh,belly,fin:tint(0x5f4932)};
  for(const a of [-1.038,-.656,-.246,.403,.853]){
    const b=line(a),y=b[1]-g-.1,H=rnd(.58,.86);
    const axis=dir(rnd(-1.98,-1.186)),normal=cross(axis,Y);
    const q=(u,v,d=0)=>at(at(p(a,y-H*v,.051),axis,H*u),normal,H*d);
    // Hung by the jaw, frozen stiff.
    tube(b,q(0,.03),.006,.006,fibre,CLOTH,4);
    farMereHoop(at(b,Y,-.013),Y,X,.017,.005,7,4,CLOTH,()=>fibre,.012);
    roomPipe([q(0,-.047),q(.022,-.023),q(.026,.006),q(.014,.03)],.003,T.iron,IRON,4);
    farMerePike(q,tones,ROCK);
  }
  for(const [a,d,r] of [[-1.007,.526,.318],[-.313,.679,.237]]){
    const o=p(a,0,d);
    o[1]=farGround(o[0],o[2])-.027;
    farPillar(o[0],o[2],r,o[1]-.3,o[1]+r*1.843);
    // Willow rods bound with split cane, in and out by turns, and the mouth turned down inside.
    const profile=[[.93,0],[1.01,.42],[.97,.98],[.74,1.44],[.42,1.68],[.2,1.15]],K=16;
    const wall=h=>{const k=max(1,profile.findIndex(q=>q[1]>=h)),[r0,h0]=profile[k-1],[r1,h1]=profile[k];return mix(r0,r1,(h-h0)/(h1-h0))};
    const on=(rad,h,j)=>at(at(o,Y,h*r),dir(j*TAU/K+.2),r*rad);
    for(let j=0;j<K;j++){
      farSweep(profile.map(q=>on(...q,j)),profile.map((_,i)=>i===5?.004:.008),4,i=>mul(fibre,.6+.54*farHash(j,i)),CLOTH);
      skip(2*(profile.length-2));
    }
    for(const h of [.04,.24,.44,.64,.84,1.04,1.24,1.44]){
      const out=j=>wall(h)+((j+Math.round(h*5))%2?.032:-.018);
      for(let j=0;j<K;j++)tube(on(out(j),h,j),on(out(j+1),h,j+1),.0065,.0065,mul(fibre,.45+.5*farHash(Math.round(h*50),j)),CLOTH,3);
    }
    farMereRing(at(o,Y,1.68*r),.42*r,.013,T.rope,CLOTH,12);
    farMereHoop(at(o,Y,1.625*r),X,Z,.492*r,.01,16,4,CLOTH,()=>T.straw);
    farMereHoop(at(o,Y,1.15*r),X,Z,.2*r,.009,12,3,CLOTH,()=>T.rope);
  }
  // Short lengths of frayed guide rope. Each pole seats independently
  // so a line can descend into the marsh without floating above a dip.
  const trail=farMere.towpath;
  for(const [lo,hi] of [[1,3],[6,8]]){
    let prev;
    for(let j=lo*2;j<=hi*2;j++){
      const k=floor(j/2),a=trail[k],b=trail[min(k+1,trail.length-1)];
      const x=mix(a[0],b[0],(j%2)*.5)+1.425,z=mix(a[1],b[1],(j%2)*.5),y=farGround(x,z);
      const top=[x+rnd(-.073,.085),y+rnd(.571,.877),z+.049];
      tube([x,y-.109,z],top,.06,.042,T.pile,WOOD,6,true);
      farPillar(x,z,.061);
      const peg=at(top,Y,-.079);
      farMereRing(peg,.051,.011,T.straw,CLOTH,7);
      farMereHoop(at(peg,Y,-.023),X,Z,.052,.012,7,4,CLOTH,()=>fibre);
      if(prev){
        const cord=Array.from({length:7},(_,i)=>at(lerp(prev,peg,i/6),Y,-.21*sin(PI*i/6)));
        farMoulding(cord,.012,fibre,CLOTH,4);
      }
      prev=peg;
      if(j%3===0){
        lathe(top,[[.033,-.215],[.056,-.209],[.057,-.142],[.033,-.136]],7,tint(0x86283b),CLOTH);
        skip(2);
      }
    }
  }
}

// Two aisles of a flooded chapel run toward the jetty. Only the
// transverse arch survives above the water, with a piece of the wall
// behind it and the stumps of the nave. All of it stands in the deep
// channel, clear of the ice and the way onto the island.
function farMereChapel(){
  const T=farMereTone,L=farMere.level,stone=tint(0x64605a),pale=tint(0x7b776e);
  const gold=tint(0xb59162),green=tint(0x37433e);
  const a=-.498,u=dir(a),n=dir(a+PI/2),base=[-104.25,L,-97.8];
  const Q=(x,y,z=0)=>at(at(at(base,u,x),n,z),Y,y);
  const bar=(x,y,z,w,h,d,c)=>block(Q(x,y,z),mul(u,w),mul(Y,h),mul(n,d),c,ROCK);
  const foot=(x,z)=>{
    const [px,,pz]=Q(x,0,z);
    return min(-.15,farGround(px,pz)-L-.34);
  };
  const span=2.04,spring=3.16,apex=spring+sqrt(3)*span;
  // Weed and wet darken the stone up to where the lake once stood.
  const wet=(y,c)=>mul(lerp(green,c,smooth(.1,.95,y)),mix(.5,1,smooth(0,.7,y)));
  // An eight-sided drum from height y0 to y1, its upper arris struck off so that every joint
  // is a shadow. The top is closed where nothing stands on it.
  const drum=(x,z,y0,y1,r,c,cap=false,turn=0)=>{
    const e=.022,at8=(i,rr,y)=>{const t=turn+(i+.5)*PI/4;return Q(x+cos(t)*rr,y,z+sin(t)*rr)};
    for(let i=0;i<8;i++){
      const t=turn+(i+1)*PI/4,m=add(mul(u,cos(t)),mul(n,sin(t))),w=r*.765;
      for(const [ra,ya,rb,yb,tilt,k] of [[r,y0,r,y1-e,0,1],[r,y1-e,r-e*1.3,y1,.8,.75]])
        face(at8(i,ra,ya),at8(i+1,ra,ya),at8(i+1,rb,yb),at8(i,rb,yb),norm(at(m,Y,tilt)),mul(c,k),ROCK,w,yb-ya,i*w+x,ya+z);
      if(cap)for(const p of [Q(x,y1,z),at8(i+1,r-e*1.3,y1),at8(i,r-e*1.3,y1)])V(p,Y,dot(p,u),dot(p,n),c,ROCK);
      // Close the underside where a projecting course overhangs the next.
      if(y0>0)for(const p of [Q(x,y0-.004,z),at8(i,r,y0),at8(i+1,r,y0)])V(p,mul(Y,-1),dot(p,u),dot(p,n),mul(c,.64),ROCK);
    }
  };
  // Struck stones in a heap: where masonry has broken away, or gone down into the lake.
  const rubble=(x,y,z,w,h,d,c)=>farMereRock(Q(x,y,z),[w,h,d],a+rnd(-.5,.5),mul(c,rnd(.7,1.1)),8,.12,false,y>.5&&w>.18||w>.4);
  // A pier of drums on a stepped plinth awash at the foot, with slender shafts bound to its
  // two faces. A complete one carries the arch; a broken one ends in torn courses.
  const pier=(x,z,top,complete)=>{
    const bottom=foot(x,z),p=Q(x,0,z);
    farPillar(p[0],p[2],.541,L+bottom,L+top+.133);
    drum(x,z,bottom,.13,.66,wet(0,stone),true);
    drum(x,z,.1,.33,.545,wet(.2,stone),true);
    farMereCollar(p[0],p[2],.72);
    const count=max(1,Math.round((top-.33)/.31));
    for(let i=0;i<count;i++){
      const y=mix(.33,top,i/count),h=mix(.33,top,(i+1)/count),off=complete?.006:.022;
      drum(x+rnd(-off,off),z+rnd(-off,off),y,h,.43+rnd(-.008,.008),mul(wet(y,stone),rnd(.8,1.14)),!complete&&i===count-1);
    }
    for(const side of [-1,1])for(const dx of [-.19,.19]){
      const f=z+side*.415,h=complete?top-.3:top*rnd(.35,1.02);
      drum(x+dx,f,.3,.43,.135,wet(.3,pale),true);
      if(h<.6)continue;
      tube(Q(x+dx,.42,f),Q(x+dx,h,f),.082,.08,mul(pale,.9),ROCK,7,!complete);
      if(h>2)tube(Q(x+dx,1.74,f),Q(x+dx,1.81,f),.1,.1,pale,ROCK,7,true);
    }
    if(!complete){
      const k=top>1?4:3;
      for(let i=0;i<k;i++){
        const t=i*TAU/k+rnd(-.4,.4),h=rnd(.07,.21);
        rubble(x+cos(t)*.17,top+h*.55,z+sin(t)*.17,rnd(.18,.28),h,rnd(.15,.24),stone);
      }
      return;
    }
    // The capital swells in three rolls to its square abacus.
    drum(x,z,top-.36,top-.29,.5,pale,true);
    drum(x,z,top-.29,top-.2,.475,stone);
    drum(x,z,top-.2,top-.11,.545,pale,true);
    bar(x,top-.07,z,1.12,.1,1.16,stone);
    bar(x,top+.005,z,1.2,.07,1.25,pale);
    for(const d of [-.54,.54])farMereRailSnow(Q(x-.59,top+.04,z+d),Q(x+.59,top+.04,z+d),.084,.043,pale);
    for(let j=0;j<9;j++){
      const b=Q(x+rnd(-.56,.56),top-.028,z+(j%2?-.6:.6));
      tube(b,at(b,Y,-rnd(.1,.5)),rnd(.012,.03),0,T.ice,ICE,4);
    }
  };
  // A length of coursed wall along the aisle from z0 to z1: rise(t) is how high it still
  // stands at t, gap(t, y) whether an opening has been left there.
  const wall=(x,z0,z1,rise,gap=()=>false)=>{
    const l=abs(z1-z0),way=Math.sign(z1-z0),low=min(foot(x,z0),foot(x,(z0+z1)/2),foot(x,z1)),h=.31;
    bar(x,(low+.1)/2,(z0+z1)/2,.62,.1-low,l,wet(0,stone));
    for(let j=0;j<12;j++){
      const y=.1+j*h,runs=[];
      for(let s=-(j%2)*.29;s<l-.05;s+=.58){
        const s0=max(0,s),s1=min(l,s+.58),t=(s0+s1)/2/l,top=rise(t);
        if(s1-s0<.12||y+h*.5>top||gap(t,y+h*.5))continue;
        const c=mul(wet(y,stone),rnd(.72,1.16)),z=z0+way*(s0+s1)/2;
        const torn=y+h*1.5>top,last=runs.at(-1);
        if(last&&last.torn===torn&&s0-last.end<.001)last.end=s1;
        else runs.push({start:s0,end:s1,torn});
        if(torn)rubble(x+rnd(-.03,.03),y+h*.42,z,.23,h*rnd(.5,.72),(s1-s0)*.52,mul(c,1.1));
        else block(Q(x+rnd(-.014,.014),y+h/2,z),mul(u,.44+rnd(-.02,.02)),mul(Y,h-.012),mul(n,s1-s0-.014),c,ROCK);
      }
      // Recess a continuous bed of lime behind each run of joints.
      // Stop it low on the torn courses so rubble breaks the skyline.
      aside(seed,()=>{
        for(const {start,end,torn} of runs){
          const height=torn?.129:h,z=z0+way*(start+end)/2;
          bar(x,y-.018+height/2,z,torn?.22:.34,height,end-start,mul(wet(y,stone),.35));
        }
      });
    }
  };
  const X1=span+.359;
  for(const side of [-1,1]){
    const x=side*X1;
    pier(x,0,spring,true);
    pier(x,-3.81,side<0?.75:2.55,false);
    pier(x,4.135,side<0?1.3:.62,false);
    pier(x,8.26,side<0?.8:1.05,false);
    // A fallen lintel is still caught between two shattered piers.
    if(side<0){
      const q=Q(x+.257,1.43,4.4),r=Q(x+.275,-.411,7.74);
      beam(q,r,.371,.428,mul(stone,.9),ROCK);
      beam(at(q,u,.194),at(r,u,.194),.092,.106,pale,ROCK);
    }

    // The intrados and extrados of a pointed arch end at different
    // angles. Lay both on the same vertical plane through the keystone.
    const arc=(t,d,z)=>{
      const r=span*2+d,angle=t*Math.acos(span/r);
      return Q(side*(r*cos(angle)-span),spring+r*sin(angle),z);
    };
    // Eleven cut stones a side, each a little proud or shy of the next.
    // Narrow mortar joints sit behind the rolls on all four edges.
    for(let i=0;i<11;i++){
      const lo=i/11+(i?.0035:0),hi=(i+1)/11-(i<10?.0035:0),depth=.324+rnd(-.014,.014),out=.524+rnd(-.018,.018);
      const c=mul(stone,rnd(.68,1.16)),steps=2;
      if(i){
        const a=lo-.008,b=lo+.001,mortar=mul(c,.386);
        for(const s of [-1,1]){
          const z=s*.272;
          face(arc(a,.057,z),arc(b,.057,z),arc(b,.447,z),arc(a,.447,z),mul(n,s),mortar,ROCK,.043,.39);
          const d=s>0?.447:.057,p=arc(a,d,-.272),q=arc(b,d,-.272);
          const normal=norm(sub(arc(a,d+.05,0),arc(a,d,0)));
          face(p,q,arc(b,d,.272),arc(a,d,.272),mul(normal,s),mortar,ROCK,.043,.544);
        }
      }
      for(let k=0;k<steps;k++){
        const t0=mix(lo,hi,k/steps),t1=mix(lo,hi,(k+1)/steps);
        for(const d of [-1,1])face(arc(t0,0,d*depth),arc(t1,0,d*depth),arc(t1,out,d*depth),arc(t0,out,d*depth),mul(n,d),c,ROCK,.18,.46,i*.36+k*.18,0);
        for(const [d,up,tone] of [[.0,-1,mul(c,.7)],[out,1,lerp(c,pale,.5)]]){
          const p=arc(t0,d,-depth),q=arc(t1,d,-depth);
          let m=norm(cross(sub(q,p),n));
          if(m[1]*up<0)m=mul(m,-1);
          face(p,q,arc(t1,d,depth),arc(t0,d,depth),m,tone,ROCK,hypot(...sub(p,q)),depth*2,i*.36,0);
        }
      }
      for(const [t,s] of [[lo,-1],[hi,1]]){
        const m=norm(sub(arc(t+s*.01,.2,0),arc(t,.2,0)));
        face(arc(t,0,-depth),arc(t,out,-depth),arc(t,out,depth),arc(t,0,depth),m,mul(c,.4),ROCK,out,depth*2);
      }
      for(const d of [-1,1]){
        tube(arc(lo,.02,d*(depth-.015)),arc(hi,.02,d*(depth-.015)),.062,.062,pale,ROCK,6);
        tube(arc(lo,.44,d*depth),arc(hi,.44,d*depth),.078,.078,mul(pale,.9),ROCK,6);
      }
      // Crockets climb the back of it.
      if(i>1&&i<10&&i%2===0&&!(side>0&&i===4)){
        const p=arc((lo+hi)/2,out-.01,0),m=norm(sub(arc((lo+hi)/2,1,0),p)),tip=at(at(p,m,.17),Y,.05);
        tube(p,tip,.075,.03,stone,ROCK,5);
        lump(at(tip,Y,.02),[.075,.055,.085],pale,ROCK,6,4,.12);
      }
    }
    // A broken pinnacle on one side. The intact one still carries
    // three projecting courses, each throwing a sharp little shadow.
    const x0=side*(span+.456),h=side<0?1.536:.488;
    bar(x0,spring+h*.5,0,.56,h,.56,stone);
    for(const d of [-1,1])bar(x0,spring+h*.5,d*.285,.26,h*.8,.035,mul(stone,.45));
    bar(x0,spring+h,0,.72,.1,.74,pale);
    if(side<0){
      const cap=spring+h+.05;
      for(const d of [-1,1])for(const e of [-1,1])tube(Q(x0+e*.27,cap,d*.27),Q(x0+e*.27,cap+.52,d*.27),.075,0,stone,ROCK,4,true,PI/4);
      drum(x0,0,cap,cap+.34,.26,stone);
      drum(x0,0,cap+.34,cap+.42,.31,pale,true);
      tube(Q(x0,cap+.42,0),Q(x0,cap+2.02,0),.25,.045,stone,ROCK,8,false,a+PI/8);
      for(let i=0;i<12;i++){
        const y=.62+floor(i/4)*.4,r=mix(.25,.045,(y-.42)/1.6),t=i*PI/2,p=Q(x0+cos(t)*r*.8,cap+y,sin(t)*r*.8);
        tube(p,at(at(p,add(mul(u,cos(t)),mul(n,sin(t))),.095),Y,.07),.045,.02,pale,ROCK,4,true);
      }
      drum(x0,0,cap+1.98,cap+2.05,.095,pale,true);
      lump(Q(x0,cap+2.15,0),[.075,.12,.075],pale,ROCK,7,5,.08);
    } else {
      for(let i=0;i<4;i++)rubble(x0+(i%2-.5)*.24,spring+h+.1+i*.05,(floor(i/2)-.5)*.24,.17,rnd(.1,.24),.17,stone);
    }
  }
  // Behind the arch a piece of the south wall still stands, one jamb of its window and the
  // spring of the tracery over it; the rest steps down into the water.
  wall(X1,-4.15,-8.5,t=>t<.2?3.55:t<.31?2.9:t<.62?.98:mix(1.65,.3,(t-.62)/.38),(t,y)=>t>.3&&t<.62&&y>1.02);
  {
    const z=t=>-4.15-4.35*t,jamb=z(.3),sill=1.03;
    bar(X1,sill+.03,z(.46),.56,.085,1.5,pale);
    tube(Q(X1+.16,sill,jamb-.02),Q(X1+.16,2.9,jamb-.02),.055,.055,pale,ROCK,6);
    tube(Q(X1-.16,sill,jamb-.02),Q(X1-.16,2.9,jamb-.02),.055,.055,pale,ROCK,6);
    const rib=[0,.2,.42,.62].map(t=>Q(X1,2.75+.92*sin(t*1.4),jamb-.02-1.35*(1-cos(t*1.5))));
    for(let i=1;i<4;i++)beam(rib[i-1],at(rib[i],sub(rib[i],rib[i-1]),.04),.17,.3-.03*i,mul(stone,rnd(.8,1.1)),ROCK);
    beam(Q(X1,sill+.05,z(.46)),Q(X1,sill+.72,z(.46)),.13,.1,pale,ROCK);
    rubble(X1,sill+.76,z(.46),.06,.1,.07,pale);
  }
  // Low remains of the arcade on the other side, and of the nave toward the jetty.
  wall(-X1,-.65,-3.3,t=>mix(1.25,.5,abs(t-.15)*1.2));
  wall(X1,4.75,7.7,t=>.42+.34*(t>.72)+.2*(t<.16));
  // Stones that went down with the roof, their backs above the water.
  for(const [x,z,w,h,d] of [[.4,-2.9,.46,.3,.34],[1.15,-3.5,.33,.24,.3],[-.8,5.7,.55,.32,.36],[-1.35,6.5,.3,.26,.42],
    [3.35,2.1,.42,.26,.3],[3.5,6.1,.36,.22,.5],[-3.4,1.7,.5,.33,.36],[.2,9.4,.4,.24,.3],[1.05,9.9,.24,.2,.28],[3.3,-6.6,.5,.3,.36]]){
    rubble(x,.05,z,w,h,d,wet(.35,stone));
  }
  // The rose has lost most of its glass. The remaining wine-coloured
  // panes are solid triangles in the leading, with no transparent layer.
  const cy=apex-1.649,r=1.046;
  const on=(a,d,z=0)=>Q(sin(a)*d,cy+cos(a)*d,z);
  const rim=(radius,size,tone,m,k)=>{
    farMereHoop(Q(0,cy),Y,u,radius,size,k,6,m,()=>tone);
    skip(k*2);
  };
  rim(r,.118,stone,ROCK,32);
  rim(.159,.047,gold,BRASS,12);
  for(let i=0;i<8;i++){
    const t=i*PI/4;
    const heel=on(t,.167),tip=on(t,r),wine=tint(i===3?0x95503e:0x7f2332,.285);
    for(const side of [-1,1]){
      // Bow the two ribs around the pane and share the exact curve
      // with its leading, including the last half-shard on the west.
      const rib=[heel,on(t+.208*side,.384),on(t+.241*side,.59),on(t+.139*side,.82),tip];
      farSweep(rib,[.056,.05,.047,.05,.059],5,stone,ROCK);
      skip(2);
      if(i===0||i===3||i===6&&side===-1){
        for(let j=1;j<4;j++){
          const col=mul(wine,j===2?1.08:.89);
          for(const p of side>0?[heel,rib[j],rib[j+1]]:[heel,rib[j+1],rib[j]])V(p,n,dot(p,u),p[1],col,LAMP);
        }
        if(side===-1)roomPipe([heel,tip],.015,T.iron,IRON,4);
      }
    }
    tube(on(t,.976,-.16),on(t,.976,.16),.055,.058,gold,BRASS,6,true);
  }
  // Brace the wheel into the arch at the top and the two springers.
  tube(Q(0,cy+r),Q(0,apex+.145),.101,.121,stone,ROCK,7);
  for(const side of [-1,1]){
    const spur=Q(side*2.108,spring-.104);
    const knuckle=Q(side*1.51,cy-.657);
    const brace=[spur,Q(side*1.854,cy-1.126),knuckle,Q(side*1.287,cy-.51),Q(side*.929,cy-.449)];
    farSweep(brace,[.138,.119,.118,.121,.138],6,pale,ROCK);
    skip(2);
    const high=Q(side*.759,cy+.735);
    // The arch crosses this height at x = sqrt(4s² - h²) - s.
    const h=high[1]-L-spring,dx=sqrt(4*span*span-h*h)-span;
    tube(high,Q(side*(dx+.118),cy+.735),.069,.08,stone,ROCK,6);
  }
  // The finial on the crown: four leaves round a knop, and a spike above it.
  drum(0,0,apex+.42,apex+.66,.24,stone,true);
  tube(Q(0,apex+.62,0),Q(0,apex+1.16,0),.15,.07,stone,ROCK,8,false,a+PI/8);
  drum(0,0,apex+1.1,apex+1.18,.13,pale,true);
  for(let i=0;i<4;i++){
    const t=i*PI/2,o=add(mul(u,cos(t)),mul(n,sin(t))),p=at(Q(0,apex+1.18),o,.05);
    tube(p,at(at(p,o,.17),Y,.12),.06,.035,pale,ROCK,5);
    lump(at(at(p,o,.185),Y,.135),[.065,.05,.065],pale,ROCK,6,4,.12);
  }
  tube(Q(0,apex+1.16,0),Q(0,apex+1.68,0),.06,.012,stone,ROCK,6,true);
  // A single lamp remains hanging in the empty doorway. Emissive
  // glass makes it visible in the reflection without a local light.
  const hook=Q(0,cy-r);
  const lamp=Q(0,1.753);
  tube(hook,at(lamp,Y,.437),.023,.023,T.iron,IRON,5);
  farMereLantern(lamp,1.19,1.385);
  lathe(hook,[[.04,-.276],[.097,-.191],[.071,-.104],[.091,-.065],[.082,-.038]],8,gold,BRASS);
  lathe(lamp,[[0,-.406],[.045,-.343],[.034,-.302],[.081,-.272],[.093,-.241]],8,gold,BRASS);
}

// Thin strata of shale along the eroding edge. Their broad faces
// cant away from the water. The stones run in short groups with long
// untouched gaps for the reeds, the hauled boat and the walk.
function farMereShale(){
  const line=farMereLine(),T=farMereTone;
  const stones=[tint(0x655f59),tint(0x434042),tint(0x625e56)];
  // Each lies canted into the bank, along the shore.
  const slab=(x,z,u,r,width,height)=>{
    const c=[x,farGround(x,z)+height*rnd(-.1,.35),z],turn=atan2(u[2],u[0])+rnd(-.2,.2);
    farMereRockWall(farMereRock(c,[r,height,width*1.25],turn,mul(pick(stones),rnd(.7,1.05)),farMereWalked(x,z)<14?9:6,.2),c,turn);
  };
  for(let i=0;i<line.length;i+=6){
    const [x,z]=line[i],[a,b]=line[(i+1)%line.length];
    const u=norm([a-x,0,b-z]),n=cross(u,Y);
    if(farMereUnder(x,z,2)||farMereWayDistance(x,z)<2.7)continue;
    if(abs(x+104.2)<4.5&&z>-76||abs(x+91.2)<3.3&&z<-107)continue;
    if(rnd()<.286)continue;
    const len=rnd(.56,1);
    for(let j=0;j<4;j++){
      const p=at(at([x,0,z],u,j*.799),n,rnd(-.88,.27));
      if(farMereUnder(p[0],p[2],.918)||farMereWayDistance(p[0],p[2])<1.52)continue;
      const scale=len*rnd(.38,1.15);
      // Across the lake every other one would never be missed.
      if(j%2&&farMereWalked(p[0],p[2])>14)continue;
      slab(p[0],p[2],u,.794*scale,.44*scale,.26*scale);
      if(j%2===1){
        const q=at(p,n,-.535);
        slab(q[0],q[2],u,.329*scale,.246*scale,.207*scale);
      }
    }
  }
}

// Old pollarded willows, cut back to their knuckles year after year. Each knuckle throws a
// sheaf of long whips, the oldest bowed right over and trailing down to the ice. One metre
// tall here; each is placed at its own height.
function farMereWillowKit(){
  const T=farMereTone,bark=mul(T.bark,1.05),silk=tint(0x897965),rime=tint(0xa6b3be);
  const worn=(p,n)=>lerp(bark,rime,.28*smooth(.33,.84,n[1])*farNoise(p[0]*9,p[2]*8));
  let limbs=null,fists=null;
  const make=()=>{
    limbs=[[[[0,-.08,0],[.005,.06,.004],[.055,.2,.02],[.09,.4,-.015],[.17,.6,.02],[.215,.71,.01],[.235,.785,0]],[.2,.145,.118,.1,.108,.142,.05],0]];
    fists=[];
    for(let i=0;i<7;i++){
      const f=i*TAU/7+rnd(-.3,.3),c=cos(f),s=sin(f),reach=rnd(.26,.5);
      limbs.push([[[c*.07,.1,s*.07],[c*.17,.025,s*.17],[c*reach,-.05,s*reach]],[.06,.036,.01],1]);
    }
    for(let i=0;i<8;i++){
      const f=i*TAU/8+rnd(-.25,.25),far=rnd(.13,.3),rise=rnd(.02,.2),A=(h,o)=>[.215+cos(f)*o,h,sin(f)*o];
      const root=A(.68,0),fist=A(.72+rise,far);
      limbs.push([[root,A(.69+rise*.3,far*.55),fist],[.055,.036,.027],1]);
      fists.push(fist);
      if(i===3)continue;
      for(let j=0;j<17;j++){
        const g=f+rnd(-1.5,1.5),q=(o,h)=>[fist[0]+cos(g)*o,fist[1]+h,fist[2]+sin(g)*o],age=rnd(.1,.8);
        if(j%5===4){
          // The oldest have bowed right over.
          const span=rnd(.14,.3),up=rnd(.14,.3),tip=q(span*1.25,up-rnd(.3,.75));
          tip[1]=max(tip[1],.13);
          limbs.push([[q(0,0),q(span*.42,up*.92),q(span*.95,up*.72),tip],[.005,.0034,.0024,0],2,age]);
          continue;
        }
        const L=rnd(.3,.62),lay=rnd(.12,.95),o=L*sin(lay),h=L*cos(lay);
        limbs.push([[q(0,0),q(o*.42,h*.36),q(o*.8+rnd(-.02,.02),h*.74),q(o+rnd(-.05,.05),h)],[.0046,.0034,.0022,0],3,age]);
      }
    }
  };
  const build=lod=>{
    if(!limbs)make();
    for(const [points,radii,order,age] of limbs){
      if(lod===2&&order===2)continue;
      const fat=order>1?[1,1.12,1.8][lod]:1;
      const col=order>1?lerp(T.bark,silk,age):worn;
      const sides=[[12,7,3,3],[8,5,3,3],[5,3,3,3]][lod][order],steps=[[2,2,3,1],[1,1,2,1],[1,1,1,1]][lod][order];
      farMereLimb(points,radii.map(r=>r*fat),col,sides,steps,order?0:4);
      if(order===2&&age>.46){
        // A second strand trailing from a bend in the older whips.
        const p=points[2],u=norm(cross(Y,sub(p,points[0]))),q=at(lerp(p,points[3],.76),u,.085);
        aside(0,()=>farMereLimb([p,at(at(p,u,.046),Y,-.074),q],[.0029,.002,0],col,3,1));
      }
    }
    // The knuckles, scarred and swollen where the whips were cut.
    if(lod<2)for(const p of fists)lump(p,[.037,.034,.037],mul(T.bark,.85),BARK,lod?5:7,lod?3:4,.22);
    // One pollard scar is bare of new growth.
    if(!lod)aside(0,()=>{
      const p=fists[3],d=norm(sub(p,[.215,.66,0])),q=at(p,d,.067);
      tube(p,q,.033,.025,bark,BARK,7,true);
      tube(at(q,d,-.003),at(q,d,.001),.021,.021,silk,END_GRAIN,7,true);
    });
  };
  return farMereKit('willow',[[build,14],[build,42],[build,Infinity]]);
}

// A copper pike, gone green, swims into the wind above the roof ridge on an iron spindle, over a
// pair of crossed rods for the quarters.
function farMereVane(roof){
  const [x,z]=farMere.boathouse,T=farMereTone,p=[x,roof+.061,z-3.26],brass=tint(0x7d5f3c);
  lathe(p,[[.143,0],[.136,.107],[.062,.173],[.034,.253],[.021,1.35],[0,1.62]],8,T.iron);
  for(const y of [.49,.86])lathe(at(p,Y,y),[[.024,0],[.058,.04],[.052,.085],[.022,.11]],8,brass,BRASS);
  for(const v of [X,Z]){
    const q=at(p,Y,v===X?.568:.581);
    tube(at(q,v,-.47),at(q,v,.47),.013,.013,T.iron,IRON,5);
    for(const side of [-1,1])tube(at(q,v,.45*side),at(q,v,.58*side),.042,0,brass,BRASS,5,true);
  }
  // Nose to the wind that has combed the snow and the reeds.
  const ahead=norm([-.86,0,-.51]),side=cross(ahead,Y),l=1.36;
  farMerePike((u,v,d)=>at(at(at(at(p,Y,1.13),ahead,(.43-v)*l),Y,-u*l),side,d*l*.8),
    {back:tint(0x2f4a42),flank:tint(0x4d6a5c),belly:tint(0x7a6446),fin:tint(0x40574c)},BRASS);
}

// The boardwalk rail carries old scraps of mourning cloth. The top
// edges wrap the wood, the loose hems twist out over the water.
function farMereRibbons(a,b){
  const T=farMereTone,u=norm(sub(b,a)),out=norm(cross(u,Y)),c=lerp(a,b,rnd(.32,.68));
  const gold=tint(0xa58056);
  const strip=(dx,width,len,col)=>{
    const P=(j,side)=>{
      const t=j/9;
      const bend=sin(5.25*t+dx*12);
      // One tail folds toward the walk, leaving the others in the wind.
      const offset=(dx<0?-1:1)*(j===0?-.037:.053+t*(.128+.071*bend));
      const x=dx+width*side*(1-.275*t)+.108*t*t;
      const y=j===0?-.013:.007-len*(j-1)/8+.018*side*t;
      return at(at(at(c,u,x),out,offset),Y,y);
    };
    for(let i=0;i<9;i++){
      const a=P(i,-1),b=P(i,1),d=P(i+1,-1),e=P(i+1,1);
      const normal=norm(cross(sub(b,a),sub(d,a)));
      face(a,b,e,d,normal,col,BROCADE,1,.111,0,i/9);
      tube(a,d,.004,.004,gold,BRASS,3);
    }
    return P(9,0);
  };
  strip(-.103,.055,.456,tint(0x762435));
  const tip=strip(.017,.061,.633,tint(0x842237));
  strip(.108,.029,.336,tint(0x322932));
  const q=at(tip,Y,-.111);
  tube(tip,q,.007,.007,T.iron,IRON,4);
  lathe(q,[[0,-.125],[.033,-.089],[.068,-.066],[.044,-.034],[.028,-.011],[0,.009]],6,gold,BRASS);
}

// The black water: one flat sheet at the surface, tucked a little under the banks so no
// seam shows, and none of it under the island.
function farMereWater(){
  const L=farMere.level,points=[];
  farMereRegion(-129,-59,-121,-56,1,(x,z)=>farMereEdge(x,z)>-3?farMereDepth(x,z)+.12:-1,poly=>{
    farMereFlat(poly,L,farMereTone.water,WATER);
    for(const [x,z] of poly)points.push([Math.fround(x),Math.fround(z)]);
  });
  // Only the convex hull can set the extremes of a plane test or a
  // projection with positive w. Build its two chains from the same
  // rounded corners that reach the GPU, dropping collinear points.
  const hull=[];
  function chain(){
    const start=hull.length;
    for(const p of points){
      while(hull.length>start+1){
        const n=hull.length,a=hull[n-2],b=hull[n-1];
        if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break;
        hull.pop();
      }
      hull.push(p);
    }
    hull.pop(); // The next chain starts at this endpoint.
  }
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  chain();points.reverse();chain();
  farMere.surface=new Float32Array(hull.flat());
}
// The enclosing rectangle includes dry land. Skip a reflection only if
// one view plane excludes every corner of the water itself, allowing
// three millimetres on each axis for rounding.
function farMereInView(planes){
  const p=farMere.surface;
  for(const [x,y,z,w] of planes){
    const d=w+y*farMere.level+.003*(abs(x)+abs(y)+abs(z));
    let i=0;
    while(i<p.length&&x*p[i]+z*p[i+1]+d<0)i+=2;
    if(i===p.length)return false;
  }
  return true;
}
// With positive w throughout, a projected triangle stays inside the
// bounds of its projected corners. Otherwise keep the full rectangle.
function farMereCover(vp){
  const p=farMere.surface,y=Math.fround(farMere.level);
  let u0=1,v0=1,u1=0,v1=0,near=Infinity;
  for(let i=0;i<p.length;i+=2){
    const x=p[i],z=p[i+1],w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
    if(w<=0)return null;
    const u=.5+.5*(vp[0]*x+vp[4]*y+vp[8]*z+vp[12])/w,v=.5+.5*(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])/w;
    u0=min(u0,u);v0=min(v0,v);u1=max(u1,u);v1=max(v1,v);near=min(near,w);
  }
  // A visible x/w can move by at most (dx+dw)/w. Allow the same
  // three millimetres as above, halved in texture coordinates.
  const r=i=>abs(vp[i])+abs(vp[4+i])+abs(vp[8+i]);
  const dx=.0015*(r(0)+r(3))/near,dy=.0015*(r(1)+r(3))/near;
  return [u0-dx,v0-dy,u1+dx,v1+dy];
}
// How deep the water may be and still freeze from the edge: half a metre to a metre.
const farMereIceLimit=(x,z)=>.56+.44*smooth(.3,.7,farFbm(x*.07+9,z*.07+2,3));
// Whether (x, z) is out on the walkable ice and not on the boards over it, for anything that
// needs to know what the viewer stands on (footsteps). Only after the far side is built.
const farMereOnIce=(x,z)=>{
  const d=farMereDepth(x,z);
  return d>-.12&&d<farMereIceLimit(x,z)&&!farMereUnder(x,z,0);
};
// Ice round the edges and over the shallows, a few centimetres above the water: a dark sheet
// under blown snow, breaking up toward the open lake into plates, some ridden up over each
// other, the last of them adrift in the black.
function farMereIce(){
  const L=farMere.level,top=L+.04;
  const margin=(x,z)=>farMereIceLimit(x,z)-farMereDepth(x,z);
  // Cut only the deep-water edge. On a steep bank a single cell can run
  // from dry land into deep water. Cutting both edges at once loses the
  // shelf of ice in between. Leave out the cells wholly ashore.
  const wet=(x,z,s)=>farMereDepth(x,z)>-.12||farMereDepth(x+s,z)>-.12||
    farMereDepth(x,z+s)>-.12||farMereDepth(x+s,z+s)>-.12;
  // The far west of the lake, which nobody comes near, does with a coarser grid.
  for(const [x0,x1,step,run] of [[-129,-107,1,3],[-107,-59,.5,5]])
    farMereSheet(x0,x1,-121,-56,step,(x,z)=>margin(x,z)-.15,(x,z)=>[[x,top,z],Y,farMereIceTone(x,z)],ICE,{longest:run,show:wet,join:step===1});
  aside(farSeed('mere/plates'),()=>{
    farMerePlates(margin,top);
    farMereRidges(margin,top);
  });
  farMereSnow();
}
// Clear black ice, clouded here and there in streaks along the wind.
function farMereIceTone(x,z){
  return lerp(tint(0x1b252d),tint(0x55656f),.62*smooth(.44,.7,farFbm((x*.86+z*.51)*.3+9,(z*.86-x*.51)*1.1+4,3)));
}
// What shows through where snow lies thin on the ice: grey slush, paler than the ice itself.
const farMereSlush=c=>lerp(c,tint(0x8c9ba6),.5);
// The snow lying along the shoreline and over the ice, as deep as farMereDrift says. Ashore it
// thins out into the ground, which is painted with the same snow and carries on from there;
// over the lake into the ice. It hides the line where the two meet.
function farMereSnow(){
  const X0=-129,Z0=-121,W=2*70+3,known=new Map(),top=farMere.level+.04;
  const depth=(x,z)=>{
    const key=Math.round((x-X0)*2)+W*Math.round((z-Z0)*2);
    if(known.has(key))return known.get(key);
    const d=farMereDepth(x,z),ice=(farMereIceLimit(x,z)-.12-d)*.4;
    const h=ice<-.03||d<-.75?-.03:min(farMereDrift(x,z,farMereEdge(x,z),-d-.04),ice,(farMereIsland(x,z)-2.3)*.12,(.22+d)*.3);
    known.set(key,h);
    return h;
  };
  const y=(x,z)=>max(farGround(x,z),top)+max(-.02,depth(x,z))-.012;
  for(const [x0,x1,step] of [[X0,-107,1],[-107,-58,.5]])farMereSheet(x0,x1,Z0,-55,step,depth,(x,z)=>{
    const ashore=farGround(x,z)>top-.01;
    return [[x,y(x,z),z],norm([(y(x-.5,z)-y(x+.5,z))*1.3,1,(y(x,z-.5)-y(x,z+.5))*1.3]),
      farMereSlush(farMereIceTone(x,z)),smooth(0,.05,depth(x,z)),ashore?1:0];
  },SNOW,{join:step===1});
}
// A slab of ice: points are its outline round c as [along u, along v], its top facing up the
// normal n. fine gives the top a band of its own along the edge, crushed white by its
// neighbours more in one place than another; without it the slab is a plain fan. One with no
// thickness lies flat on the ice below. snow is how much lies on it, from 0 to 1: it keeps
// to one side and leaves the edges bare.
function farMereFloe(c,points,u,v,n,thick,heart,rim,snow=0,fine=true){
  // The outline runs from u towards v. Turn the tops toward the sky
  // and the narrow sides out toward the light above the water.
  const P=(q,s,h)=>at(at(at(c,u,q[0]*s),v,q[1]*s),n,h),k=points.length,down=dot(cross(u,v),n)<0;
  const under=mul(heart,.7),bed=farMereSlush(heart);
  const tri=(a,b,d,m)=>{
    // On a chipped rim the warp can turn one narrow triangle back on itself.
    const flip=dot(cross(sub(b[0],a[0]),sub(d[0],a[0])),m)<0;
    const white=a[2]+b[2]+d[2]>.1;
    for(const [p,col,s] of flip?[a,d,b]:[a,b,d])V(p,m,white?s:p[0],white?0:p[2],white?bed:col,white?SNOW:ICE);
  };
  const lie=(q,edge)=>{
    if(!snow)return 0;
    const p=P(q,1,0);
    return clamp(snow*1.9-.55+(farFbm((p[0]*.86+p[2]*.51)*.9,(p[2]*.86-p[0]*.51)*2.1,2)-.5)*2.4)*edge;
  };
  const lift=.045*snow,ring=[],lip=[],foot=[];
  points.forEach(q=>{
    const p=P(q,1,0),worn=farNoise(p[0]*3.1+7,p[2]*3.1),back=clamp(1-(.025+.1*worn*worn)/max(.05,hypot(...q)),.6,.96);
    const inner=q.map(w=>w*back),s=lie(inner,1);
    ring.push([P(inner,1,lift*s),heart,s]);
    lip.push([P(q,1,fine?-.012*worn:0),lerp(heart,rim,fine?.2+.8*farNoise(p[0]*1.7,p[2]*1.7+3):.3),fine?0:lie(q,.45)]);
    foot.push([P(q,1+.02*worn,-thick),under,0]);
  });
  const heartOf=[P([0,0],1,lift*lie([0,0],1)),mul(heart,.85),lie([0,0],1)];
  for(let i=0;i<k;i++){
    const j=(i+1)%k,out=cross(sub(lip[j][0],lip[i][0]),sub(foot[i][0],lip[i][0])),m=norm(down?out:mul(out,-1));
    if(fine){tri(heartOf,ring[i],ring[j],n);tri(ring[i],lip[i],lip[j],n);tri(ring[i],lip[j],ring[j],n)}
    else tri(heartOf,lip[i],lip[j],n);
    if(thick){tri(lip[i],foot[i],foot[j],m);tri(lip[i],foot[j],lip[j],m)}
  }
}
// A jagged collar of ice frozen round whatever stands in the open water at (x, z).
function farMereCollar(x,z,r,y=farMere.level+.025+.011*farHash(17*x,17*z),k=11){
  const t=rnd(0,TAU),bias=rnd(0,TAU);
  farMereFloe([x,y,z],Array.from({length:k},(_,j)=>{const a=t+(j+rnd(-.35,.35))*TAU/k,q=r*rnd(.85,1.3)*(1.12+.32*sin(a-bias));return [cos(a)*q,sin(a)*q]}),
    X,Z,Y,.055,tint(0x26313a),tint(0x8197a4),rnd(.2,.55),farMereWalked(x,z)<9);
}
// How far (x, z) is from the ways people take along the water, in metres.
function farMereWalked(x,z){
  let best=max(0,hypot(x+100.3,max(0,abs(z+68.5)-9.7)));
  for(const way of [farMere.boardwalk,farMere.towpath,farMere.stones])for(let k=1;k<way.length;k++)
    best=min(best,segmentDistance(x,z,...way[k-1],...way[k]));
  return best;
}
// The broken margin: the cells round scattered points, big and small, cut apart by leads of
// open water that widen toward the lake. The whole pattern is bent by one ragged warp, so two
// plates still fit each other across the crack between them. margin(x, z) is how much
// deeper it could be and still be frozen.
function farMerePlates(margin,top){
  const L=farMere.level,S=1.02,{x:bx,z:bz}=farMere.mooring,middle=P=>mul(P.reduce((a,b)=>[a[0]+b[0],a[1]+b[1],0],[0,0,0]),1/P.length);
  const seedAt=(i,j)=>farHash(i*3+5,j*7-2)<.24?null:[(i+.5+.84*(farHash(i,j)-.5))*S,(j+.5+.84*(farHash(j+71,i-13)-.5))*S];
  const heart=tint(0x26323b),rim=tint(0xa3b6c1);
  const warp=(x,z)=>[(farNoise(x*1.7+5,z*1.7)-.5)*.34+(farNoise(x*5.1+1,z*5.1-4)-.5)*.23,(farNoise(x*1.7-9,z*1.7+31)-.5)*.34+(farNoise(x*5.1+40,z*5.1)-.5)*.23];
  const clip=(P,nx,nz,h)=>{
    const out=[];
    for(let k=0;k<P.length;k++){
      const a=P[k],b=P[(k+1)%P.length],da=a[0]*nx+a[1]*nz-h,db=b[0]*nx+b[1]*nz-h;
      if(da<=0)out.push(a);
      if((da<0)!==(db<0)&&abs(da-db)>1e-9){const t=da/(da-db);out.push([mix(a[0],b[0],t),mix(a[1],b[1],t)])}
    }
    return out;
  };
  for(let j=floor(-120/S);j<-56/S;j++)for(let i=floor(-128/S);i<-60/S;i++){
    const at0=seedAt(i,j);
    if(!at0)continue;
    const [x,z]=at0,m=margin(x,z),d=farMereDepth(x,z);
    if(m>.27||d<.2||m<-1.3)continue;
    aside(farSeed('mere/plate'+i+','+j),()=>{
      const tone=rnd(),loose=smooth(.02,-.34,m);
      if(rnd()>1-.8*loose-.14*smooth(-.3,-.9,m)||farMereUnder(x,z,.35)||farMereWayDistance(x,z)<.95)return;
      // The cell: a square cut back by the line half way to each neighbour, less the lead.
      const lead=.006+.035*tone*tone+.1*loose,way=farMereWalked(x,z),near=way<9.5;
      let cell=[[-1.7,-1.7],[1.7,-1.7],[1.7,1.7],[-1.7,1.7]];
      for(let q=-3;q<=3;q++)for(let p=-3;p<=3;p++){
        const o=(p||q)&&seedAt(i+p,j+q);
        if(!o)continue;
        const l=hypot(o[0]-x,o[1]-z);
        cell=clip(cell,(o[0]-x)/l,(o[1]-z)/l,l/2-lead);
      }
      // The biggest have cracked across.
      const pieces=[cell];
      if(cell.length>2&&max(...cell.map(a=>hypot(...a)))>.86&&rnd()<.6&&way<18){
        const a=rnd(0,TAU),h=rnd(-.2,.2),gap=.008+.05*loose*rnd();
        pieces.splice(0,1,clip(cell,cos(a),sin(a),h-gap),clip(cell,-cos(a),-sin(a),-h-gap));
      }
      for(const piece of pieces){
        const drift=[rnd(-.16,.16)*loose,rnd(-.16,.16)*loose],turn=rnd(-.4,.4)*loose,lift=rnd(),dip=rnd(),tip=rnd(0,TAU),bare=rnd();
        if(piece.length<3)continue;
        const c=middle(piece),step=near?(way<6?.27:.36):way<18?.7:4,edge=[];
        piece.forEach((a,k)=>{
          // Corners grind off where the plates are loose; the sides break along the warp.
          const b=piece[(k+1)%piece.length],l=hypot(b[0]-a[0],b[1]-a[1]),n=max(1,Math.round(l/step)),wear=(.05+.16*farHash(k+i,j))*(near?1:.5)*loose;
          for(let q=0;q<n;q++){
            const p=q?[mix(a[0],b[0],q/n),mix(a[1],b[1],q/n)]:[mix(a[0],c[0],wear),mix(a[1],c[1],wear)],w=warp(x+p[0],z+p[1]);
            edge.push([p[0]+w[0]-c[0],p[1]+w[1]-c[1]]);
          }
        });
        const P=edge.filter((a,k)=>hypot(a[0]-edge[(k+1)%edge.length][0],a[1]-edge[(k+1)%edge.length][1])>.06),X1=x+c[0]+drift[0],Z1=z+c[1]+drift[1];
        if(P.length<4)continue;
        const reach=max(...P.map(a=>hypot(...a)));
        if(reach<.16||abs(X1-bx)<.75+reach&&abs(Z1-bz)<2.25+reach)continue;
        // Adrift, one in six has been pushed down at one side until the water is over it.
        const awash=dip<.17&&loose>.8?.07:0,lean=(m>0?.014:.018)*rnd(.2,1)+awash,slope=lean/reach;
        const n=norm([cos(tip)*slope,1,sin(tip)*slope]),u=[cos(turn),0,sin(turn)],v=[-sin(turn),0,cos(turn)];
        const U=norm(sub(u,mul(n,dot(u,n)))),W=norm(sub(v,mul(n,dot(v,n))));
        const high=mix(.006+.02*lift,-.014+.045*lift*lift,loose);
        farMereFloe([X1,top+high,Z1],P,U,W,n,m>.1&&way>6||way>18?0:mix(.05,.07+.06*lift,loose),mul(heart,.72+.7*tone),rim,bare<.6?0:mix(.35,1,(bare-.6)/.4),near);
      }
    });
  }
  // Brash in the leads and off the edge of the ice, where one looks straight down at it.
  for(let i=0;i<1500;i++){
    const x=rnd(-109,-62),z=rnd(-113,-66),m=margin(x,z),r=rnd(.05,.17),k=floor(rnd(4,6)),t=rnd(0,TAU),tone=rnd(.7,1.5);
    if(m>-.12||m<-1||farMereWalked(x,z)>5||farMereUnder(x,z,.1)||farMereWayDistance(x,z)<.5||farHash(floor(x*.7),floor(z*.7))<.45)continue;
    if(abs(x-bx)<1&&abs(z-bz)<2.5)continue;
    // Chips rafted together don't all sit at the same waterline.
    const height=L+.008+.009*farHash(i,12);
    farMereFloe([x,height,z],Array.from({length:k},(_,j)=>{const a=t+j*TAU/k,q=r*(.7+.55*farHash(i,j));return [cos(a)*q,sin(a)*q]}),X,Z,Y,.03,mul(heart,tone),rim,0,false);
  }
}
// Where the wind has driven the floes back on the shelf they stand in broken heaps, slab
// upon slab. Kept below the knee, and off every way anyone walks.
function farMereRidges(margin,top){
  const heart=tint(0x31414d),white=tint(0xa8bdc8);
  let heaps=0;
  for(let i=0;i<2600&&heaps<22;i++){
    const x=rnd(-127,-61),z=rnd(-119,-57),size=rnd(.7,1.25),m=margin(x,z);
    if(m<0||m>.2||farMereDepth(x,z)<.4||farMereUnder(x,z,1.7)||farMereWayDistance(x,z)<2.2||farMereIsland(x,z)<2.5)continue;
    if(hypot(x-farMere.mooring.x,z-farMere.mooring.z)<4||farHash(floor(x/4),floor(z/4))<.35)continue;
    heaps++;
    // Along the edge, and out over the lake.
    const e=.4,out=norm([margin(x-e,z)-margin(x+e,z),0,margin(x,z-e)-margin(x,z+e)]),run=cross(out,Y),way=farMereWalked(x,z),slabs=floor(rnd(6,11)*(way>18?.6:1));
    for(let k=0;k<slabs;k++){
      const c=at(at([x,0,z],run,(k/(slabs-1)-.5)*2.6*size+rnd(-.2,.2)),out,rnd(-.4,.3)),r=rnd(.2,.46)*size;
      const pitch=rnd(.12,.95)*(k%3===1?-.6:1),n=norm(add(mul(Y,cos(pitch)),add(mul(out,-sin(pitch)),mul(run,rnd(-.3,.3)))));
      const u=norm(cross(n,out)),v=cross(n,u),sides=floor(rnd(5,8)),t=rnd(0,TAU);
      const P=Array.from({length:sides},(_,j)=>{const a=t+(j+rnd(-.35,.35))*TAU/sides,q=r*rnd(.6,1.25);return [cos(a)*q,sin(a)*q*.8]});
      c[1]=top+min(.17,r*abs(sin(pitch))*.62)+rnd(-.02,.03);
      const thick=rnd(.045,.085);
      farMereFloe(c,P,u,v,n,way>18?0:thick,mul(heart,rnd(.7,1.4)),white,k%3===0?.7:0,way<5);
    }
  }
}
// Weathered square nailheads on the plank over each stringer. A single top
// face suffices here, and stays aligned even on the twisted and split boards.
function farMereNail(p,u,v){
  const a=mul(u,.012),b=mul(v,.012),c=at(p,Y,.0233);
  face(sub(sub(c,a),b),sub(add(c,a),b),add(add(c,a),b),add(sub(c,a),b),Y,farMereTone.iron,IRON,.024,.024,p[0],p[2]);
}

// Slivers pulled out along the grain at the break. Taper in both
// width and thickness, keeping every splinter below the deck surface.
function farMereBreak(end,out,across,width){
  const grain=tint(0x846748),edge=norm(cross(Y,out));
  for(let j=0;j<5;j++){
    const t=farHash(end[0]*32,j),len=.031+.136*t;
    const root=at(end,across,width*(j-2)/5);
    const tip=at(at(root,out,len),Y,.011-.025*farHash(j,end[2]*41));
    for(const s of [-1,1]){
      const a=at(at(root,out,-.009),Y,s*.021),b=at(tip,Y,s*.001);
      const p=at(a,across,-width*.098),q=at(a,across,width*.098);
      face(p,at(b,across,-.004),at(b,across,.004),q,norm(add(mul(Y,s),mul(out,.17))),grain,WOOD,len,width*.196);
      const r=at(a,across,s*width*.098),n=mul(edge,s*Math.sign(dot(edge,across)));
      face(r,at(b,across,s*.004),at(at(b,across,s*.004),Y,-.002*s),at(r,Y,-.042*s),n,mul(grain,.74),WOOD,len,.042);
    }
  }
}

// Thin windrows settle in the lee of the rail and on the overhanging
// plank ends. Follow the cut of each board and keep the gaps clear.
function farMereEndSnow(end,inward,across,width,wood){
  const [x,,z]=end,s=farNoise(x*.79,z*.79)+.12*farHash(z*15,x*15)-.765;
  if(s<=.028)return;
  const P=[],H=[];
  for(const t of [-.49,-.22,.04,.26,.49]){
    const gust=farHash((x+t)*17,z*13),thaw=farHash(x*27,(z+t)*21);
    const reach=(.071+.56*s)*(.51+.79*gust),h=abs(t)===.49?0:(.004+s*.059)*(.4+.72*thaw);
    const p=at(end,across,t*width),depth=[0,h,0];
    P.push([.087*gust,.18+.26*thaw,1].map((k,i)=>at(at(p,inward,reach*k),Y,.0225+(depth[i]||-.003))));
    H.push(depth);
  }
  farMereSnowOn(P,H,wood,.014);
}

// A common seat for the marsh walk and jetty. Its shoulders meet the
// transverse bearers below and the highest of the warped boards above.
function farMereStringer(x0,z0,x1,z1){
  const h=farMere.deck-.104;
  beam([x0,h,z0],[x1,h,z1],.134,.07,farMereTone.dark);
}

// ---- The boardwalk: planks across two stringers, on pairs of piles every couple of
// metres, from the end of the meadow path round the north shore over the reed marsh to
// the jetty. Over the water a rail runs on the lake side, broken here and there; a few
// planks are gone or split.
function farMereBoardwalk(){
  const B=farMere.boardwalk,y=farMere.deck,L=farMere.level,T=farMereTone;
  let run=1.1,missed=false;
  const posts=[];
  // Fan each run gently into the next. A shared crosscut at every
  // bend keeps the inside corners from passing through one another.
  const cuts=B.map(([x,z],i)=>{
    if(i===B.length-1)return mul(Z,-1);
    const [u,v]=i?B[i-1]:[x,z],[a,b]=B[i+1];
    return norm([v-b,0,a-u]);
  });
  for(let k=1;k<B.length;k++){
    const [ax,az]=B[k-1],[bx,bz]=B[k],l=hypot(bx-ax,bz-az),d=[(bx-ax)/l,0,(bz-az)/l],n=[-d[2],0,d[0]];
    const count=Math.ceil((l+.3)/.225),last=k===B.length-1;
    // Use the board cuts on the stringers too. Each face ends at the
    // next one's exact start, down to the shoulder on the jetty.
    const a=[ax,y-.104,az],b=[last?farMere.jetty[1]-.185:bx,y-.104,bz];
    for(const side of [-.42,.42]){
      const point=(q,e,h)=>at(at(q?b:a,cuts[q?k:k-1],side+.035*e),Y,h*.067);
      const s=rnd(0,8),t=rnd(0,8);
      for(const f of [-1,1]){
        face(point(0,-1,f),point(1,-1,f),point(1,1,f),point(0,1,f),mul(Y,f),T.dark,WOOD,l,.07,s,t);
        const edge=norm(cross(sub(point(1,f,1),point(0,f,1)),Y));
        face(point(0,f,1),point(1,f,1),point(1,f,-1),point(0,f,-1),mul(edge,f),T.dark,WOOD,l,.134,s,t);
      }
      if(k===1)face(point(0,-1,-1),point(0,1,-1),point(0,1,1),point(0,-1,1),mul(d,-1),T.dark,END_GRAIN,.07,.134,s,t);
    }
    if(k===1)aside(farSeed('mere/threshold'),()=>{
      // The first bearer is half buried in the bank. Cap both
      // stringers with a sleeper so the approach has a proper riser.
      const sill=at(at(a,d,-.036),Y,-.032);
      block(sill,mul(n,1.347),mul(Y,.194),mul(d,.102),T.wood);
      for(const s of [-.42,.42]){
        const p=at(at(sill,n,s),d,-.05);
        tube(p,at(p,d,-.013),.022,.017,T.iron,IRON,6,true);
      }
    });
    const end=last?(ax-farMere.jetty[1]-.013)/(-d[0]):l,pitch=end/count;
    for(let i=0;i<count;i++){
      const t=(i+.5)*pitch,c=[ax+d[0]*t,y-.0225+rnd(-.006,.006),az+d[2]*t];
      const miss=rnd()<.03&&!missed&&k>1,broken=rnd()<.05,len=broken?rnd(.55,.85):1.28+rnd(-.04,.04);
      const off=broken?(rnd()<.5?-1:1)*(1.28-len)/2:rnd(-.03,.03),twist=rnd(-.014,.014),shade=rnd(.7,1.2);
      missed=miss;
      if(miss)continue;
      const skew=i===0||i===count-1?0:twist*.64;
      const u=norm(at(lerp(cuts[k-1],cuts[k],(i+.5)/count),d,skew)),v=d;
      block(at(c,u,off),mul(u,len),[0,.045,0],mul(v,pitch-.022),mul(T.wood,shade),WOOD);
      for(const s of [-1,1])if(!broken||s*off>0)
        farMereEndSnow(at(c,u,off+s*len*.5),mul(u,-s),v,pitch-.022,mul(T.wood,shade));
      if(broken){
        const out=mul(u,-Math.sign(off));
        farMereBreak(at(at(c,u,off),out,len*.5),out,v,pitch-.026);
      }
      for(const side of [-.42,.42])if(abs(side-off)<len/2-.03)farMereNail(at(c,u,side),u,v);
    }
    // Piles in pairs, with a bearer across under the stringers, braced where they stand in
    // the water.
    for(let s=run;s<l;s+=2.2){
      const c=[ax+d[0]*s,0,az+d[2]*s],depth=farMereDepth(c[0],c[2]);
      const pair=[-.5,.5].map(o=>{
        const p=at(c,n,o+rnd(-.03,.03)),g=farGround(p[0],p[2]),lean=[rnd(-.03,.03),0,rnd(-.03,.03)];
        tube([p[0],g-.35,p[2]],[p[0]+lean[0],y-.17,p[2]+lean[2]],rnd(.07,.09),rnd(.065,.08),T.pile,WOOD,7,true);
        return [p,g];
      });
      beam(at([c[0],y-.215,c[2]],n,-.62),at([c[0],y-.215,c[2]],n,.62),.1,.12,T.dark);
      if(depth>.15&&rnd()<.75){
        const [[p,gp],[q,gq]]=pair;
        beam([p[0],max(gp,L-.5),p[2]],[q[0],y-.3,q[2]],.04,.12,T.dark,WOOD,d);
      }
      if(depth>-.05)posts.push({p:at([c[0],y,c[2]],n,.62),k,water:depth});
    }
    run=(run-l)%2.2;
    while(run<0)run+=2.2;
  }
  // The rail on the lake side: posts at the piles, a top rail and a middle one between
  // posts on the same stretch, a span or two gone or hanging.
  for(let i=0;i<posts.length;i++){
    const {p}=posts[i],lean=[rnd(-.04,.04),0,rnd(-.04,.04)],top=[p[0]+lean[0],y+1,p[2]+lean[2]];
    if(rnd()<.08){box(p[0],y+.15,p[2],.085,.7,.085,T.grey);posts[i].top=null;continue}
    beam([p[0],y-.25,p[2]],top,.085,.085,T.grey);
    posts[i].top=top;
  }
  for(let i=1;i<posts.length;i++){
    const a=posts[i-1],b=posts[i],fate=rnd(),sag=rnd(.2,.7);
    if(!a.top||!b.top||hypot(a.p[0]-b.p[0],a.p[2]-b.p[2])>2.6)continue;
    if(fate<.1)continue;
    const joint=(post,h)=>lerp(at(post.p,Y,-.25),post.top,(h+.25)/1.25);
    if(fate<.2){
      // The top rail hangs from one post, its far end down on the ice.
      beam(a.top,[b.top[0],L+.08,b.top[2]],.07,.05,T.grey);
      continue;
    }
    beam(sub(a.top,[0,.03,0]),sub(b.top,[0,.03,0]),.06,.09,T.grey);
    farMereRailSnow(a.top,b.top,.046,.034,mul(T.grey,.7));
    // Black iron straps bind the uprights just under the rail.
    aside(farSeed('mere/strap'),()=>{
      const run=norm(sub(b.top,a.top)),inward=cross(Y,run),p=joint(a,.884);
      block(p,mul(run,.089),mul(inward,.096),mul(Y,.047),T.iron,IRON);
      tube(at(p,inward,.043),at(p,inward,.061),.017,.013,T.grey,IRON,6,true);
    });
    if(i%4===1)aside(farSeed('mere/tie'+i),()=>farMereRibbons(a.top,b.top));
    if(fate>.3)beam(joint(a,.52),joint(b,.52-(fate<.38?sag:0)),.05,.07,T.grey);
  }
  // Where the path meets the boardwalk: a mooring post with a coil of rope hung on it.
  const [sx,sz]=B[0],g=farGround(sx-.2,sz+1.05);
  tube([sx-.2,g-.3,sz+1.05],[sx-.2,g+1.05,sz+1.05],.11,.095,T.pile,WOOD,8,true);
  // The turns hang down the face of the post from a peg, each a little slacker than the last.
  aside(farSeed('mere/rope coil'),()=>{
    for(let i=0;i<5;i++){
      const w=rnd(.075,.115),drop=rnd(.42,.56),d=sz+.925-i*.024,lean=rnd(-.03,.03);
      farMoulding(Array.from({length:17},(_,k)=>{
        const a=k*TAU/16,c=(1-cos(a))/2;
        return [sx-.2+sin(a)*w*(.62+.75*c)+lean*c,g+.861-drop*c**.9,d+.012*sin(a*2+i)-.018*c];
      }),.0125,mul(T.rope,rnd(1,1.48)),CLOTH,5);
    }
    // The end of it is passed round the turns to hold them.
    for(let k=0;k<3;k++)farMereRing([sx-.2,g+.742-k*.026,sz+.872],.077,.0125,T.rope,CLOTH,9,[0,rnd(-.2,.2)]);
  });
  aside(farSeed('mere/rope peg'),()=>{
    tube([sx-.2,g+.819,sz+.962],[sx-.2,g+.837,sz+.781],.03,.032,T.dark,WOOD,7,true);
    tube([sx-.2,g+.835,sz+.795],[sx-.2,g+.85,sz+.768],.036,.03,T.pile,WOOD,8,true);
    // An inlaid rose, the first glimpse of the boathouse emblem.
    const cap=[sx-.2,g+1.06,sz+1.05],gilt=tint(0xb49155);
    lathe(cap,[[.09,-.116],[.106,-.106],[.106,-.019],[.096,0],[0,0]],8,T.iron);
    lathe(cap,[[.104,-.079],[.108,-.076],[.108,-.057],[.104,-.054]],8,gilt,BRASS);
    lathe(cap,[[.081,-.001],[.081,.004],[.074,.004],[.074,-.001]],16,gilt,BRASS);
    farMereCompassRose((a,r,h)=>at(at(cap,dir(a),r*.19),Y,.001+h*.076),Y,gilt,tint(0x8e5733));
  });
  farPillar(sx-.2,sz+1.05,.12);
}

// ---- The jetty along the boathouse's east wall and out into the deep water, where the
// rowboat is tied up and a lamp stands at the end, with a bench to sit and look at the
// island against the moon.
function farMereJetty(){
  const [x0,x1,z0,z1]=farMere.jetty,y=farMere.deck,L=farMere.level,T=farMereTone,cx=(x0+x1)/2,W=x1-x0;
  const wallZ=farMere.boathouse[1]-4.2;
  let missed=false;
  for(let z=z0-.11;z>z1;z-=.215){
    const miss=rnd()<.02&&!missed&&z<wallZ,len=W+rnd(-.05,.05),shade=rnd(.7,1.2),tw=rnd(-.02,.02);
    missed=miss;
    if(miss)continue;
    const c=[cx+rnd(-.03,.03),y-.0225+rnd(-.005,.005),z],u=dir(tw*.31),v=cross(u,Y);
    const edge=abs(z-farMere.boardwalk.at(-1)[1])<.87;
    const cut=edge?(x1-c[0])/u[0]-len/2:0;
    block(at(c,u,cut/2),mul(u,len+cut),[0,.045,0],mul(v,.2),mul(T.wood,shade),WOOD);
    for(const side of [-1,1]){
      farMereNail(at(c,u,side*(W/2-.22)),u,v);
      if(z<wallZ-1)farMereEndSnow(at(c,u,side*len*.5),mul(u,-side),v,.2,mul(T.wood,shade));
    }
  }
  for(const x of [x0+.22,cx,x1-.22])farMereStringer(x,z0,x,z1);
  // Piles at both edges, braced across in the deep water, some standing up through the
  // deck as bollards.
  const fenders=[];
  for(let z=z0-.15,i=0;z>z1-.1;z-=2,i++){
    const zz=max(z,z1+.12);
    for(const x of [x0+.07,x1-.07]){
      if(x<cx&&zz>wallZ-.2)continue;
      const g=farGround(x,zz),bollard=x>cx&&(i===3||i===6||i===9);
      const head=[x+rnd(-.03,.03),bollard?y+.55:y-.17,zz+rnd(-.03,.03)];
      tube([x,g-.4,zz],head,.09,bollard?.085:.075,T.pile,WOOD,8,true);
      if(x<cx&&i>=4&&i<=8)fenders.push(head);
      if(bollard)aside(farSeed('mere/bollard'+i),()=>{
        lathe(at(head,Y,-.162),[[.08,0],[.096,.018],[.096,.063],[.08,.076]],8,T.iron);
        for(let j=0;j<3;j++)farMereRing(at(head,Y,-.21-j*.028),.098,.015,T.rope,CLOTH,8);
      });
      if(bollard)farPillar(x,zz,.1);
    }
    beam([x0-.05,y-.215,zz],[x1+.05,y-.215,zz],.1,.12,T.dark);
    if(farMereDepth(cx,zz)>.5){
      const g=farGround(cx,zz);
      beam([x0+.07,max(g,L-1.6),zz],[x1-.07,y-.3,zz],.04,.12,T.dark,WOOD,Z);
    }
  }
  aside(farSeed('mere/jetty ice'),()=>{
    // Ice clasps each pile where it goes into the open water, and hangs in teeth from the
    // edges of the deck.
    for(let z=z0-.15;z>z1-.1;z-=2)for(const x of [x0+.07,x1-.07]){
      const zz=max(z,z1+.12);
      if(farMereDepth(x,zz)>farMereIceLimit(x,zz)&&!(x<cx&&zz>wallZ-.2))farMereCollar(x,zz,.17,L+.025,7);
    }
    for(let z=wallZ-.3;z>z1;z-=rnd(.05,.5)){
      const x=rnd()<.5?x0+.05:x1-.05;
      tube([x,y-.03,z],[x,y-.06-rnd(.03,.34)*rnd(.5,1),z+rnd(-.01,.01)],rnd(.012,.024),0,T.ice,ICE,4);
    }
  });
  {
    // A drift against the boathouse wall, clear of its side door.
    const P=[],H=[],z2=farMere.boathouse[1],n=26;
    for(let i=0;i<=n;i++){
      const z=mix(z0-.15,wallZ+.1,i/n),d=smooth(.55,1,abs(z-z2-2.05)),t=i%n?.13*d*(1.5*farFbm(z*.6,4.2,2)-.18):0,w=.16+.4*farNoise(z*.9,7.7);
      P.push([[0,1],[.16,.8],[.45,.42],[.85,.16],[1,0]].map(([o,h])=>[x0+.02+o*w,y+t*h+(h?.004:-.01),z]));
      H.push(t>.012?[t,t*.8,t*.5,t*.3,0]:[0,0,0,0,0]);
    }
    farMereSnowOn(P,H,tint(0x34312e),.016);
  }
  // Iron cleats on the east edge for the boat's lines.
  for(const z of [-70.4,-74.7]){
    box(x1-.1,y+.028,z,.06,.072,.204,T.iron,IRON);
    box(x1-.1,y+.074,z,.05,.03,.42,T.iron,IRON);
    aside(farSeed('mere/cleat/'+z),()=>{
      box(x1-.1,y+.001,z,.134,.021,.346,T.iron,IRON);
      for(const s of [-1,1])tube([x1-.1,y+.008,z+.14*s],[x1-.1,y+.023,z+.14*s],.021,.018,T.grey,IRON,6,true);
      const loop=Array.from({length:17},(_,k)=>{
        const a=k*TAU/16;
        return [x1-.1+.046*sin(2*a),y+.037+.071*cos(a)**4,z+.168*sin(a)];
      });
      farMoulding(loop,.012,T.rope,CLOTH,4);
    });
  }
  aside(farSeed('mere/fenders'),()=>farMereFenders(fenders));
  // A ladder down into the water at the end.
  const lx=x0+.464;
  for(const o of [-.22,.22])beam([lx+o,y+.5,z1+.02],[lx+o,L-1.2,z1-.06],.05,.06,T.dark);
  for(let k=0;k<6;k++){const yy=y-.15-k*.3,zz=z1+.02-.08*k/6;beam([lx-.24,yy,zz],[lx+.24,yy,zz],.035,.05,T.grey)}
  aside(farSeed('mere/ladder'),()=>{
    // The uprights return over the lip and bolt into the bearer.
    for(const s of [-1,1]){
      const x=lx+s*.22;
      const rail=Array.from({length:10},(_,i)=>{
        const a=i*PI/9;
        return [x,y+.491+.128*sin(a),z1+.148-.128*cos(a)];
      });
      farMoulding(rail,.031,T.iron,IRON,6);
      tube(rail.at(-1),[x,y-.175,z1+.276],.031,.031,T.iron,IRON,6);
      lathe([x,y-.004,z1+.276],[[.078,0],[.078,.018],[.044,.037]],8,T.iron);
    }
  });
  // The bench, facing the island and the moon.
  // It stands on the west side, back from the end, so the way past it to the lamp stays clear.
  const bz=z1+2.1,bx=x0+.8,turn=.3;
  const along=[cos(turn),0,sin(turn)],across=[-sin(turn),0,cos(turn)];
  for(const o of [-.48,.48]){
    const p=at([bx,y+.22,bz],along,o);
    block(p,[0,.44,0],mul(along,.07),mul(across,.36),T.dark);
  }
  block(at([bx,y+.46,bz],across,0),mul(along,1.25),[0,.05,0],mul(across,.34),T.grey);
  block(at([bx,y+.82,bz],across,.2),mul(along,1.25),[0,.18,0],mul(across,.04),T.grey);
  for(const o of [-.48,.48])beam(at([bx,y+.44,bz],along,o),at(at([bx,y+.92,bz],along,o),across,.21),.05,.05,T.dark);
  aside(farSeed('mere/shawl'),()=>{
    // A shawl left over the back of the bench. It is gathered where it crosses the rail,
    // spreads and dips to one corner behind, and is crumpled on the seat in front.
    const silk=tint(0x571d29),gold=tint(0x8f6d42),front=mul(across,-1),n=16;
    const seat=(x,h,z)=>at(at([bx,y+h,bz],along,x),across,z);
    const rows=[[.4,0,.243,.021],[.35,.45,.246,.016],[.29,.992,.24,.007],[.27,1,.2,.005],[.29,.992,.16,.007],[.33,.5,.153,.016],
      [.37,.12,.14,.014],[.41,0,.07,.01],[.44,0,-.05,.012],[.45,0,-.174,.006],[.46,-.1,-.188,.008],[.48,-1,-.192,.016]];
    const P=Array.from({length:n+1},(_,i)=>{
      const u=i/n;
      return rows.map(([w,h,z,fold],j)=>{
        const f=fold*(cos(u*TAU*3.4+j*.23)+.5*cos(u*TAU*5.7+1.3-j*.31)),x=.2+(u-.5)*w+.035*sin(j*.8);
        if(j<4)return seat(x,mix(.47+.13*sin(u*2.6+.5)-.07*u,.926+.009*sin(u*9),h),z+f);
        if(j<7)return seat(x,mix(.51,.926+.009*sin(u*9),h),z-f);
        if(j<10)return seat(x,.4856+fold*.91+f*.58,z);
        return seat(x,h>-.5?.468:.33+.05*sin(u*4.1),z-fold-f);
      });
    });
    farMereGrid(P,(i,j,p,m)=>V(p,m,i/n,j/11,silk,BROCADE));
    for(const j of [0,11])for(let i=0;i<=n;i++){
      const hem=P[i][j];
      tube(hem,at(at(hem,Y,-rnd(.028,.055)),along,rnd(-.012,.012)),.004,.0015,gold,CLOTH,3);
    }
    // The tenoned stretcher and the heads of its wooden pins.
    block(seat(0,.191,0),mul(along,.994),mul(Y,.074),mul(across,.06),T.wood);
    block(seat(0,.416,-.145),mul(along,1.211),mul(Y,.042),mul(across,.046),T.wood);
    for(const x of [-.48,.48]){
      for(const h of [.776,.865]){
        const p=seat(x,h,.18);
        tube(p,at(p,front,.012),.014,.011,T.iron,IRON,5,true);
      }
      tube(seat(x,.191,-.164),seat(x,.191,-.187),.018,.014,T.grey,WOOD,6,true);
    }
  });
  const ends=[-.596,.596].map(d=>at([bx,y,bz],along,d));
  farWall(ends[0][0],ends[0][2],ends[1][0],ends[1][2],.382,y,y+.93);
  // The lamp at the end: a post with an arm out over the water and a lantern hung from it.
  const px=x1-.14,pz=z1+.14;
  tube([px,y-.6,pz],[px,y+3.15,pz],.075,.06,T.dark,WOOD,8,true);
  beam([px,y+2.95,pz],[px+.85,y+2.95,pz-.35],.07,.07,T.dark);
  beam([px,y+2.45,pz],[px+.55,y+2.95,pz-.23],.05,.05,T.dark);
  wire([[px+.8,y+2.92,pz-.33],[px+.8,y+2.875,pz-.33]],.008,T.iron,IRON);
  const lamp=[px+.8,y+2.5,pz-.33];
  farMereLantern(lamp,1.6,1.1);
  aside(farSeed('mere/jetty'),()=>{
    // A tarnished ferrule and rope lashings on the post, a low swag of
    // slack hemp with its end caught in the last bollard's turns.
    const brass=tint(0xb58d59);
    lathe([px,y+3.11,pz],[[.056,0],[.083,.019],[.083,.062],[.064,.088],[.067,.13],[0,.24]],8,brass,BRASS);
    for(let k=0;k<4;k++)farMereRing([px,y+.37+k*.03,pz],.082,.016,T.rope,CLOTH,9);
    const bollard=[x1-.07,y+.39,z0-18.15];
    for(let k=0;k<3;k++)farMereRing(at(bollard,Y,-k*.032),.094,.016,T.rope,CLOTH,9);
    const sling=Array.from({length:9},(_,i)=>{
      const t=i/8;
      return add(lerp(bollard,[px,y+.4,pz],t),[.08,-t*(1-t)*.93,0]);
    });
    farMoulding(sling,.015,T.rope,CLOTH,5);
  });
  farMere.lights.push(farLight(lamp,[6,3.2,1.4],15));
  farPillar(px,pz,.1);
}

// Short mooring posts, rope and cork floats along the deep-water
// edge. Anchor each to the joint under the boards, clear of the deck.
function farMereFenders(heads){
  const T=farMereTone,brass=tint(0x946e43),fibre=tint(0x867455);
  let last;
  heads.forEach((head,i)=>{
    const foot=at(head,X,-.264),top=at(foot,Y,rnd(.802,1.054));
    beam(at(foot,X,-.051),head,.115,.104,T.dark);
    beam(at(foot,Y,-.312),at(head,Y,-.04),.073,.073,T.grey);
    tube(at(foot,Y,-.694),top,.084,.068,T.pile,WOOD,8,true);
    const tie=at(top,Y,-.146);
    lathe(at(top,Y,-.085),[[.071,0],[.084,.012],[.082,.079],[.062,.098],[0,.107]],8,T.iron);
    tube(at(top,Y,-.054),at(top,Y,-.031),.085,.085,brass,BRASS,8);
    for(const h of [-.03,.01,.05])farMereRing(at(tie,Y,h),.081,.018,fibre,CLOTH,8);
    if(last){
      const sag=rnd(.178,.311),line=Array.from({length:9},(_,k)=>{
        const t=k/8;
        return add(lerp(last,tie,t),[-.071,-sag*4*t*(1-t),0]);
      });
      farMoulding(line,.022,fibre,CLOTH,6);
      if(i!==3)for(let k=1;k<=3;k++){
        const root=line[k*2],float=at(root,Y,-rnd(.112,.194));
        tube(root,float,.009,.009,T.rope,CLOTH,4);
        lathe(at(float,Y,-.159),[[0,0],[.045,.006],[.056,.03],[.056,.128],[.043,.152],[0,.158]],7,
          mul(k===2?tint(0x4e2b25):tint(0x67583f),.8+.4*farHash(i,k)),CLOTH);
      }
    }
    if(i%2===1){
      const p=at(foot,X,-.141);
      farMoulding([tie,at(at(tie,X,-.094),Y,-.035),at(p,Y,.093)],.018,T.rope,CLOTH,4);
      lathe(at(p,Y,-.373),[[.012,0],[.07,.05],[.088,.13],[.086,.33],[.062,.401],[.016,.473]],7,T.rope,CLOTH);
      for(const h of [-.265,-.134,-.054])tube(at(p,Y,h),at(p,Y,h+.026),.096,.094,fibre,CLOTH,7);
    }
    last=tie;
  });
}

// The eight-point rose of the gable, the compass and the ferry bell.
// Each ray folds down either side to catch the light from the lamp.
function farMereCompassRose(point,front,light,dark){
  const ridge=point(0,0,.089);
  for(let i=0;i<8;i++){
    const a=i*PI/4,tip=point(a,i%2?.255:.371,.011);
    for(const side of [-1,1]){
      const heel=point(a+PI/8*side,.126,.018),n=norm(cross(sub(heel,ridge),sub(tip,ridge)));
      const outward=dot(n,front)>0,N=outward?n:mul(n,-1);
      for(const p of outward?[ridge,heel,tip]:[ridge,tip,heel])V(p,N,p[0],p[1],side>0?light:dark,BRASS);
      // Fold each edge back to the timber or the face of the dial.
      const edge=norm(cross(sub(tip,heel),front));
      face(heel,tip,point(a,i%2?.255:.371,-.017),point(a+PI/8*side,.126,-.017),outward?edge:mul(edge,-1),dark,BRASS,.21,.012);
    }
  }
}

// An open compass box, its needle pointing out across the water
// to the widow tree. The hinged lid leans back under the tool rack.
function farMereCompass(base){
  const T=farMereTone,brass=tint(0xb98d4c),oak=tint(0x583926),blue=tint(0x253b44);
  const axis=norm([0,1,.272]),front=cross(axis,X);
  const lid=(x,h,d=0)=>at(at(add(base,[x,.078,.153]),axis,h),front,d);
  box(...at(base,Y,.039),.366,.078,.334,oak);
  block(lid(0,.166),mul(X,.366),mul(axis,.333),mul(front,.033),oak);
  face(lid(-.153,.03,.017),lid(.153,.03,.017),lid(.153,.298,.017),lid(-.153,.298,.017),front,tint(0x662029),BROCADE);
  for(const s of [-1,1]){
    const centre=add(base,[s*.111,.078,.16]);
    tube(at(centre,X,-.029),at(centre,X,.029),.012,.012,brass,BRASS,6,true);
    for(const h of [.016,.315]){
      const pin=lid(.16*s,h,.015);
      tube(pin,at(pin,front,.008),.009,.006,brass,BRASS,5,true);
    }
  }
  box(...add(base,[0,.055,-.169]),.051,.048,.008,brass,BRASS);
  tube(add(base,[0,.052,-.17]),add(base,[0,.052,-.187]),.009,.006,T.iron,IRON,6,true);
  farMereCompassRose((a,r,d)=>lid(.286*r*sin(a),.164+.286*r*cos(a),.018+.18*d),front,brass,tint(0x7b4f2c));
  // Raised bezel, ivory dial, index marks and a pivot just proud of the needle.
  lathe(base,[[.143,.076],[.137,.089],[.137,.101],[.124,.108],[.123,.089]],16,brass,BRASS);
  lathe(base,[[.124,.094],[0,.094]],16,tint(0xe9d6a9),CLOTH);
  const p=(x,z,h)=>add(base,[x,h,z]);
  for(let i=0;i<16;i++){
    const a=i*TAU/16,w=i%2?.0016:.003;
    const q=(t,r)=>p(sin(a)*r+cos(a)*t*w,cos(a)*r-sin(a)*t*w,.095);
    const start=i%2?.108:.101;
    face(q(-1,start),q(1,start),q(1,.118),q(-1,.118),Y,T.iron,IRON);
  }
  farMereCompassRose((a,r,d)=>p(.255*r*sin(a),.255*r*cos(a),.095+.076*d),Y,blue,brass);
  const toward=norm([farMere.island[0]-.5-base[0],0,farMere.island[1]+.6-base[2]]),across=cross(Y,toward);
  for(const s of [-1,1]){
    const o=at(base,Y,.109),tip=at(o,toward,s*.114);
    for(const q of [at(o,across,-.013*s),tip,at(o,across,.013*s)])V(q,Y,q[0],q[2],s>0?tint(0xb92020):blue,IRON);
  }
  lathe(base,[[.012,.101],[.012,.112],[.008,.118],[0,.118]],8,brass,BRASS);
}

// A copper oiler on a rolled brass foot. The spout and the handle
// turn away from one another, silhouetted against the north window.
function farMereOiler(base){
  const p=(x,y)=>add(base,[x,y,0]),copper=tint(0x804c2c),brass=tint(0xa87d47);
  lathe(base,[[.062,0],[.069,.091],[.056,.111],[.022,.144]],10,copper,BRASS);
  lathe(base,[[.067,0],[.067,.012],[.062,.016]],10,brass,BRASS);
  lathe(base,[[.029,.137],[.029,.156],[.014,.16]],8,brass,BRASS);
  const elbow=p(-.048,.229),tip=p(-.163,.276);
  tube(p(0,.152),elbow,.016,.009,brass,BRASS,7);
  tube(elbow,tip,.01,.006,brass,BRASS,7);
  tube(lerp(elbow,tip,-.061),lerp(elbow,tip,.087),.014,.013,copper,BRASS,7,true);
  tube(lerp(elbow,tip,.87),tip,.008,.009,farMereTone.iron,IRON,6);
  const handle=[p(.052,.108),p(.079,.131),p(.107,.138),p(.127,.129),p(.134,.106),p(.126,.074),p(.103,.049),p(.058,.032)];
  roomPipe(handle,.009,brass,BRASS,6);
  skip(8);
}

// A closed hoop seen at arm's length. Each section shares a ring
// with its neighbour, so no wedge opens up around the outside.
function farMereHoop(o,u,v,r,thick,count,sides,m,tone,ry=r){
  const axis=norm(cross(u,v));
  const section=i=>{
    const a=i*TAU/count,centre=at(at(o,u,r*cos(a)),v,ry*sin(a));
    // On an oval link or pitched coil the tube follows the tangent,
    // rather than pointing back at the centre of the loop.
    const tangent=at(mul(v,ry*cos(a)),u,-r*sin(a)),radial=norm(cross(tangent,axis));
    return Array.from({length:sides+1},(_,j)=>{
      const b=j*TAU/sides,n=at(mul(radial,cos(b)),axis,sin(b));
      return [at(centre,n,thick),n,r*a,thick*b];
    });
  };
  let left=section(0);
  for(let i=1;i<=count;i++){
    const right=section(i),col=tone(i);
    for(let j=1;j<=sides;j++){
      for(const q of [left[j-1],right[j-1],right[j],left[j-1],right[j],left[j]])
        V(...q,col,m);
    }
    left=right;
  }
}

// ---- The boathouse on the north-west shore, its south half standing over the water on
// piles: board-and-batten walls, a slate roof with a few slates gone, a water door onto the
// lake with one leaf swung out and the other hanging from a single hinge, a side door from
// the jetty, a lantern lit over the water door and another inside over the bench.
function farMereBoathouse(){
  const [cx,cz]=farMere.boathouse,F=farMere.deck,L=farMere.level,T=farMereTone;
  const HW=2.6,HL=4.2,E=F+2.45,slope=Math.tan(.66),R=E+HW*slope,run=(HW+.36)/cos(.66);
  const P=(u,y,w)=>[cx+u,y,cz+w],Q=(u,w)=>[cx+u,cz+w];
  const foot=(u,w)=>max(L+.24,farGround(cx+u,cz+w)-.08),roofAt=u=>R-abs(u)*slope;
  // Walls: where each starts, which way it runs, its length, which way it faces, and its
  // openings [from, to, bottom, top] along it.
  const walls=[
    {o:[-HW,HL],t:[1,0],len:2*HW,n:[0,1],holes:[[1.72,2.62,F+1.08,F+1.72]],gable:true},
    {o:[-HW,-HL],t:[1,0],len:2*HW,n:[0,-1],holes:[[HW-1.6,HW+1.6,-99,F+2.2]],gable:true},
    {o:[HW,-HL],t:[0,1],len:2*HL,n:[1,0],holes:[[HL+1.6,HL+2.5,F,F+1.98]]},
    {o:[-HW,-HL],t:[0,1],len:2*HL,n:[-1,0],holes:[[HL-1.75,HL-.95,F+1.12,F+1.66]]}
  ];
  for(const wl of walls){
    const count=Math.ceil(wl.len/.258),uv=s=>[wl.o[0]+wl.t[0]*s,wl.o[1]+wl.t[1]*s];
    const cut=(spans,s)=>{
      for(const [h0,h1,y0,y1] of wl.holes)if(s>h0&&s<h1)
        spans=spans.flatMap(([p,q])=>[[p,min(q,y0)],[max(p,y1),q]]).filter(([p,q])=>q-p>.02);
      return spans;
    };
    // Return the nearest joints to the jambs. Keep the original centre
    // samples for weathering and cuts so the seed sequence is unchanged.
    const pitch=wl.len/count,joints=Array.from({length:count+1},(_,i)=>i*pitch);
    // At a corner the side boards stop against the full-width gable.
    if(!wl.gable){joints[0]=.024;joints[count]=wl.len-.024}
    for(const [from,to] of wl.holes)for(const d of [from,to])joints[Math.round(d/pitch)]=d;
    const gable=(x,lip)=>max(E+.012,roofAt(x)-lip);
    for(let i=0;i<count;i++){
      const s0=joints[i]+.004,s1=joints[i+1]-.004,sm=(i+.5)*pitch,a=uv(s0),b=uv(s1),m=uv(sm);
      const col=mul(T.wood,rnd(.72,1.18)),gone=rnd()<.04&&wl.n[1]<=0,top=gone?F+rnd(.5,1.5):E;
      for(const [p,q] of cut([[foot(m[0],m[1]),top]],sm))farMereSlab(Q(...a),Q(...b),p,p,q,q,wl.n,.028,col);
      if(wl.gable&&!gone)farMereSlab(Q(...a),Q(...b),E,E,gable(a[0],.03),gable(b[0],.03),wl.n,.028,col);
      // A batten over each seam.
      if(i===count-1)continue;
      const s=joints[i+1],c0=uv(s-.03),c1=uv(s+.03),o=[wl.n[0]*.024,wl.n[1]*.024];
      const A=Q(c0[0]+o[0],c0[1]+o[1]),Bq=Q(c1[0]+o[0],c1[1]+o[1]),bc=mul(T.grey,rnd(.7,1.1));
      for(const [p,q] of cut([[foot(...uv(s))+.05,E-.02]],(i+1)*pitch))farMereSlab(A,Bq,p,p,q,q,wl.n,.024,bc,WOOD,true);
      if(wl.gable)farMereSlab(A,Bq,E,E,gable(c0[0],.06),gable(c1[0],.06),wl.n,.024,bc,WOOD,true);
    }
  }
  // The frame inside: corner posts, studs, plates along the tops of the walls and a rail
  // halfway up, and the tie beams across under the roof.
  // The end grain of posts and studs falls just below the cladding.
  const postFoot=(u,w)=>foot(u,w)-.019;
  for(const [u,w] of [[-HW,-HL],[HW,-HL],[HW,HL],[-HW,HL]]){
    const p=[u-Math.sign(u)*.08,w-Math.sign(w)*.08];
    beam(P(p[0],postFoot(u,w),p[1]),P(p[0],E-.12,p[1]),.14,.14,T.dark);
  }
  for(const w of [-2.1,0,2.1])for(const u of [-HW+.07,HW-.07])if(!(u>0&&w===2.1))beam(P(u,postFoot(u,w),w),P(u,E-.12,w),.09,.11,T.dark);
  for(const u of [-1.2,1.2])beam(P(u,F,HL-.06),P(u,E-.12,HL-.06),.09,.11,T.dark);
  for(const [a,b] of [[[-HW,-HL],[HW,-HL]],[[HW,-HL],[HW,HL]],[[HW,HL],[-HW,HL]],[[-HW,HL],[-HW,-HL]]]){
    const inset=(p,q)=>[p[0]-Math.sign(p[0])*.08,p[1]-Math.sign(p[1])*.08];
    const A=inset(a),Bq=inset(b);
    if(a[1]===b[1]){
      A[0]-=Math.sign(A[0])*.05;
      Bq[0]-=Math.sign(Bq[0])*.05;
    }
    beam(P(A[0],E-.06,A[1]),P(Bq[0],E-.06,Bq[1]),.12,.1,T.dark);
    if(a[0]===HW&&b[0]===HW){
      // The midrail on the jetty side stops at the two doorposts.
      const gap=w=>(w-A[1])/(Bq[1]-A[1]);
      board(P(A[0],F+1.05,A[1]),P(Bq[0],F+1.05,Bq[1]),mul(Y,.08),mul(X,.06),T.dark,[[gap(1.6),gap(2.5)]]);
    }else if(a[1]!==-HL||b[1]!==-HL)beam(P(A[0],F+1.05,A[1]),P(Bq[0],F+1.05,Bq[1]),.08,.06,T.dark);
  }
  for(const w of [-3.1,-1.05,1.05,3.1])beam(P(-HW+.047,E-.12,w),P(HW-.047,E-.12,w),.16,.1,T.dark);
  // A tarred sill closes the gap below the cladding on the bank.
  // Leave the piles and the water clear at the open end of the slip.
  aside(farSeed('mere/sill'),()=>{
    beam(P(-HW+.036,F-.287,-.1),P(-HW+.036,F-.287,HL),.252,.091,T.pile);
    beam(P(-HW+.084,F-.287,HL-.036),P(HW,F-.287,HL-.036),.252,.091,T.pile);
  });
  // The roof: rafters to a ridge, boards over them, slates over the boards with a hole torn
  // in the west side near the north end, a ridge of round tiles, barge boards, and icicles.
  const hole=([s,w])=>s>.3&&s<.62&&w>1.5&&w<2.9;
  // How deep the snow lies d metres up from the eave: nearly the whole of the side the wind
  // leaves alone, slid off in tongues toward the eave, and rags of it on the other, gone
  // round the warm flue and over the hole. Below zero is bare.
  const deep=(side,d,w)=>{
    const lie=farFbm(d*.5+side*7,w*.46+2,3)*1.3+.22*farNoise(d*2.1+3,w*1.7-side*4)-(side<0?.62:.56)+.3*smooth(0,run*.75,d);
    const melt=side>0?1.1*(hypot(d-(HW+.36-2.05)/cos(.66),w-HL+.75)-.42):max(.3*run-.12-d,d-.62*run-.04,1.42-w,w-2.98);
    return min(lie,melt,.7*(HL+.3-abs(w)),1.6*(run-.03-d),.34);
  };
  for(const side of [-1,1]){
    const eave=[side*(HW+.36),E-.36*slope],dirS=[-side*cos(.66),sin(.66)],nrm=[side*sin(.66),cos(.66)];
    const onRoof=(s,w,h)=>P(eave[0]+dirS[0]*s*run+nrm[0]*h,eave[1]+dirS[1]*s*run+nrm[1]*h,w);
    // Plumb cuts at the ridge. The rafters tuck into the ridge pole,
    // while the two verge boards meet on the centreline.
    const rafter=(t,w,h,width,depth,col)=>{
      const end=onRoof(t,w,h),x=t<0?0:.029*side,peak=P(x,roofAt(x)+h/cos(.66),w);
      block(lerp(end,peak,.5),sub(peak,end),mul(Y,depth/cos(.66)),mul(Z,width),col,WOOD);
    };
    for(let w=-HL-.2;w<=HL+.21;w+=.6)rafter(0,w,-.08,.054,.12,T.dark);
    // Boards, in three lengths round the hole on the west side.
    const boards=(s0,s1,w0,w1)=>block(at(onRoof((s0+s1)/2,(w0+w1)/2,0),Y,-.0125/cos(.66)),
      [0,0,w1-w0],sub(onRoof(s1,0,0),onRoof(s0,0,0)),mul(Y,.025/cos(.66)),mul(T.dark,.9));
    const verge=HL+.287;
    if(side<0){boards(0,1,-verge,1.5);boards(0,1,2.9,verge);boards(0,.3,1.5,2.9);boards(.62,1,1.5,2.9)}
    else boards(0,1,-verge,verge);
    // Slates in rows from the eave up, each row lapping the one below, broken joints.
    const rows=Math.floor(run/.2);
    for(let r=0;r<rows;r++){
      const s0=r*.2/run,s1=min(1,(r*.2+.42)/run),stag=r%2*.15;
      for(let w=-HL-.3+stag;w<HL+.3;w+=.3){
        const w0=max(-HL-.3,w),w1=min(HL+.3,w+.285),drop=rnd()<.04?rnd(.05,.15)/run:0,turn=rnd(-.03,.03);
        if(side<0&&hole([s0,w0]))continue;
        if(rnd()<.012)continue;
        const a=onRoof(s0-drop,w0,.04),b=onRoof(s0-drop,w1+turn,.04),c=onRoof(s1-drop,w1,.025),d=onRoof(s1-drop,w0+turn,.025);
        const col=mul(T.slate,rnd(.75,1.25)),n3=norm([nrm[0],nrm[1],0]);
        // None under full snow, where nobody will ever see them.
        if([s0,s1].every(q=>[w0,w1].every(v=>deep(side,q*run,v)>.22))){skip(2);continue}
        face(a,b,c,d,n3,col,SLATE,w1-w0,(s1-s0)*run,rnd(0,9),rnd(0,9));
        face(sub(a,mul(n3,.014)),sub(b,mul(n3,.014)),b,a,norm([-dirS[0],-dirS[1],0]),mul(col,.7),SLATE,w1-w0,.014);
      }
    }
    farMereSheet(-.03,run,-HL-.33,HL+.33,.3,(d,w)=>deep(side,d,w),(d,w)=>{
      const e=.15,high=(p,q)=>.03+.24*max(-.03,deep(side,p,q)),down=[side*cos(.66),-sin(.66),0],up=[...nrm,0];
      const n=at(at(up,down,(high(d+e,w)-high(d-e,w))/(2*e)),Z,(high(d,w-e)-high(d,w+e))/(2*e));
      return [onRoof(d/run,w,high(d,w)),n,mul(T.slate,.8),smooth(0,.2,deep(side,d,w)),0];
    },SNOW);
    // The barge boards along both gables, and a fascia board along the eave.
    for(const w of [-HL-.32,HL+.32]){
      rafter(-.01,w,-.026,.066,.177,T.grey);
      // Worn oxblood trim and a raised bead along the lower edge.
      aside(farSeed('mere/verge'),()=>{
        const lip=w+Math.sign(w)*.039;
        rafter(-.008,lip,-.048,.018,.093,tint(0x5f2926));
        rafter(-.009,lip,-.103,.023,.023,T.grey);
      });
    }
    beam(onRoof(0,-HL-.33,-.05),onRoof(0,HL+.33,-.05),.18,.03,T.grey);
    aside(farSeed('mere/eaves'),()=>{
      // Knees carrying the eaves above the studs, set back from the
      // open door and the oar blades. Each pin sits in its heel.
      for(const w of [-3.92,-2.1,0,2.1,3.92]){
        if(side>0&&w===2.1)continue;
        const heel=P(side*(HW+.032),E-.581,w);
        post(...heel,.086,.205,.104,T.dark);
        beam(heel,P(side*(HW+.319),E-.332,w),.081,.069,T.grey,WOOD,Z);
        tube(at(at(heel,Y,-.063),X,.031*side),at(at(heel,Y,-.063),X,.059*side),.018,.012,T.grey,IRON,5,true);
      }
    });
    // Icicles hang along the eave.
    for(let w=-HL-.25;w<HL+.25;w+=rnd(.1,.3)){
      if(rnd()<.35)continue;
      const top=at(onRoof(0,w,-.05),Y,-.076),len=rnd(.04,.5)**1.3*1.2;
      tube(top,[top[0]+rnd(-.01,.01),top[1]-len,top[2]],rnd(.016,.035),.002,farMereTone.ice,ICE,5);
    }
  }
  for(let w=-HL-.3;w<HL+.3;w+=.42)tube(P(0,R+.05,w),P(0,R+.05,min(HL+.3,w+.4)),.085,.085,mul(T.slate,rnd(.8,1.1)),SLATE,6);
  aside(seed,()=>tube(P(0,R+.05,-HL-.304),P(0,R+.05,HL+.304),.066,.066,T.dark,SLATE,6,true));
  beam(P(0,R-.08,-HL-.293),P(0,R-.08,HL+.293),.16,.08,T.dark);
  aside(farSeed('mere/vane'),()=>farMereVane(R));
  // The water door: posts and a lintel round the opening, one leaf swung out on the water,
  // the other hanging askew from its top hinge with its foot in the ice.
  for(const u of [-1.6,1.6])beam(P(u,L-.4,-HL-.04),P(u,E+.014,-HL-.04),.13,.13,T.dark);
  beam(P(-1.75,F+2.27,-HL-.05),P(1.75,F+2.27,-HL-.05),.162,.12,T.dark);
  const leaf=(hinge,across,up,width,height)=>{
    const out=norm(cross(across,up)),k=6;
    for(let i=0;i<k;i++){
      const c=at(at(hinge,across,width*(i+.5)/k),up,height/2);
      block(c,mul(up,height),mul(across,width/k-.01),mul(out,.032),mul(T.wood,rnd(.7,1.15)),WOOD);
    }
    const q=(s,h,z)=>at(at(at(hinge,across,s),up,h),out,z);
    for(const f of [.15,.85])block(q(width/2,height*f,.031),mul(across,width-.08),mul(up,.12),mul(out,.035),T.grey,WOOD);
    beam(q(.1,height*.15+.049,.028),q(width-.1,height*.85-.049,.028),.031,.105,T.grey,WOOD,out);
    for(const f of [.15,.85])box(...at(at(hinge,up,height*f),out,.05),.05,.04,.05,T.iron,IRON);
    if(width<=1)aside(farSeed('mere/small hinges'),()=>{
      const brass=tint(0x99724e),door=width>.6;
      for(const f of [.15,.85]){
        const h=height*f,r=door?.036:.024;
        tube(q(0,h-.084,0),q(0,h+.084,0),r,r,T.iron,IRON,7,true);
        block(q(width*.18,h,.053),mul(across,width*.385),mul(up,.045),mul(out,.018),T.iron,IRON);
        for(const s of [.119,.337])tube(q(s*width,h,.048),q(s*width,h,.071),.013,.011,brass,BRASS,5,true);
      }
      if(door){
        const center=height*.5;
        block(q(width-.12,center,.019),mul(across,.063),mul(up,.223),mul(out,.015),T.iron,IRON);
        farMoulding([q(width-.12,center-.081,.014),q(width-.12,center-.063,.085),
          q(width-.12,center+.063,.085),q(width-.12,center+.081,.014)],.012,brass,BRASS,5);
      }
    });
    if(width>1)aside(farSeed('mere/straps'),()=>{
      for(const f of [.15,.85]){
        const h=height*f;
        // Pointed strap ends, bolt heads and rust over the ledges.
        block(q(.335,h,.057),mul(across,.684),mul(up,.063),mul(out,.017),T.iron,IRON);
        block(q(.673,h,.06),mul(add(across,up),.053),mul(sub(across,up),.053),mul(out,.019),T.iron,IRON);
        for(const d of [.079,.362,.673,1.19,1.43])tube(q(d,h,.046),q(d,h,.078),.019,.014,tint(0x9c7045),BRASS,6,true);
      }
      const handle=s=>q(width-.142,height*.5+s,.116);
      farMoulding([q(width-.142,height*.5-.135,0),handle(-.092),handle(.092),q(width-.142,height*.5+.135,0)],.016,T.iron,IRON,6);
      // Tarred, salt-stained plank feet. The splash line follows the
      // water, even on the leaf which has pulled away from its hinge.
      for(let i=0;i<k;i++){
        const u0=i*width/k+.005,u1=(i+1)*width/k-.005,w=u1-u0;
        const h=x=>max(.062,(L+.237+rnd(-.046,.052)-q(x,0,0)[1])/up[1]);
        const h0=h(u0),h1=h(u1),colour=mul(T.dark,rnd(.74,1.25));
        for(const s of [-1,1]){
          const z=s*.019;
          face(q(u0,0,z),q(u0,h0,z),q(u1,h1,z),q(u1,0,z),mul(out,s),colour,WOOD,h0,w,h0,u0);
          face(q(u0,h0,z),q(u1,h1,z),q(u1,h1,s*.014),q(u0,h0,s*.014),up,colour,WOOD,w,.005);
        }
      }
      // Braced corner plates, a hasp and the remains of a chain.
      for(const s of [-1,1]){
        const h=height-.095,p=q(width-.169,h,s*.024);
        block(p,mul(across,.264),mul(up,.067),mul(out,.014),T.iron,IRON);
        for(const d of [-.091,.091])tube(at(p,across,d),at(at(p,across,d),out,.029*s),.016,.011,tint(0xb28452),BRASS,5,true);
      }
      const lock=q(width-.142,height*.5-.108,.074);
      for(let i=0;i<5;i++)farMereLink(at(lock,Y,-.061*i),i%2?out:across,.024,.037,.007,6);
    });
  };
  const open=-1.18;
  leaf(P(-1.58,L+.32,-HL-.08),[cos(open),0,sin(open)],Y,1.55,F+2.15-(L+.32));
  // Rotate about the top corner, keeping the leaf axes perpendicular. The
  // lower edge dips through the water instead of projecting through the roof.
  const sag=.16,up=[-sin(sag),cos(sag),0],height=F+2.16-(L+.05),pin=P(1.58,F+2.16,-HL-.17);
  leaf(at(pin,up,-height),[-cos(sag),-sin(sag),0],up,1.55,height);
  aside(farSeed('mere/hinge'),()=>{
    const hinge=at(pin,up,-.15*height);
    beam(at(hinge,Z,-.037),P(1.59,hinge[1],-HL-.045),.063,.044,T.iron,IRON);
    tube(at(hinge,Y,-.09),at(hinge,Y,.09),.03,.03,T.iron,IRON,7,true);
    // Support the opposite leaf at both ledges. End posts are banded
    // just clear of the water, where the ice has scraped the paint off.
    for(const f of [.15,.85]){
      const h=mix(L+.32,F+2.15,f);
      tube(P(-1.584,h-.119,-HL-.115),P(-1.584,h+.119,-HL-.115),.046,.046,T.iron,IRON,7,true);
    }
    for(const s of [-1,1]){
      for(const h of [L+.149,F+2.045])box(...P(1.6*s,h,-HL-.04),.149,.08,.149,T.iron,IRON);
      const post=P(2.49*s,F,-HL-.054);
      beam(at(post,Y,-.781),at(post,Y,2.42),.149,.157,T.dark);
      for(const h of [.432,1.7]){
        const p=at(post,Y,h);
        tube(at(p,Z,-.049),at(p,Z,-.129),.041,.024,T.iron,IRON,7,true);
        beam(p,at(at(p,X,-s*.835),Y,h>1?.442:-.451),.091,.075,T.grey,WOOD);
      }
    }
  });
  // The side door from the jetty: jambs, a head and a sill, the leaf standing open inside.
  for(const w of [1.6,2.5])beam(P(HW+.01,F+.016,w),P(HW+.01,F+2.02,w),.09,.09,T.dark);
  beam(P(HW+.01,F+2.04,1.5),P(HW+.01,F+2.04,2.6),.08,.1,T.dark);
  box(...P(HW,F+.015,2.05),.3,.03,.92,T.grey);
  leaf(P(HW-.06,F+.03,2.48),norm([-cos(.25),0,-sin(.25)]),Y,.86,1.92);
  aside(farSeed('mere/drip cap'),()=>{
    // A narrow drip cap picks up the paint on the verge. Wrought
    // shoes keep the wet ends of the jambs off the sill.
    beam(P(HW+.066,F+2.052,1.49),P(HW+.066,F+2.052,2.61),.075,.025,tint(0x672b26));
    beam(P(HW+.079,F+2.104,1.47),P(HW+.079,F+2.104,2.63),.034,.102,T.grey);
    for(const w of [1.6,2.5]){
      post(...P(HW+.012,F+.117,w),.103,.191,.101,T.iron,IRON);
      for(const h of [.157,2.054])tube(P(HW+.058,F+h,w),P(HW+.087,F+h,w),.017,.013,tint(0x9e7649),BRASS,6,true);
    }
  });
  // Windows: the north one with a shutter half shut, the west one boarded across.
  const frame=(c,u,n,w,h)=>{
    for(const s of [-1,1])beam(at(at(c,u,s*w/2),Y,-h/2+.03),at(at(c,u,s*w/2),Y,h/2-.03),.064,.068,T.grey,WOOD,n);
    for(const s of [-1,1])beam(at(at(c,Y,s*h/2),u,-w/2-.04),at(at(c,Y,s*h/2),u,w/2+.04),.06,.06,T.grey,WOOD,n);
    beam(at(at(at(c,Y,-h/2-.053),n,.05),u,-w/2-.1),at(at(at(c,Y,-h/2-.053),n,.05),u,w/2+.1),.05,.12,T.grey);
  };
  frame(P(-.43,F+1.4,HL+.02),X,Z,.9,.64);
  leaf(P(-.88,F+1.04,HL+.06),[cos(.9),0,sin(.9)],Y,.45,.72);
  frame(P(-HW-.029,F+1.39,-1.35),Z,mul(X,-1),.8,.54);
  // Stack the boards outside the frame and over each other at the cross.
  for(const s of [-1,1]){
    const x=-HW-.081-s*.015;
    beam(P(x,F+1.39-s*.3,-1.85),P(x,F+1.39+s*.25,-.85),.031,.16,T.wood,WOOD,X);
    aside(farSeed('mere/board/'+s),()=>{
      for(const sign of [-1,1]){
        const tip=P(x-.023,F+1.39+s*(sign*.22-.025),-1.35+sign*.4);
        tube(tip,at(tip,X,.085),.019,.014,T.iron,IRON,5,true);
      }
    });
  }
  // Floors: boards across the solid north end over the land, and a walkway down each side
  // of the boat bay on piles, with a kerb along the bay.
  for(let w=1.05;w<HL-.05;w+=.205){
    const width=min(.195,HL-.03-w);
    block(P(rnd(-.02,.02),F-.022,w+width/2),[2*HW-.12,0,0],[0,.044,0],[0,0,width],mul(T.wood,rnd(.65,1.1)),WOOD);
  }
  for(const side of [-1,1]){
    for(let w=-HL+.05;w<1.05;w+=.205){
      const width=min(.195,1.04-w);
      block(P(side*(HW+1.55)/2,F-.022,w+width/2),[HW-1.55-.06,0,0],[0,.044,0],[0,0,width],mul(T.wood,rnd(.65,1.1)),WOOD);
    }
    box(...P(side*1.6,F+.03,(1.05-HL)/2+.012),.1,.1,HL+1.026,T.grey);
  }
  for(const u of [-2.2,-1.1,0,1.1,2.2])farMereStringer(cx+u,cz+1,cx+u,cz+HL-.05);
  for(const u of [-HW+.12,-1.6,1.6,HW-.12])farMereStringer(cx+u,cz-HL+.038,cx+u,cz+1.05);
  for(const w of [-HL+.1,-2.1,0,1.05,2.6,HL-.12]){
    for(const u of [-HW+.12,-1.6,1.6,HW-.12]){
      if(w>1.05&&abs(u)<2)continue;
      const g=farGround(cx+u,cz+w);
      tube(P(u,g-.35,w),P(u+rnd(-.03,.03),F-.15,w),.09,.08,T.pile,WOOD,7,true);
    }
    const bearer=u=>P(u,F-.215,w);
    if(w<=1.05)for(const s of [-1,1])beam(bearer(s*(HW+.05)),bearer(s*1.5),.1,.12,T.dark);
    else beam(bearer(-HW-.05),bearer(HW+.05),.1,.12,T.dark);
  }
  // A hoist over the bay: a pulley block hung from the middle tie beam and a chain down to
  // a hook just over the water.
  lathe(P(0,E-.6,-1.05),[[0,0],[.07,.02],[.09,.12],[.07,.24],[0,.26]],8,T.iron,IRON);
  // The bail passes through a saddle on the tie and bites into the
  // block, with the top link riding in a second eye on its underside.
  const hoist=(x,h)=>P(x,E-h,-1.05);
  tube(hoist(0,.158),hoist(0,.368),.021,.016,T.iron,IRON,6);
  aside(farSeed('mere/hoist'),()=>{
    const bronze=tint(0xa88351);
    box(...hoist(0,.136),.101,.177,.118,T.iron,IRON);
    tube(at(hoist(0,.135),Z,-.073),at(hoist(0,.135),Z,.073),.023,.023,bronze,BRASS,7,true);
    for(const s of [-1,1]){
      const arc=[[.03,.218],[.068,.279],[.05,.344],[.029,.356]];
      roomPipe(arc.map(([x,h])=>hoist(s*x,h)),.014,bronze,BRASS,5);
    }
    farMereLink(hoist(0,.59),X,.034,.029,.011,8);
  });
  for(let k=0;k<14;k++)farMereLink(hoist(0,.6+(k+.5)*.162),k%2?X:Z,.034,.09,.009,6);
  roomPipe([[0,2.867],[-.008,2.942],[.011,2.988],[.049,3.005],[.091,2.991],[.113,2.959],[.113,2.912]]
    .map(([x,h])=>hoist(x,h)),t=>.017-.015*t**4,T.iron,IRON,5,true);
  skip(4);
  // The lamp over the water door, on an iron bracket from the gable.
  const arm=E+.66;
  aside(farSeed('mere/rose'),()=>{
    // A battered brass compass on tarred oak.
    const dial=P(0,arm,-HL-.104),brass=tint(0xb08049),edge=tint(0x765136),front=mul(Z,-1);
    const point=(a,r,d=0)=>add(dial,[sin(a)*r,cos(a)*r,-d]);
    tube(at(dial,Z,.112),dial,.438,.423,T.dark,WOOD,16,true);
    skip(48); // The segmented bezel.
    farMereHoop(point(0,0,.009),Y,X,.397,.021,24,5,BRASS,()=>brass);
    farMereCompassRose(point,front,brass,edge);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      tube(point(a+.39,.337,-.006),point(a+.39,.337,.038),.023,.017,brass,BRASS,6,true);
    }
    // Fine index marks between the bolt heads.
    for(let i=0;i<32;i++)if(i%2){
      const a=i*TAU/32;
      const tick=(r,s)=>point(a+s*.013,r,.002);
      face(tick(.319,-1),tick(.386,-1),tick(.386,1),tick(.319,1),front,brass,BRASS,.05,.009);
    }
    tube(dial,at(dial,front,.117),.08,.058,T.iron,IRON,8,true);
    // A pair of long crossed ash oars hung along the lakeward approach.
    for(const s of [-1,1]){
      const x=HW+.116+.064*s;
      farMereOar(P(x,F+1.29-s*.443,-3.63),P(x,F+1.29+s*.443,-.5),mul(T.grey,1.62),X,1.36);
      for(const w of [-2.92,-1.17]){
        const y=F+1.29+s*.443*((w+3.63)*2/3.13-1)-.036;
        beam(P(HW-.025,y,w),P(x+.026,y,w),.045,.044,T.dark);
        tube(P(x+.024,y,w),P(x+.024,y+.094,w),.011,.011,T.iron,IRON,5,true);
      }
    }
    // Seizing holds the crossed looms together. Thread each turn
    // under the inboard oar and pull it over the outer one.
    const crossTie=P(HW+.116,F+1.29,-2.065);
    for(const d of [-.019,0,.019])
      farMereHoop(at(crossTie,Z,d),X,Y,.087,.009,10,4,CLOTH,()=>T.straw,.038);
    // Gable truss, king post and the remnants of a toothed bargeboard.
    for(const s of [-1,1]){
      beam(P(s*2.46,E-.136,-HL-.09),P(s*.16,R-.262,-HL-.09),.098,.094,T.dark);
      for(let i=0;i<11;i++){
        const x=.18+i*.254,y=roofAt(x)-.118;
        if(i===7&&s===-1)continue;
        const p=P(s*x,y,-HL-.32);
        tube(p,at(p,Y,-rnd(.09,.214)),.044,.001,mul(T.grey,.83),WOOD,4);
      }
    }
    beam(P(0,arm+.39,-HL-.079),P(0,R-.03,-HL-.079),.108,.107,T.dark);
    lathe(P(0,R-.12,-HL-.312),[[.11,0],[.09,.23],[.047,.28],[.085,.36],[.046,.42],[0,.79]],6,T.iron);
    tube(P(0,R-.045,-HL-.323),P(0,R+.033,-HL-.323),.122,.106,brass,BRASS,8,true);
  });
  wire([P(0,arm,-HL-.04),P(0,arm,-HL-.82)],.018,T.iron,IRON);
  skip(14); // Straight knee and ring.
  aside(farSeed('mere/gable'),()=>{
    const brass=tint(0xad814c),q=(d,h)=>P(0,arm+h,-HL-d);
    post(...q(.04,-.546),.067,.217,.06,T.iron,IRON);
    for(const h of [-.461,-.621])tube(q(.063,h),q(.084,h),.015,.012,brass,BRASS,6,true);
    farMoulding([q(.057,-.519),q(.254,-.407),q(.416,-.176),q(.638,-.005)],.019,T.iron,IRON,6);
    farMoulding([q(.304,0),q(.268,-.089),q(.285,-.174),q(.357,-.207),q(.442,-.152)],.014,T.iron,IRON,5);
    for(const s of [-1,1]){
      const foot=P(1.6*s,E-.137,-HL-.061);
      beam(foot,at(foot,Y,.742),.102,.105,T.dark);
      const shoulder=P(.568*s,E+.439,-HL-.063);
      post(...at(shoulder,Z,.019),.118,.229,.08,T.dark);
      beam(foot,shoulder,.078,.088,T.grey);
      for(const pin of [foot,shoulder])tube(at(pin,Z,-.046),at(pin,Z,-.084),.038,.028,brass,BRASS,6,true);
    }
  });
  wire([P(0,arm,-HL-.78),P(0,arm-.105,-HL-.78)],.007,T.iron,IRON);
  const gableLamp=P(0,arm-.52,-HL-.78);
  farMereLantern(gableLamp,1.7,1.2);
  farMere.lights.push(farLight(gableLamp,[6.4,3.3,1.4],16));
  // Inside: the workbench under the north window, its vice and tools, the stove in the
  // corner, oars against the west wall, rope, a net hung up to dry, crates, a barrel, and a
  // lantern turned low over the bench.
  const bench=[-1.95,.95,HL-.66,HL-.06],top=F+.88;
  box(...P((bench[0]+bench[1])/2,top-.03,(bench[2]+bench[3])/2),bench[1]-bench[0],.06,bench[3]-bench[2],T.grey);
  box(...P((bench[0]+bench[1])/2,F+.22,(bench[2]+bench[3])/2),bench[1]-bench[0]-.1,.03,bench[3]-bench[2]-.1,T.wood);
  for(const u of [bench[0]+.06,bench[1]-.06])for(const w of [bench[2]+.06,bench[3]-.06])box(...P(u,F+.423,w),.07,.846,.07,T.dark);
  box(...P(.7,top+.06,bench[2]+.06),.2,.12,.14,T.iron,IRON);
  tube(P(.7,top+.04,bench[2]),P(.7,top+.04,bench[2]-.2),.012,.012,T.iron,IRON,5);
  tube(P(.62,top+.04,bench[2]-.2),P(.78,top+.04,bench[2]-.2),.01,.01,T.iron,IRON,5);
  skip(2); // The closed case.
  aside(farSeed('mere/instruments'),()=>{
    farMereOiler(P(-.2,top,bench[2]+.25));
    farMereCompass(P(-.987,top,bench[2]+.237));
  });
  // Four turns of hemp and a loose end, laid in one continuous coil.
  const coil=P(-1.55,top,bench[2]+.32),turns=Array.from({length:45},(_,i)=>{
    const t=i/11,a=t*TAU-PI/2,r=.14-t*.007+.004*sin(3*a+t);
    return at(at(coil,dir(a),r),Y,.013+.022*t);
  });
  turns.unshift(...[[-.267,-.215],[-.23,-.169],[-.131,-.155],[-.064,-.14]].map(([x,z])=>add(coil,[x,.015,z])));
  roomPipe(turns,.016,T.rope,CLOTH,4,true);
  skip(80);
  // Tools hung on a rail over the bench.
  beam(P(-1.9,F+1.98,HL-.09),P(.9,F+1.98,HL-.09),.05,.04,T.dark);
  const steel=tint(0x656466);
  box(...P(-1.5,F+1.72,HL-.15),.55,.12,.01,steel,IRON);
  box(...P(-1.774,F+1.72,HL-.15),.051,.117,.032,T.wood);
  tube(P(.205,F+1.94,HL-.148),P(.205,F+1.576,HL-.148),.013,.019,tint(0x855433),WOOD,6,true);
  box(...P(.205,F+1.922,HL-.148),.163,.053,.047,steel,IRON);
  tube(P(.45,F+1.965,HL-.113),P(.45,F+1.5,HL-.113),.012,.012,steel,IRON,5);
  tube(P(.45,F+1.5,HL-.113),P(.52,F+1.45,HL-.113),.013,.008,steel,IRON,5);
  // The stove, on a slab of slate, its flue up through the roof.
  box(...P(2.05,F+.02,HL-.75),.8,.04,.8,T.slate,SLATE);
  box(...P(2.05,F+.38,HL-.75),.46,.52,.5,T.iron,IRON);
  for(const [u,w] of [[-.18,-.2],[.18,-.2],[.18,.2],[-.18,.2]])box(...P(2.05+u,F+.08,HL-.75+w),.05,.12,.05,T.iron,IRON);
  box(...P(2.05,F+.66,HL-.75),.5,.04,.54,T.iron,IRON);
  const flueTop=roofAt(2.05)+.75;
  tube(P(2.05,F+.68,HL-.75),P(2.05,flueTop,HL-.75),.065,.065,T.iron,IRON,8);
  tube(P(2.05,flueTop,HL-.75),P(2.05,flueTop+.12,HL-.75),.13,.03,T.iron,IRON,8,true);
  tube(P(2.05,roofAt(2.05)-.02,HL-.75),P(2.05,roofAt(2.05)+.12,HL-.75),.13,.08,T.iron,IRON,8);
  // Oars and a boat hook against the west wall.
  for(let i=0;i<3;i++){
    const w=2.2+i*.28,lean=rnd(.12,.2);
    farMereOar(P(-HW+.12+lean*2.6,F+.082,w),P(-HW+.14,F+2.231,w+rnd(-.08,.08)),mul(T.wood,rnd(.9,1.2)));
  }
  const hook=P(-HW+.14,F+2.165,1.55),steelTip=P(-HW+.1,F+2.285,1.6);
  tube(P(-HW+.192,F-.01,1.4),hook,.02,.018,T.wood,WOOD,5);
  tube(at(hook,Y,-.025),steelTip,.023,.007,T.iron,IRON,6,true);
  tube(lerp(hook,steelTip,.53),P(-HW+.19,F+2.145,1.62),.013,.006,T.iron,IRON,5,true);
  aside(farSeed('mere/oar rack'),()=>{
    // The leaning blades and boat hook rest against a timber cleat.
    beam(P(-HW+.096,F+2.058,1.29),P(-HW+.096,F+2.058,3.02),.104,.165,T.grey);
    for(const w of [1.36,1.72,2.049,2.34,2.62,2.903])
      tube(P(-HW+.118,F+2.061,w),P(-HW+.257,F+2.086,w),.016,.019,T.dark,WOOD,6,true);
  });
  // Crates and a barrel in the north-west corner.
  box(...P(-2.15,F+.25,HL-1.05),.5,.5,.5,mul(T.wood,.9));
  box(...P(-2.1,F+.7,HL-1.0),.42,.4,.42,mul(T.wood,1.1));
  lathe(P(-2.1,F,1.45),[[.24,0],[.28,.2],[.29,.38],[.28,.56],[.24,.76],[.0,.77]],10,mul(T.wood,.8),WOOD);
  for(const y of [.08,.68])farMereRing(P(-2.1,F+y,1.45),.27,.012,T.iron,IRON,12);
  // A net hung from the tie beams along the west walkway, sagging between them.
  farMereNet(P(-HW+.4,E-.183,-3.1),P(-HW+.4,E-.183,-1.05),1.5,T.cloth,true);
  farMereNet(P(-HW+.45,E-.183,-1.05),P(-HW+.45,E-.2,.6),1.2,T.cloth);
  aside(farSeed('mere/workshop'),()=>{
    // Tie off the free end at the next truss, then add the tool hooks
    // and the brass cheek plates on the pulley above the slip.
    tube(P(-HW+.45,E-.2,.6),P(-HW+.45,E-.107,1.05),.012,.012,T.rope,CLOTH,4);
    for(const u of [-1.76,-1.37,.16,.45]){
      const h=u<-1?1.69:u===.16?1.892:1.918;
      wire([P(u,F+1.986,HL-.08),P(u,F+h,HL-.131),P(u,F+h+.005,HL-.182)],.009,T.iron,IRON,4);
    }
    const brass=tint(0xa17c4f);
    // Clamp the rail to the studs and hang the saw on two brass pins.
    for(const u of [-1.2,.79]){
      box(...P(u,F+1.98,HL-.05),.075,.138,.083,T.dark);
      tube(P(u,F+1.98,HL-.1),P(u,F+1.98,HL-.126),.016,.012,brass,BRASS,6,true);
    }
    for(const u of [-1.785,-1.32]){
      tube(P(u,F+1.735,HL-.018),P(u,F+1.735,HL-.181),.012,.01,brass,BRASS,5,true);
    }
    // Lower edge ground into teeth, clear of the wooden grip.
    for(let k=0;k<18;k++){
      const x=-1.736+k*.028;
      for(const p of [P(x,F+1.663,HL-.151),P(x+.024,F+1.663,HL-.151),P(x+.021,F+1.644,HL-.151)])
        V(p,mul(Z,-1),p[0],p[1],steel,IRON);
    }
    for(const side of [-1,1]){
      const centre=P(0,E-.46,-1.05+side*.068);
      tube(centre,at(centre,Z,side*.039),.061,.056,brass,BRASS,10,true);
      tube(centre,at(centre,Z,side*.063),.018,.018,T.iron,IRON,6,true);
    }
    // The smaller box is shallower than it is wide. Seat the cleats
    // flush on each lid and brace the two exposed faces between them.
    for(const [u,w,h,r,b] of [[-2.15,3.15,.25,.25,.25],[-2.1,3.2,.7,.21,.2]]){
      const c=P(u,F+h,w);
      for(const normal of [mul(Z,-1),X]){
        const along=cross(normal,Y),pt=(s,y,d)=>at(at(at(c,along,s),Y,y),normal,r+d);
        for(const s of [-1,1]){
          block(pt(s*(r-.039),0,.009),mul(Y,2*b-.012),mul(along,.048),mul(normal,.027),T.dark,WOOD);
          for(const y of [-b+.041,b-.041])
            tube(pt(s*(r-.039),y,.019),pt(s*(r-.039),y,.037),.014,.01,brass,BRASS,5,true);
        }
        beam(pt(-r+.064,-b+.033,.007),pt(r-.064,b-.033,.007),.016,.057,T.grey,WOOD,normal);
      }
    }
    // A soot-black door and a fluted damper on the cold stove.
    const front=HL-1.006;
    box(...P(2.05,F+.407,front),.341,.288,.037,T.dark,IRON);
    for(const h of [.192,.504])box(...P(2.05,F+h,front-.015),.366,.032,.049,T.iron,IRON);
    tube(P(2.05,F+.381,front),P(2.05,F+.381,front-.056),.089,.078,T.iron,IRON,10,true);
    for(let i=0;i<6;i++){
      const a=i*PI/3,p=P(2.05+.046*sin(a),F+.381+.046*cos(a),front-.055);
      tube(p,at(p,Z,-.013),.013,.013,brass,BRASS,5,true);
    }
    tube(P(2.209,F+.338,front),P(2.209,F+.338,front-.072),.016,.014,brass,BRASS,5);
    tube(P(2.209,F+.338,front-.072),P(2.237,F+.443,front-.072),.013,.018,T.iron,IRON,6,true);
  });
  aside(farSeed('mere/bench'),()=>{
    const brass=tint(0xae8144);
    // The open window's inner reveal and projecting sill.
    for(const x of [-.88,.02])post(...P(x,F+1.401,HL-.053),.057,.63,.083,T.wood);
    beam(P(-.96,F+1.737,HL-.048),P(.1,F+1.737,HL-.048),.058,.085,T.grey);
    beam(P(-.974,F+1.11,HL-.081),P(.114,F+1.11,HL-.081),.047,.169,T.grey);
    // An open saw grip and a brass ferrule at the hammer head.
    const handle=(u,y)=>P(u,F+y,HL-.15);
    for(const y of [1.671,1.769])
      beam(handle(-1.891,y),handle(-1.791,y),.022,.028,T.grey);
    post(...handle(-1.896,1.72),.032,.122,.03,T.grey);
    wire([P(.253,F+1.986,HL-.08),P(.253,F+1.892,HL-.131),P(.253,F+1.897,HL-.182)],.009,T.iron,IRON,4);
    tube(handle(.258,1.922),handle(.308,1.922),.022,.031,steel,IRON,6,true);
    tube(handle(.148,1.922),handle(.087,1.922),.025,.012,steel,IRON,6,true);
    tube(handle(.205,1.877),handle(.205,1.901),.019,.019,brass,BRASS,6);
    tube(P(.205,F+1.592,HL-.148),P(.205,F+1.571,HL-.148),.021,.022,T.dark,WOOD,6,true);
    // Cast jaws above the screw and a clamp tucked below the bench.
    const q=(x,h,w)=>P(.7+x,top+h,bench[2]+w);
    for(const s of [-1,1]){
      const w=.034+s*.049,x=s*.077;
      box(...q(0,.121,w),.188,.095,.058,T.iron,IRON);
      box(...q(0,.167,w),.219,.038,.057,steel,IRON);
      tube(q(x,.04,-.2),q(x*1.18,.04,-.2),.018,.014,brass,BRASS,6,true);
    }
    // An unfinished ash belaying pin still in the jaws of the vice.
    const ash=tint(0xbc955c),blank=[[-.391,0],[-.382,.027],[-.353,.035],[-.26,.032],[-.224,.022],
      [-.205,.022],[-.191,.032],[-.177,.032],[-.166,.023],[.127,.021],[.168,.016],[.17,0]];
    const shaft=blank.map(([x,r])=>Array.from({length:8},(_,j)=>q(x,.158+r*sin(j*PI/4),.034+r*cos(j*PI/4))));
    farMereSkin(shaft,i=>i===6||i===7?T.dark:ash,WOOD,1,.219);
    skip(2*(blank.length-1));
    // Curled shavings touch the bench on the outside of each turn.
    for(let i=0;i<4;i++){
      const x=-.314-i*.093,d=.228+.07*sin(i*9),r=.012+.01*farHash(7,i);
      const shaving=(j,s)=>{
        const a=j*.94;
        return q(x+r*sin(a),r*(.94-cos(a)),d+.0027*j+.006*s);
      };
      for(let j=0;j<9;j++)face(shaving(j,-1),shaving(j+1,-1),shaving(j+1,1),shaving(j,1),
        [sin((j+.5)*.94),-cos((j+.5)*.94),0],ash,WOOD,r,.012);
    }
    tube(q(0,.04,-.14),q(0,.04,-.217),.03,.026,steel,IRON,8,true);
    post(...q(0,-.028,-.014),.074,.139,.031,T.iron,IRON);
    box(...q(0,-.084,.029),.083,.034,.113,T.iron,IRON);
  });
  // The lantern turned low, hung from a tie beam over the bench.
  wire([P(-.4,E-.2,3.1),P(-.4,E-.46,3.1)],.007,T.iron,IRON);
  const inner=P(-.4,E-.8,3.1);
  farMereLantern(inner,1.1,1);
  farMere.lights.push(farLight(inner,[2.6,1.4,.6],7));
  // Outside: a life ring by the side door, a stack of firewood along the north wall and a
  // chopping block with the axe left in it.
  const ring=P(HW+.07,F+1.45,3.25),red=tint(0x872d24),linen=tint(0xa6997f);
  skip(24); // Twelve old cork sections.
  farMereHoop(ring,Y,Z,.25,.055,24,6,CLOTH,i=>i%6===3||i%6===4?linen:red);
  aside(farSeed('mere/life-ring'),()=>{
    tube(at(at(ring,Y,.203),X,-.088),at(at(ring,Y,.203),X,.066),.021,.018,T.iron,IRON,6);
    tube(at(at(ring,Y,.2),X,.062),at(at(ring,Y,.249),X,.062),.017,.014,T.iron,IRON,6,true);
    // A slack grab line with four bindings through the cork jacket.
    for(let i=0;i<4;i++){
      const a=i*PI/2+PI/4,cord=[];
      for(let k=0;k<=5;k++){
        const b=a+k*PI/10,r=.276+.061*sin(k*PI/5);
        cord.push(add(ring,[.034,r*cos(b),r*sin(b)]));
      }
      farMoulding(cord,.009,T.rope,CLOTH,4);
    }
  });
  // Lower logs rest on the bank, upper ones in the groove beneath.
  // Keep the same draws as the unseated stack for subsequent builders.
  let support=[];
  for(let row=0;row<4;row++){
    const next=[];
    for(let i=0;i<9-row;i++){
      const u=-1.9+i*.181+row*.0905,r=rnd(.089,.099);
      const a=P(u,0,HL+.12),b=P(u+rnd(-.013,.013),0,HL+.78);
      const tilt=rnd(-.011,.011);
      for(const [j,end] of [a,b].entries()){
        if(!row)end[1]=farGround(end[0],end[2])+r*.71;
        else end[1]=max(...support.slice(i,i+2).map(other=>{
          const dx=other.ends[j][0]-end[0],gap=(r+other.r)*.941;
          return other.ends[j][1]+sqrt(max(0,gap*gap-dx*dx));
        }));
      }
      b[1]+=tilt;
      tube(a,b,r,r,mul(T.bark,rnd(.8,1.3)),BARK,7);
      farMereSawn(b,norm(sub(b,a)),r,mul(tint(0xa8927c),.55+.6*farHash(row*9+i,3)),7);
      next.push({ends:[a,b],r});
    }
    support=next;
  }
  const block0=P(1.45,farGround(cx+1.45,cz+HL+1.35),HL+1.35);
  tube(sub(block0,[0,.2,0]),add(block0,[0,.48,0]),.27,.24,T.bark,BARK,12);
  farMereSawn(add(block0,[0,.48,0]),Y,.24,tint(0x6b5742),12);
  farMereAxe(add(block0,[.03,.48,-.02]),norm([.3,.48,.82]));
  // Old cuts run into the fresh one, with pale slivers still raised
  // on one edge. Seat each wedge just inside the chopping surface.
  for(const [a,x,z,l,h] of [[1.19,.03,-.13,.185,.005],[1.53,-.066,-.116,.247,.002],
    [.93,.069,-.061,.109,.009],[.11,.097,.014,.087,.019],[-.64,-.157,.049,.071,.012]]){
    const v=dir(a),side=cross(v,Y),toe=add(block0,[x,.479,z]),heel=at(toe,v,l),ridge=at(at(heel,v,-l*.33),Y,h);
    const wide=.002+h*.61,left=at(heel,side,wide),right=at(heel,side,-wide);
    for(const [a,b,c,col] of [[toe,left,ridge,T.dark],[toe,ridge,right,tint(0xb29464)],[left,right,ridge,T.wood]]){
      const n=norm(cross(sub(b,a),sub(c,a)));
      for(const p of [a,b,c])V(p,n,p[0],p[2],col,WOOD);
    }
  }
  farPillar(block0[0],block0[2],.3);
  // Its walls, its bench and stove, and the room inside, out of the sky's light.
  const X0=cx-HW,X1=cx+HW,Z0=cz-HL,Z1=cz+HL;
  farWall(X0,Z1,X1,Z1,.12,F-1,R);
  farWall(X0,Z0,X0,Z1,.12,F-1,R);
  farWall(X1,Z0,X1,cz+1.6,.12,F-1,R);
  farWall(X1,cz+2.5,X1,Z1,.12,F-1,R);
  farWall(X0,Z0,cx-1.6,Z0,.12,F-1,R);
  farWall(cx+1.6,Z0,X1,Z0,.12,F-1,R);
  farBox(cx+bench[0],cx+bench[1],cz+bench[2],cz+bench[3],F,F+.9);
  farBox(cx+1.65,cx+2.45,cz+HL-1.15,cz+HL-.35,F,F+.7);
  farBox(cx-2.45,cx-1.85,cz+HL-1.35,cz+HL-.7,F,F+1);
  farPillar(cx-2.1,cz+1.45,.3);
  farBox(cx-1.9,cx-.2,cz+HL+.1,cz+HL+.8,F-1,F+.6);
  // Keep the rafters in shade without darkening the pitched slate above.
  farRoom([X0+.025,F-.8,Z0+.025],[X1-.025,R-.034,Z1-.025],[slope,0]);
}
// The sawn end of a log at p, facing out along d.
function farMereSawn(p,d,r,col,K){
  const x=norm(cross(d,abs(d[1])<.92?Y:Z)),y=cross(x,d);
  for(let i=0;i<K;i++){
    const a=i*TAU/K,b=(i+1)*TAU/K,on=t=>at(at(p,x,cos(t)*r),y,sin(t)*r),A=on(a),B=on(b),out=dot(cross(sub(A,p),sub(B,p)),d)>0;
    for(const [v,t] of out?[[p,-1],[A,a],[B,b]]:[[p,-1],[B,b],[A,a]])
      V(v,d,t<0?0:cos(t)*r,t<0?0:sin(t)*r,t<0?col:mul(col,.72),END_GRAIN);
  }
}
// An axe left standing with its edge in the wood at p, its helve out along h.
function farMereAxe(p,h){
  const T=farMereTone,f=norm(sub(mul(Y,-1),mul(h,-h[1]))),s=cross(f,h),c=at(p,f,-.085),S=[[-.055,.03,.017],[.02,.032,.015],[.115,.062,.0015]];
  farMereSkin([[0,0,0,0].map(()=>at(c,f,-.0555)),...S.map(([d,w,t])=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>at(at(at(c,f,d),h,a*w-(d>.1?.012:0)),s,b*t)))],
    i=>i===3?tint(0x5b5a57):T.iron,IRON);
  const helve=[-.045,.12,.34,.56,.66].map((l,i)=>at(at(c,h,l),f,[0,.004,-.012,.004,.022][i]));
  roomPipe(helve,t=>.018+.004*cos(TAU*t),mul(T.grey,1.63),WOOD,7,true);
  skip(8);
  roomPipe([lerp(helve[2],helve[3],.88),helve[3],lerp(helve[3],helve[4],.63)],
    .021,tint(0x702b24),CLOTH,7,true);
}
// A net hung from a to b on a head rope, sagging, its slack diamond mesh gathered into folds
// that hang down about depth metres.
function farMereNet(a,b,depth,col,corks=false){
  const l=hypot(...sub(b,a)),cols=Math.round(l/.2),rows=Math.round(depth/.15);
  const knot=(i,j)=>{
    const u=clamp((i+(j%2?.5:0))/cols),s=j/rows,t=clamp(u+.045*s*sin(u*17+2)),sag=sin(PI*u)*(.2-.09*s);
    return add(lerp(a,b,t),[(.075*sin(u*13+s*1.6)+.03*sin(u*29))*s,-s*depth*(.93+.11*sin(u*9+1))-sag,0]);
  };
  const head=Array.from({length:9},(_,i)=>{const t=i/8;return at(lerp(a,b,t),Y,-sin(PI*t)*.2)});
  farMoulding(head,.011,mul(col,1.5),CLOTH,4);
  if(corks){
    // Four cork floats threaded onto the head rope, with a heavier
    // lead line pulling the lower edge of the mesh into scallops.
    for(let k=1;k<8;k+=2){
      const along=norm(sub(head[k+1],head[k-1])),tone=tint(k===3?0x772b24:0xae8651);
      roomPipe([-.057,-.04,.039,.051].map(d=>at(head[k],along,d)),
        t=>!t||t===1?.009:.032,tone,CLOTH,6);
    }
    roomPipe(Array.from({length:cols+1},(_,i)=>knot(i,rows)),.007,mul(col,1.3),CLOTH,4,true);
  }
  for(let j=0;j<rows;j++)for(let i=0;i<=cols;i++){
    const p=knot(i,j);
    for(const k of j%2?[i,i+1]:[i-1,i]){
      if(k<0||k>cols||i===cols&&j%2)continue;
      const q=knot(k,j+1);
      if(hypot(...sub(q,p))>.02)tube(p,q,.0045,.0045,col,CLOTH,3);
    }
  }
}

// ---- The rowboat: a clinker-built hull of five strakes a side, ribs and bottom boards
// inside, three thwarts, oarlocks, its oars shipped and a skin of ice in the bilge. Bow
// toward +x, the keel at y 0. The moored boat is empty and rides high.
const mereSheer=t=>.5+.16*((t-.45)/.55)**2,mereKeel=t=>.38*smooth(.68,1,t)**1.6+.08*(1-smooth(0,.22,t));
const mereBeam=t=>.69*(t>.42?1-((t-.42)/.58)**2:1-.42*((.42-t)/.42)**2);
// A place on the hull: t from the stern to the stem, v from the keel up to the gunwale.
const mereHull=(t,v,side)=>[(t-.5)*4.3,mix(mereKeel(t),mereSheer(t),v**.85),side*mereBeam(t)*sin(v*PI/2)**.55];
function farMereBoatKit(){
  const T=farMereTone,len=4.3,paint=tint(0x4b5457),inside=tint(0x5c4c3c);
  const half=mereBeam,sheer=mereSheer,keel=mereKeel,pt=mereHull;
  const normal=(t,v,side)=>{
    const e=.01,dt=sub(pt(min(1,t+e),v,side),pt(max(0,t-e),v,side)),dv=sub(pt(t,min(1,v+e),side),pt(t,max(0,v-e),side));
    const n=norm(cross(dt,dv));
    return n[2]*side<0?mul(n,-1):n;
  };
  const build=lod=>{
    const N=lod?8:18,S=lod?3:5,lap=lod?0:.019;
    // Section the hull on the actual triangle diagonals. At the
    // coarser stations the analytic curve leaves the stern seat clear
    // of both sides, even if we fit it to the strakes vertically.
    const breadth=(t,y)=>{
      const i=min(N-1,floor(t*N)),a=i/N,b=(i+1)/N,x=t*N-i;
      let p=lerp(pt(a,0,1),pt(b,0,1),x);
      if(y<=p[1])return 0;
      for(let k=0;k<S;k++){
        const end=pt(b,(k+1)/S,1);
        for(const j of [k,k+1]){
          const q=lerp(pt(a,j/S,1),end,x);
          if(q[1]>=y)return mix(p[2],q[2],(y-p[1])/(q[1]-p[1]));
          p=q;
        }
      }
      return p[2];
    };
    for(const side of [-1,1])for(let k=0;k<S;k++)for(let i=0;i<N;i++){
      const t0=i/N,t1=(i+1)/N,v0=k/S,v1=(k+1)/S;
      const corner=(t,v,o)=>at(pt(t,v,side),normal(t,v,side),o);
      const q=[corner(t0,v0,lap),corner(t1,v0,lap),corner(t1,v1,0),corner(t0,v1,0)];
      const n=normal((t0+t1)/2,(v0+v1)/2,side),col=mul(k===S-1?tint(0x6c2e28):mul(paint,.67+.33*k/S),lod?1:.8+.4*farHash(k*3,5+side));
      // Every strake catches the light at its own angle, smooth along the plank.
      const lie=t=>{
        const m=cross(sub(corner(t,v1,0),corner(t,v0,lap)),sub(pt(min(1,t+.02),(v0+v1)/2,side),pt(t-.02,(v0+v1)/2,side)));
        return mul(norm(m),m[2]*side<0||m[2]*side===0&&m[0]<0?-1:1);
      };
      const n0=lie(max(.02,t0)),n1=lie(min(.985,t1)),C=[[q[0],n0,0,0],[q[1],n1,1,0],[q[2],n1,1,1],[q[3],n0,0,1]];
      for(const f of dot(cross(sub(q[1],q[0]),sub(q[2],q[0])),n)>0?[0,1,2,0,2,3]:[0,2,1,0,3,2]){
        const [p,m,u,v]=C[f];
        V(p,m,(t0+u/N)*len,k*1.7+v*.2,col,WOOD);
      }
      if(!lod){
        const r=[corner(t0,v0,-.02),corner(t1,v0,-.02),corner(t1,v1,-.02),corner(t0,v1,-.02)];
        face(r[0],r[1],r[2],r[3],mul(n,-1),inside,WOOD,len/N,.2,t0*len,k+5);
        // Close each lap with a dark return, so the lake cannot show
        // through the step between successive strakes.
        if(k>0)face(q[0],q[1],pt(t1,v0,side),pt(t0,v0,side),norm(sub(pt((t0+t1)/2,v0,side),pt((t0+t1)/2,v1,side))),T.dark,WOOD,len/N,lap,t0*len,k);
      }
    }
    // The transom across the stern, the keel and the stem.
    const tr=[];
    for(let k=0;k<=S;k++)tr.push(pt(0,k/S,1));
    for(let k=S;k>0;k--)tr.push(pt(0,k/S,-1));
    for(let k=1;k+1<tr.length;k++)for(const p of [tr[0],tr[k],tr[k+1]])V(p,mul(X,-1),p[2],p[1],inside,WOOD);
    beam(sub(pt(.02,0,0),[0,.03,0]),sub(pt(.7,0,0),[0,.03,0]),.06,.07,T.dark);
    const stem=[];
    for(let k=0;k<=5;k++)stem.push(add(pt(.68+.32*k/5,0,0),[k===5?.02:0,0,0]));
    stem.push(add(pt(1,1,0),[.03,.03,0]));
    farMoulding(stem,.035,T.dark,WOOD,lod?4:6);
    // Continuous gunwales. Cut both boards to the same section at
    // each station, with a narrow, worn stripe under the outer lip.
    const lead=tint(0xc4ae84);
    for(const side of [-1,1])for(let i=0;i<N;i++){
      const rail=(j,d,h)=>at(at(pt(j/N,1,side),Z,max(-half(j/N),d)*side),Y,h);
      const strip=(a,b,c,d,n,col)=>face(rail(i,a,b),rail(i+1,a,b),rail(i+1,c,d),rail(i,c,d),n,col,WOOD,len/N,hypot(c-a,d-b),len*i/N,b);
      const out=norm(cross(sub(pt((i+1)/N,1,side),pt(i/N,1,side)),mul(Y,side)));
      strip(-.027,.04,.027,.04,Y,T.grey);
      strip(-.027,.04,-.027,-.009,mul(out,-1),T.wood);
      strip(.027,.04,.027,.011,out,T.grey);
      strip(.027,.011,.027,-.009,out,lead);
      strip(-.027,-.009,.027,-.009,mul(Y,-1),T.dark);
      skip(2);
    }
    // Thwarts and the stern seat, tapered to the hull at each corner.
    for(const t of [.12,.36,.6,.83]){
      const y=sheer(t)-.17,width=t===.12?.34:.22,seat=mul(T.grey,1.1);
      const q=(s,d,h)=>{
        const u=t+s*width/(2*len);
        return [(u-.5)*len,y+h,d*(breadth(u,y+h)+(lod?.001:-.013))];
      };
      const r=.018;
      for(const s of [-1,1]){
        face(q(-1,-1,s*r),q(-1,1,s*r),q(1,1,s*r),q(1,-1,s*r),mul(Y,s),seat,WOOD,2*half(t),width,0,t*len);
        face(q(s,-1,-r),q(s,1,-r),q(s,1,r),q(s,-1,r),mul(X,s),seat,WOOD,2*half(t),r*2,0,t*len);
        if(lod)continue;
        // Short oak risers carry the seats on the ribs. Peg heads sit
        // over the risers, clear of the oars even at the narrow bow.
        const w=breadth(t,y)-.074,x=(t-.5)*len;
        const riser=d=>at(q(d,s,-.044),Z,-s*.042);
        beam(riser(-1),riser(1),.058,.083,T.dark);
        tube([x,y+.015,s*w],[x,y+.021,s*w],.014,.013,T.iron,IRON,5,true);
      }
    }
    if(lod)return;
    // Ribs inside, bottom boards over them.
    for(let t=.1;t<.92;t+=.08)for(const side of [-1,1]){
      const on=(j,s,o)=>at(pt(t+s*.022/len,j/5,side),normal(t,max(.04,j/5),side),o);
      for(let j=0;j<5;j++){
        const inward=mul(normal(t,(j+.5)/5,side),-1);
        face(on(j,-1,-.047),on(j,1,-.047),on(j+1,1,-.047),on(j+1,-1,-.047),inward,mul(inside,.62),WOOD,.044,.2,t*9,j*.2);
        for(const s of [-1,1])face(on(j,s,-.018),on(j+1,s,-.018),on(j+1,s,-.047),on(j,s,-.047),mul(X,s),mul(inside,.4),WOOD,.2,.029,j*.2,t*9);
      }
    }
    // An unbroken skin of bilge ice under the fitted floorboards. End
    // each run on the inner skin, then taper into the rising stem.
    const bilge=.159,station=i=>{
      const t=i/N;
      return [(t-.5)*len,breadth(t,bilge)-.006];
    };
    for(let k=0;k<N;k++){
      const [x,w]=station(k),[u,h]=station(k+1);
      if(h<=0){
        const tip=mix(x,u,clamp((bilge-keel(k/N))/(keel((k+1)/N)-keel(k/N))));
        farMereFlat([[x,-w],[x,w],[tip,0]],bilge,T.ice,ICE);
        break;
      }
      farMereFlat([[x,-w],[x,w],[u,h],[u,-h]],bilge,T.ice,ICE);
    }
    for(const z of [-.18,0,.18]){
      box(-.23,bilge+.006,z,z?2.402:2.806,.027,.158,mul(T.wood,1.26));
      for(const x of [-1.297,.792])tube([x,bilge+.017,z],[x,bilge+.022,z],.013,.012,T.iron,IRON,5,true);
    }
    // A transom cap with two bracing knees, a striker at the stem.
    beam(pt(0,1,-1),pt(0,1,1),.077,.069,T.grey);
    roomPipe([[2.18,.665,0],[2.18,.697,0],[2.18,.709,0]],t=>t===1?.026:.043,tint(0x937143),BRASS,7,true);
    for(const side of [-1,1]){
      const brace=[-.5*len+.02,sheer(0)-.03,.202*side];
      beam(brace,at(pt(.06,1,side),Z,-.01*side),.035,.063,T.wood);
      // Bronze forks on square sockets. The open tips curl outwards.
      const p=add(pt(.6,1,side),[0,.04,0]),bronze=tint(0x937143);
      const fork=(x,h)=>at(at(p,X,x),Y,h);
      box(...p,.132,.014,.066,T.iron,IRON);
      tube(fork(0,0),fork(0,.054),.022,.012,bronze,BRASS,6);
      roomPipe([[-.064,.126],[-.046,.1],[-.046,.073],[-.031,.052],[0,.045],[.031,.052],[.046,.073],[.046,.1],[.064,.126]]
        .map(([x,h])=>fork(x,h)),.01,bronze,BRASS,5,true);
      // Oars shipped along the thwarts.
      const loom=[-1.75,sheer(.12)-.127,side*.215],blade=[1.45,sheer(.83)-.143,side*.164];
      farMereOar(loom,blade,mul(T.wood,1.35));
      // Secure the shipped oars to the end seats, including when this
      // same hull is laid upside down on the shore trestles.
      aside(farSeed('mere/lash'),()=>{
        for(const t of [.12,.83]){
          const x=(t-.5)*len,oar=lerp(loom,blade,(x-loom[0])/(blade[0]-loom[0]));
          const s=t===.12?.026:.065,h=t===.12?.029:.015;
          const tie=(d,r)=>at(at(oar,Z,d),Y,r);
          farMoulding([tie(-s-.011,-h),tie(-s,h*.71),tie(0,h),tie(s,h*.71),tie(s+.011,-h)],.007,T.rope,CLOTH,5);
        }
      });
    }
    farMereRing([len/2+.03,.56,0],.045,.009,T.iron,IRON,8,[1,0]);
    farMereLink([-len/2-.003,.631,0],Z,.043,.038,.009,8);
  };
  return farMereKit('rowboat',[[build,40],[build,170]]);
}
function farMereBoats(){
  const L=farMere.level,F=farMere.deck,T=farMereTone,boat=farMereBoatKit(),[,x1]=farMere.jetty;
  // Tied up along the jetty, bow toward the open water, a painter to each cleat.
  const {x:bx,z:bz,draft}=farMere.mooring;
  farPlace(boat,bx,bz,{y:L-draft,turn:-PI/2,lean:[.012,.03]});
  const rope=(a,b,dip)=>{
    const pts=[];
    for(let k=0;k<=8;k++){const t=k/8;pts.push(add(lerp(a,b,t),[0,-dip*4*t*(1-t),0]))}
    farMoulding(pts,.011,T.rope,CLOTH,4);
  };
  const rows=boat.places[0].rows;
  const onHull=(x,y,z)=>[0,4,8].map(i=>x*rows[i]+y*rows[i+1]+z*rows[i+2]+rows[i+3]);
  rope(onHull(2.18,.56,-.045),[x1-.1,F+.085,-74.7],.25);
  rope(onHull(-2.153,.631,-.043),[x1-.1,F+.085,-70.4],.18);
  // Another laid upside down on trestles on the shore east of the boathouse, for the winter.
  const ux=-94.6,uz=-61.3,ut=.22,g=farGround(ux,uz);
  farPlace(boat,ux,uz,{y:g+1.12,turn:-ut,lean:[PI,0]});
  for(const o of [-1.05,1.05]){
    const c=[ux+cos(ut)*o,g+1.12-mereSheer(.5-o/4.3)-.07,uz-sin(ut)*o],across=[sin(ut),0,cos(ut)],along=[cos(ut),0,-sin(ut)];
    block(c,mul(across,1.46),[0,.07,0],mul(along,.09),T.dark);
    for(const s of [-1,1])for(const f of [-1,1]){
      const foot=at(at(c,across,.59*s),along,.22*f);
      foot[1]=farGround(foot[0],foot[2])-.05;
      beam(at(at(c,across,.46*s),along,.04*f),foot,.05,.05,T.dark);
    }
  }
  farBox(ux-2.3,ux+2.3,uz-.9,uz+.9,g-1,g+1.2);
  {
    // Snow along its keel, sliding off down the strakes. Its edge wanders, and all round it
    // the sheet dives through the planks within a hand's breadth, clear of the laps till then.
    const R=boat.places[1].rows,world=p=>[0,4,8].map(i=>p[0]*R[i]+p[1]*R[i+1]+p[2]*R[i+2]+R[i+3]),P=[],H=[];
    const along=[0,.012,.07,.16,.26,.36,.46,.56,.66,.76,.86,.93,.988,1],across=[-1,-.95,-.72,-.36,0,.36,.72,.95,1];
    for(const f of along){
      const p=[],h=[];
      for(const a of across){
        const t=mix(.05+.08*farNoise(a*1.7+3,1.7),.93-.07*farNoise(a*1.7+3,8.1),f);
        const v=abs(a)*(.36+.3*farNoise(t*5+(a<0?40:0),2.6)),rim=min(f,1-f,.5*(1-abs(a)));
        const d=rim<.001?0:.004+.055*smooth(.01,.16,rim)*(.45+farNoise(t*4+7,a*1.6+2));
        const q=mereHull(t,v,a<0?-1:1),o=d?d+.021:-.02;
        q[1]-=o*(1-.5*v);q[2]+=o*Math.sign(a)*v;
        p.push(world(q));h.push(d);
      }
      P.push(p);H.push(h);
    }
    farMereSnowOn(P,H,tint(0x454f53),.02);
  }
  // And one sunk in the west bay, its bow up through the ice.
  farPlace(boat,-120.8,-101.4,{y:L-.52,turn:2.4,lean:[.26,-.14]});
}

// ---- The island's great dead tree. Its boughs are laid out by hand, in metres from the
// foot of the trunk (x east, y up, z toward the jetty): one reaches low over the water to
// the west, one rises east and bends to cradle the moon for whoever stands at the jetty's
// end. The rest of the crown grows from them, finer with every fork.
const farMereWidowBoughs=[
  // The trunk and its leader.
  {pts:[[0,-.35,0],[.02,.3,0],[.1,1.05,.05],[-.06,1.9,0],[.12,2.75,-.05],[.5,3.75,.05],[.33,4.95,-.15],[.95,6.25,0],[.72,7.6,.25],[1.3,8.9,.1],[1.2,10.1,.3]],
    r:[.98,.64,.5,.47,.39,.3,.24,.17,.11,.06,.012],from:5},
  {pts:[[0,1.6,0],[-.8,2.35,.2],[-1.75,3.25,.3],[-2.82,3.7,0],[-3.9,3.72,-.2],[-4.9,4.45,.05],[-5.9,4.72,.2],[-6.9,5.5,0]],
    r:[.36,.28,.235,.195,.155,.115,.07,.012],hang:[3,4]},
  {pts:[[.05,1.95,0],[.95,2.75,.25],[1.9,3.75,.15],[3,4.5,.1],[4.1,4.88,-.05],[5.2,5.15,.05],[6.15,6.1,.1],[6.55,7.2,0]],
    r:[.33,.26,.215,.17,.135,.1,.06,.012],hang:[3,4]},
  {pts:[[.1,2.5,-.05],[.1,3.3,-1.1],[.45,4,-2],[.3,4.55,-3],[.6,5.45,-3.7],[.5,6.1,-4.4]],r:[.27,.2,.16,.115,.07,.012],hang:[2,3]},
  {pts:[[-.05,2.2,.05],[-.5,3.3,.9],[-1.2,4,1.6],[-1.5,4.9,2.4],[-2.3,5.4,2.9],[-2.5,6.3,3.4]],r:[.26,.19,.15,.105,.06,.012]},
  {pts:[[.38,4.5,-.05],[-.5,5.4,.2],[-1.5,5.9,.5],[-2.3,6.9,.5],[-3.3,7.2,.6],[-3.9,8.1,.5]],r:[.2,.15,.115,.08,.045,.01]},
  {pts:[[.6,5.4,-.1],[1.6,6.7,-.5],[2.2,7.8,-.4],[3.2,8.4,-.6],[3.7,9.3,-.5]],r:[.16,.11,.08,.045,.01]},
  {pts:[[.85,6.9,.1],[0,7.9,.2],[-.7,8.5,0],[-1,9.6,.2]],r:[.11,.075,.045,.01]},
  // A limb the wind took, snapped off short.
  {pts:[[.05,2.3,0],[.55,2.75,.75],[.8,3.35,1.2]],r:[.22,.15,.12],stub:true}
];
function farMereWidowKit(){
  const T=farMereTone,bark=mul(T.bark,.86),rime=tint(0xa9b8c1),beard=tint(0x6f7876);
  let limbs=null,frost=null;
  const make=()=>{
    limbs=[];frost=[];
    const grow=(points,radii,order,from)=>{
      const n=points.length-1,l=points.slice(1).reduce((s,p,i)=>s+hypot(...sub(p,points[i])),0);
      if(order===4)return;
      const gap=[.6,.5,.36,.3][order],count=floor(l*(1-from/n)/gap);
      let side=rnd()<.5?1:-1;
      for(let i=0;i<count;i++){
        const f=mix(from,n-.12,(i+rnd(.15,.85))/count),k=min(n-1,floor(f)),root=lerp(points[k],points[k+1],f-k);
        const d=norm(sub(points[k+1],points[k])),r=mix(radii[k],radii[k+1],f-k);
        side=-side;
        // Forks leave the bough sideways, climb, and at last hook over.
        const across=norm(cross(d,abs(d[1])<.85?Y:[cos(i*2.4),0,sin(i*2.4)])),tail=1-.55*f/n;
        const L=max(.22,min(l*.52,[3.1,1.7,.85,.5][order])*tail*rnd(.6,1.25)),go=add(mul(d,rnd(.35,.8)),add(mul(across,side*rnd(.5,1)),mul(Y,rnd(-.15,.75))));
        const q=[root];
        let w=norm(go);
        const m=[4,4,3,2][order];
        for(let j=1;j<=m;j++){
          q.push(at(q[j-1],w,L/m));
          w=norm(add(w,[rnd(-.5,.5),rnd(-.3,.55)-(j>=m-1?.35:0),rnd(-.5,.5)]));
        }
        const r0=min(r*.62,[.075,.032,.015,.008][order]),rr=q.map((_,j)=>j===m?0:r0*(1-.72*j/m));
        limbs.push({points:q,radii:rr,order:order+1,parent:points,t:f/n});
        grow(q,rr,order+1,.8);
      }
    };
    for(const b of farMereWidowBoughs){
      limbs.push({points:b.pts,radii:b.r,order:0,trunk:b.from>0,stub:b.stub});
      if(!b.stub)grow(b.pts,b.r,0,b.from||1.6);
    }
    // Hoar and old lichen hanging in beards from the undersides of the boughs.
    for(const {points,radii,order,trunk,stub} of limbs.slice()){
      if(order>1||stub)continue;
      const n=points.length-1;
      for(let i=trunk?6:order?0:1;i<n;i++)for(let j=0;j<(order?1:4);j++){
        const f=rnd(),r=mix(radii[i],radii[i+1],f);
        if(rnd()<(order?.66:.2))continue;
        frost.push({points,t:(i+f)/n,r,L:rnd(.16,.62)*(order?.75:1),ice:rnd()<.22,phase:rnd(0,TAU),seeds:[rnd(),rnd(),rnd(),rnd(),rnd()]});
      }
    }
  };
  const build=lod=>{
    if(!limbs)make();
    // Every parent precedes its children. Hang them from the actual
    // centreline of this level, retaining the crown at its full reach.
    const paths=new Map();
    const weathered=(p,n,r)=>lerp(bark,rime,.26*smooth(.032,.122,r)*smooth(.46,.94,n[1])*farNoise(p[0]*1.66,p[2]*1.94));
    for(const {points,radii,order,trunk,stub,parent,t} of limbs){
      if(order>[4,3,1][lod])continue;
      const K=trunk?[16,9,6][lod]:[[9,6,4,3,3],[6,4,3,3],[4,3,3]][lod][order],steps=[[3,2,1,1,1],[2,1,1,1],[1,1,1]][lod][order];
      const wide=[0,.006,.02][lod],col=order>1?mul(bark,1.12):order?bark:weathered;
      const root=parent?farMereJoint(paths.get(parent),t):points[0];
      const path=farMereLimb(points,wide?radii.map(r=>r&&r+wide):radii,col,K,steps,trunk?5:0,root,!order&&!stub);
      paths.set(points,path);
      if(stub&&!lod){
        // Splinters round the torn heart of the lost limb.
        const e=path[path.length-1],d=norm(sub(e,path[path.length-2])),u=norm(cross(d,Y)),v=cross(d,u);
        for(let i=0;i<9;i++){
          const a=i*TAU/9,o=add(mul(u,cos(a)),mul(v,sin(a))),r=.115;
          tube(at(at(e,o,r*.62),d,-.05),at(at(e,o,r*(.5+.3*sin(i*3))),d,.1+.16*abs(sin(i*2.3+1))),.045,0,i%2?tint(0x796755):T.bark,BARK,4);
        }
        tube(at(e,d,-.06),at(e,d,.012),.112,.103,tint(0x625045),BARK,7,true);
      }
    }
    if(lod===2)return;
    for(const {points,t,r,L,ice,phase,seeds} of frost){
      const p=farMereJoint(paths.get(points),t);
      if(ice){
        for(let i=0;i<(lod?1:3);i++){
          const q=add(p,[(seeds[i]-.5)*min(.18,.68*r),-.12*r,(seeds[i+1]-.5)*min(.12,.68*r)]);
          tube(q,at(q,Y,-.68*r-L*(.35+.5*seeds[i+2])),.008+r*.04+(lod?.005:0),0,T.ice,ICE,lod?3:4);
        }
        continue;
      }
      for(let i=0;i<(lod?2:5);i++){
        const o=dir(phase+i*1.3),q=at(p,o,r*.33),l=L*(.5+seeds[i]*.8);
        const bend=at(at(q,o,.24*r+.058*l),Y,-l*.45-.66*r),tip=at(at(q,o,.17*r+.015),Y,-l-.57*r);
        farMereBlade([q,bend,tip],[min(r*.4,.013),lod?.02:.012,0],dir(phase+i),dir(phase+i+PI/2,-.1),beard,rime);
      }
    }
  };
  return farMereKit('island tree',[[build,27],[build,80],[build,Infinity]]);
}
// What was hung in it: mourning lanterns, the small, silent bells between them, and the
// remnants of a funeral garland tied from one to the other.
function farMereWidowGifts(foot){
  const T=farMereTone,brass=tint(0xad8750);
  let k=0;
  for(const {pts,r,hang} of farMereWidowBoughs){
    if(!hang)continue;
    const [tie,hook]=hang.map(i=>at(add(foot,pts[i]),Y,-r[i]*.82));
    const stem=at(tie,Y,k?-rnd(.6,.95):1.076-tie[1]),base=at(stem,Y,-.31);
    // Octagonal votives with a rolled brass foot and a dark rain
    // cap. The taller opal panes catch the eye from the jetty.
    lathe(base,[[0,-.113],[.038,-.068],[.028,-.044],[.118,-.004],[.149,.004],[.149,.027],[.113,.042],[.082,.041]],8,brass,BRASS);
    lathe(base,[[.092,.036],[.112,.146],[.093,.245]],8,tint(0xc6e4f9,1.32),LAMP);
    lathe(base,[[.08,.236],[.137,.237],[.137,.258]],8,brass,BRASS);
    lathe(base,[[.122,.248],[.161,.261],[.144,.269],[.049,.337],[.023,.347],[.016,.388],[0,.393]],8,T.iron);
    for(let j=0;j<4;j++){
      const post=at(base,dir(j*PI/2+PI/4),.122);
      tube(at(post,Y,.021),at(post,Y,.25),.012,.01,T.iron,IRON,4);
    }
    lathe(base,[[.028,.342],[.033,.356],[.022,.374],[.017,.371]],8,brass,BRASS);
    if(!k)farLight(at(base,Y,.134),[.74,1.17,1.8],6.1);
    const bell=at(hook,Y,-.6);
    const rim=at(bell,Y,-.232);
    lathe(rim,[[0,.186],[.062,.117],[.121,.004]],10,mul(brass,.42),BRASS);
    lathe(rim,[[.121,.004],[.139,0],[.14,.022],[.112,.043],[.091,.088],[.07,.176],
      [.078,.184],[.075,.197],[.038,.211],[.009,.235]],10,brass,BRASS);
    tube(bell,at(bell,Y,-.26),.009,.012,T.iron,IRON,4);
    lathe(rim,[[0,-.055],[.028,-.039],[.025,-.013],[.01,-.002]],6,brass,BRASS);
    for(const [from,to,i] of [[tie,stem,0],[hook,bell,1]]){
      wire([at(from,Y,.47*r[hang[i]]),to],.012,T.iron,IRON,5);
      // Turns of old rope over the bark.
      const p=pts[hang[i]],d=norm(sub(pts[hang[i]+1],pts[hang[i]-1])),c=add(foot,p),u=norm(cross(d,Y)),v=cross(d,u);
      for(const s of [-.022,.02])farMereHoop(at(c,d,s),u,v,r[hang[i]]*1.024,.016,9,4,CLOTH,()=>T.rope);
      skip(36);
    }
    const silk=tint(0x751c2c),cord=Array.from({length:11},(_,j)=>at(lerp(tie,hook,j/10),Y,-.557*4*j/10*(1-j/10)));
    farMoulding(cord,.014,T.rope,CLOTH,4);
    const across=norm([hook[0]-tie[0],0,hook[2]-tie[2]]),out=cross(across,Y);
    for(const j of [2,5,8]){
      const start=cord[j],drop=rnd(.287,.651);
      const tail=(i,s)=>{
        const t=i/6,w=.064*(1-.6*t),twist=1.9*t,right=add(mul(across,cos(twist)),mul(out,sin(twist)));
        return at(at(at(at(start,Y,-drop*t),across,.043*sin(t*6)),out,.059*t),right,s*w);
      };
      if(j===5){
        const seat=at(start,Y,-.224);
        tube(start,seat,.008,.009,T.iron,IRON,4);
        lathe(at(seat,Y,-.133),[[0,0],[.049,.082],[.029,.119],[.012,.14]],6,tint(0x954241),GARNET);
        lathe(at(seat,Y,-.038),[[.043,0],[.042,.033],[.008,.056]],6,brass,BRASS);
      }else for(let i=0;i<6;i++){
        const a=tail(i,-1),b=tail(i,1),c=tail(i+1,1),d=tail(i+1,-1);
        face(a,b,c,d,norm(cross(sub(b,a),sub(d,a))),silk,BROCADE,1,1/6,0,i/6);
      }
    }
    k++;
  }
}

// ---- The island: a low hump of frozen turf breaking out in rock, gripped by the roots of
// one great dead tree; a cairn on its south side with a lantern on it that nobody lights,
// and a stake at the landing.
function farMereIsle(){
  const [cx,cz]=farMere.island,T=farMereTone,tx=cx-.5,tz=cz+.6,foot=[tx,farGround(tx,tz),tz];
  const kx=cx+1.5,kz=cz-2.3,g=farGround(kx,kz);
  aside(farSeed('mere/island tree'),()=>{
    farPlace(farMereWidowKit(),tx,tz);
    farMereWidowGifts(foot);
  });
  farPillar(tx,tz,.62);
  aside(farSeed('mere/island rock'),()=>{
    // Boulders shouldering out of the turf all round the waterline, in twos and threes, the
    // landing on the south side left open.
    const rocks=[];
    const set=(a,far,w,h,d,sink=.3)=>{
      const x=cx+cos(a)*far,z=cz+sin(a)*far;
      if(hypot(x+91.7,z+105.6)<1.7+w||farMereWayDistance(x,z)<.7+w)return;
      const c=[x,farGround(x,z)+h*(.5-sink),z];
      const turn=a+rnd(-.5,.5)+PI/2,faces=farMereRock(c,[w,h,d],turn,mul(T.stone,rnd(.62,1.02)),w>.7?13:9,.28,false,c[1]+h>farMere.level+.16);
      rocks.push([c,w,h,d]);
      farMereRockWall(faces,c,turn);
    };
    for(let i=0;i<8;i++){
      const a=i*TAU/8+rnd(-.18,.18),big=rnd(.75,1.25),r=farMere.islandRadius*rnd(.93,1.03);
      set(a,r,big,rnd(.42,.68),big*rnd(.5,.75));
      set(a+rnd(.2,.32),r*rnd(.96,1.12),rnd(.35,.62),rnd(.24,.42),rnd(.3,.5),.4);
      if(i%2)set(a-rnd(.18,.3),r*rnd(1.02,1.16),rnd(.25,.5),rnd(.18,.34),rnd(.25,.45),.45);
    }
    // Two shelves of the same rock higher up, in the angles of the roots.
    set(1.95,2.6,1.15,.5,.8,.55);set(-.35,2.7,.95,.42,.7,.55);
    // How high the ground or the stone on it stands at (x, z).
    const lie=(x,z)=>{
      let y=max(farGround(x,z),farMere.level-.12);
      for(const [c,w,h,d] of rocks){const q=hypot((x-c[0])/w,(z-c[2])/max(w*.8,d));if(q<.8)y=max(y,c[1]+h*.74*sqrt(1-q*q))}
      return y;
    };
    // The roots: buttresses at the bole, then long fingers over turf and stone to the water.
    for(let i=0;i<11;i++){
      const a=i*TAU/11+rnd(-.16,.16),long=i%3===1,far=long?rnd(4.6,5.9):rnd(2.1,3.4),r=rnd(.19,.27),wind=rnd(-.35,.35);
      if(cos(a-atan2(kz-tz,kx-tx))>.93)continue;
      const at2=(t,h)=>{
        const f=a+wind*sin(t*4+i)*.55*min(1,t*2),q=mix(.42,far,t),x=tx+cos(f)*q,z=tz+sin(f)*q;
        return [x,h===undefined?lie(x,z)+r*(.62-.75*t):foot[1]+h,z];
      };
      const n=long?6:4,pts=[at2(0,.95),at2(.1,.42)];
      for(let j=1;j<=n;j++)pts.push(at2(.1+.9*j/n));
      pts[n+1][1]-=.16;
      const path=farMereLimb(pts,pts.map((_,j)=>r*(j?1-.86*(j-1)/n:1.1)),mul(T.bark,.9),8,2,0,pts[0],true);
      // One fork off each.
      const s=path[floor(path.length*.55)],b=a+(i%2?.62:-.62),L=rnd(.8,1.6);
      const e=[1,2].map(j=>{const x=s[0]+cos(b)*L*j/2,z=s[2]+sin(b)*L*j/2;return [x,lie(x,z)+(j===1?.045:-.07),z]});
      farMereLimb([s,...e],[r*.5,r*.3,.012],mul(T.bark,.9),5);
    }
  });
  // The cairn: flat stones stacked to a man's waist, a dark lantern on top.
  let y=g-.03;
  aside(farSeed('mere/cairn stones'),()=>{
    for(let i=0;i<8;i++){
      const r=.47-i*.037,h=rnd(.062,.088);
      farMereRock([kx+rnd(-.05,.05),y+h*.62,kz+rnd(-.05,.05)],[r*rnd(.88,1.12),h*1.04,r*rnd(.8,1)],rnd(0,TAU),mul(T.stone,rnd(.6,1.05)),15,.6,true);
      y+=h*1.62;
    }
    y+=.03;
  });
  farMereLantern([kx,y+.19,kz],false,1);
  aside(farSeed('mere/cairn'),()=>{
    // The unlit lantern rests on a brass tray. Old offerings hang from its rim on short
    // cords, each a worn token or two.
    const bronze=tint(0x946539),rim=tint(0xc19859);
    lathe([kx,y-.081,kz],[[.088,0],[.117,.042],[.214,.069],[.217,.091],[.16,.096],[0,.096]],14,bronze,BRASS);
    farMereHoop([kx,y+.014,kz],X,Z,.214,.009,14,4,BRASS,()=>rim);
    for(let i=0;i<7;i++){
      // Short bronze hooks hold the tokens beyond the shelf of
      // stone. A string straight off the tray buries them in it.
      const d=dir(i*TAU/7+rnd(-.25,.25)),hook=at([kx,y-.006,kz],d,.206),top=at(at(hook,d,.115),Y,-.013);
      const end=at(at(top,Y,-rnd(.106,.231)),d,.011);
      roomPipe([hook,at(at(hook,d,.067),Y,-.003),at(at(hook,d,.103),Y,.008),top],t=>t===1?.005:.009,bronze,BRASS,5);
      tube(top,end,.005,.005,i%3?T.rope:tint(0x812232),CLOTH,4);
      tube(at(end,d,-.005),at(end,d,.005),.025,.024,mul(rim,rnd(.5,1)),BRASS,8,true);
      roomPipe([at(end,d,.004),at(end,d,.008)],.012,bronze,BRASS,4,true);
      if(i%3===0)tube(at(at(end,Y,.052),d,-.004),at(at(end,Y,.052),d,.004),.014,.013,T.iron,IRON,6,true);
    }
  });
  farPillar(kx,kz,.48);
  // The stake at the landing, with an iron ring.
  const sx=-91.25,sz=-105.2,sg=farGround(sx,sz);
  tube([sx,sg-.4,sz],[sx+.04,sg+.85,sz-.02],.075,.06,T.pile,WOOD,7,true);
  farMereRing([sx+.03,sg+.62,sz-.09],.07,.012,T.iron,IRON,8,[0,1]);
  aside(farSeed('mere/landing'),()=>{
    // A torn length of the same red cloth on the shoreward post.
    const p=[sx+.036,sg+.74,sz-.02],wool=tint(0x722635);
    tube(at(p,Y,-.044),at(p,Y,.019),.072,.071,wool,BROCADE,8);
    for(const s of [-1,1]){
      const hem=(i,e)=>add(p,[.057+.024*i+.008*sin(i*1.7),.002-i*(.051+.014*s)+e*.01,s*.029+e*.018+.023*sin(i*.9)]);
      for(let i=0;i<6;i++){
        const a=hem(i,-1),b=hem(i,1),c=hem(i+1,1),d=hem(i+1,-1);
        face(a,b,c,d,norm(cross(sub(b,a),sub(d,a))),wool,BROCADE,1,1/6,0,i/6);
      }
    }
  });
  farPillar(sx,sz,.1);
}

// ---- The stepping stones from the promontory to the island's landing: eight flat-topped
// stones a stride apart, each with a collar of ice. They are walked as one narrow way
// from stone to stone; between them the water is too deep to wade.
function farMereStones(){
  const L=farMere.level,[sa,sb]=farMere.stones,[cx,cz]=farMere.island,T=farMereTone;
  // The island's dry foot along the line.
  let end=sb.slice();
  const d=norm([cx-sb[0],0,cz-sb[1]]);
  for(let k=0;k<40&&farMereDepth(end[0],end[1])>-.06;k++)end=[end[0]+d[0]*.15,end[1]+d[2]*.15];
  const n=8,way=[[sa[0]-d[0]*.4,sa[1]-d[2]*.4,farGround(sa[0]-d[0]*.4,sa[1]-d[2]*.4)]];
  for(let i=0;i<n;i++){
    const t=(i+.75)/(n+.5),side=.24*sin(i*1.9+.5);
    const x=mix(sa[0],end[0],t)+d[2]*side,z=mix(sa[1],end[1],t)-d[0]*side,top=L+rnd(.14,.21);
    const rx=rnd(.36,.46),rz=rnd(.34,.44),col=mul(T.stone,rnd(.8,1.15));
    // Split slabs retain the original rise and random sequence of the stones.
    aside(seed,()=>{
      const a0=rnd(0,TAU),N=11;
      const rim=Array.from({length:N},(_,j)=>{
        const a=a0+j*TAU/N,r=rnd(.86,1.12);
        return [cos(a)*rx*r,sin(a)*rz*r];
      });
      const ring=(s,h,w)=>rim.map(([dx,dz])=>[x+dx*s,h+rnd(-w,w),z+dz*s]);
      const base=ring(1.12,L-.18,.04),lip=ring(1,top-.068,.021),cap=ring(.84,top,.009);
      const rime=lerp(col,tint(0x8d919a),.3),centre=[x,top,z];
      // Small windrows on the lee edges follow the cap's own fan.
      // Leave the centre of each tread worn down to the stone.
      const P=[],H=[];
      for(let j=0;j<=N;j++){
        const a=cap[j%N],s=farNoise(a[0]*3.1,a[2]*3.1),gust=farNoise(a[0]*9,a[2]*9);
        const h=.042*max(0,s+.27*(a[0]-x)+.18*(gust-.5)-.54);
        P.push([.79-.29*s,.75+.2*gust,.998].map((t,k)=>at(lerp(centre,a,t),Y,k===1&&h?h:-.003)));
        H.push([0,h,0]);
      }
      farMereSnowOn(P,H,rime,.012);
      for(let j=0;j<N;j++){
        const k=(j+1)%N,n=norm([rim[j][0],0,rim[j][1]]);
        face(base[j],base[k],lip[k],lip[j],n,mul(col,.57),ROCK,.21,.28,j*.21,i);
        face(lip[j],lip[k],cap[k],cap[j],norm(add(n,Y)),col,ROCK,.21,.086,j*.21,i+.28);
        for(const v of [[x,top,z],cap[k],cap[j]])V(v,Y,v[0],v[2],rime,ROCK);
      }
    });
    skip(1+11*5);
    skip(18);
    // A jagged collar of ice frozen to each stone, and a few loose plates beside it.
    aside(farSeed('mere/shards'+i),()=>{
      const heart=tint(0x2b3843),white=tint(0x9db4c0),y=L+.03;
      const jagged=(r,k)=>{const t=rnd(0,TAU);return Array.from({length:k},(_,j)=>{const a=t+(j+rnd(-.3,.3))*TAU/k,q=r*rnd(.72,1.16);return [cos(a)*q,sin(a)*q]})};
      farMereCollar(x,z,rx+.1);
      for(let k=0;k<5;k++){
        const a=rnd(-.9,.9)+(k%2?0:PI),far=rnd(.72,1.25),xx=x+cos(a)*far,zz=z+sin(a)*far*.8,r=rnd(.09,.24);
        if(farMereDepth(xx,zz)<.5)continue;
        const n=norm([rnd(-.12,.12),1,rnd(-.12,.12)]),u=norm(cross(n,Z));
        farMereFloe([xx,y-.008,zz],jagged(r,5),u,cross(n,u),n,.045,mul(heart,rnd(.8,1.5)),white);
      }
    });
    way.push([x,z,top]);
  }
  way.push([end[0]+d[0]*.3,end[1]+d[2]*.3,farGround(end[0]+d[0]*.3,end[1]+d[2]*.3)]);
  farMere.way=way;
}

// ---- Reeds and sedge. Reeds stand in the shallows and on the wet margin in stands, their
// plumes all blown one way; reedmace grows among them; frozen sedge stands in tussocks
// along the banks. Each kit draws its plants once, so every level shows the same clump.

// A blade along points, w its half-width at each (0 makes a point), lying across side and
// turning from color c0 at the root to c1 at the tip.
function farMereBlade(points,w,side,n,c0,c1,m=GRASS){
  const last=points.length-1;
  for(let i=1;i<=last;i++){
    const t0=(i-1)/last,t1=i/last,p=points[i-1],q=points[i],ca=lerp(c0,c1,t0),cb=lerp(c0,c1,t1);
    const a=at(p,side,-w[i-1]),b=at(p,side,w[i-1]),c=at(q,side,w[i]);
    if(w[i-1]){V(a,n,0,t0,ca,m);V(b,n,1,t0,ca,m);V(c,n,1,t1,cb,m)}
    if(w[i]){V(a,n,0,t0,ca,m);V(c,n,1,t1,cb,m);V(at(q,side,-w[i]),n,0,t1,cb,m)}
  }
}
// The common reed: thin stems out of dark ice, narrow leaves streaming down the wind and a
// feathery plume nodding over the same way. A few stems have snapped and hang by a strip.
function farMereReedKit(name,tall,stems,spread){
  const T=farMereTone,rime=tint(0xaeb7bd);
  let plants=null;
  const make=()=>Array.from({length:stems},(_,j)=>{
    const f=rnd(0,TAU),r=sqrt(rnd())*spread,h=tall*rnd(.66,1.1)*(1-.22*r/spread);
    return {base:[cos(f)*r,-.1,sin(f)*r],h,face:rnd(0,PI),bend:rnd(1.5,2.3),
      lean:[cos(f)*rnd(0,.1)+rnd(.02,.13),sin(f)*rnd(0,.1)+rnd(-.05,.05)],
      col:mul(T.straw,rnd(.5,1.12)),snap:j%7===3?rnd(.42,.68):1,plume:j%4!==1,size:rnd(.78,1.2),
      leaves:Array.from({length:3},()=>[rnd(.24,.72),rnd(-.8,.8),rnd(.26,.5),rnd(.3,1)])};
  });
  const build=lod=>{
    plants??=make();
    for(let j=0;j<stems;j+=lod===2?2:1){
      const s=plants[j],{h,col}=s,foot=mul(col,.3),pale=lerp(col,rime,.4);
      const p=t=>[s.base[0]+s.lean[0]*h*t**s.bend,s.base[1]+h*t,s.base[2]+s.lean[1]*h*t**s.bend];
      const W=[.0065,.007,.013][lod],steps=[3,3,1][lod],stem=Array.from({length:steps+1},(_,i)=>p(s.snap*i/steps));
      stem[0][1]=-.24; // through the ice on the downhill side of the clump
      for(const turn of lod||j%2?[s.face]:[s.face,s.face+PI/2])
        farMereBlade(stem,stem.map((_,i)=>W*(1-.55*s.snap*i/steps)),dir(turn),dir(turn+PI/2,.12),foot,col);
      if(s.snap<1){
        // The broken top hangs down the wind from the fold.
        const q=stem[steps],L=h*(1-s.snap)*.8,end=add(q,[L*.55,-L*(.35+.6*s.leaves[0][3]),L*s.leaves[0][1]*.4]);
        farMereBlade([q,end],[W*.7,W*.3],Z,norm([.3,.25,1]),col,pale);
        continue;
      }
      // Leaves spring from the joints of the stem, stream out and droop.
      for(const [t,yaw,L,droop] of s.leaves.slice(0,[3,2,1][lod])){
        const o=dir(yaw),root=farMereJoint(stem,t),side=dir(yaw+PI/2),k=[.0095,.011,.022][lod];
        const q=u=>add(root,[o[0]*L*u*.8,L*(.62*u-(.4+.75*droop)*u*u),o[2]*L*u*.8]);
        const pts=[[root,q(.25),q(.6),q(1)],[root,q(.45),q(1)],[root,q(.75)]][lod];
        farMereBlade(pts,[[k*.5,k,k*.7,0],[k,k*.8,0],[k,0]][lod],side,norm([-o[0]*.5,.42,-o[2]*.5+.5]),mul(col,.8),pale);
      }
      if(!s.plume)continue;
      // The plume: a nodding rachis with its strands combed over to one side.
      const top=stem[steps],L=.24*s.size,nod=.35+.5*s.leaves[1][3];
      const rach=u=>add(top,[L*(.14*u+nod*u*u),L*(.9*u-nod*.75*u*u),L*.14*sin(s.face)*u]);
      const husk=lerp(mul(T.plume,.38+.34*s.size),rime,.05),tip=lerp(husk,rime,.32);
      const spine=[farMereJoint(stem,.986),...(!lod?[.3,.67,1.08]:[.51,1.08]).map(rach)];
      const w=[[.003,.007,.005,0],[.005,.011,0],[.012,.027,0]][lod];
      farMereBlade(spine,w,dir(s.face),dir(s.face+PI/2,.12),lerp(col,husk,.5),tip);
      // Every spray grows from the drawn spine. In the distance the
      // same four triangles form one tapered head and a single spray.
      const sprays=[16,10,1][lod];
      for(let i=0;i<sprays;i++){
        const u=lod===2?.45:i/sprays,root=farMereJoint(spine,u),k=floor(24*u);
        const f=k*2.4+s.face*3,z=sin(f),l=L*(.49-.27*u)*(.52+.69*farHash(k,j));
        const end=add(root,[l*(.31+.56*u+.2*cos(f)),l*(.73-1.12*u+.33*cos(f)),l*z*.44]);
        const side=norm([-.4,.8,.45*z+.1]),n=norm([-.2,.1,z>0?1:-1]);
        // Four of the nearest sprays bow out and then fold under
        // the wind. The finer ones taper straight to a point.
        if(!lod&&i%4===0){
          const bend=at(lerp(root,end,.51),Y,l*.18);
          farMereBlade([root,bend,end],[.002,.006,0],side,n,husk,tip);
        }else farMereBlade([root,end],[[.0055,.008,.026][lod],0],side,n,husk,tip);
      }
    }
  };
  return farMereKit(name,[[build,7],[build,20],[build,90]],{shadow:false});
}
// Reedmace: long strap leaves standing in a fan, some folded at a kink, and here and there
// a stalk with a brown velvet head, rime on its shoulder.
function farMereMaceKit(name){
  const T=farMereTone,rime=tint(0xaeb7bd);
  let leaves=null,stalks=null;
  const build=lod=>{
    leaves??=Array.from({length:34},(_,j)=>{
      const f=rnd(0,TAU),r=sqrt(rnd())*.26,g=f+rnd(-.7,.7);
      return {base:[cos(f)*r,-.08,sin(f)*r],o:dir(g),h:rnd(.8,1.75),out:rnd(.1,.42),twist:rnd(-.5,.5),
        col:mul(T.straw,rnd(.42,1.02)),kink:j%5===2?rnd(.45,.75):0,drop:rnd(.4,1.1)};
    });
    stalks??=Array.from({length:6},(_,j)=>{
      const f=j*TAU/6+rnd(-.4,.4),r=rnd(.04,.24);
      return {base:[cos(f)*r,-.08,sin(f)*r],h:rnd(1.25,2.05),lean:[rnd(-.1,.14),rnd(-.1,.1)],len:rnd(.13,.19),
        r:rnd(.0115,.0145),col:mul(T.straw,rnd(.6,1)),head:mul(T.head,rnd(.75,1.25))};
    });
    for(let j=0;j<leaves.length;j+=[1,1,3][lod]){
      const s=leaves[j],{o,h,out,col}=s,side=norm(add(dir(atan2(o[2],o[0])+PI/2),mul(o,s.twist)));
      const q=t=>{
        const u=s.kink&&t>s.kink?s.kink:t,p=add(s.base,[o[0]*h*out*u*u,h*u*(1-.16*u),o[2]*h*out*u*u]);
        if(u===t)return p;
        const d=(t-u)*h;
        return add(p,[o[0]*d*.6,-d*s.drop,o[2]*d*.6]);
      };
      const stops=lod===2?[0,s.kink||.55,1]:s.kink?[0,s.kink*.5,s.kink,s.kink+.015,1]:lod?[0,.5,1]:[0,.3,.58,.82,1];
      const w=[.009,.01,.021][lod],pts=stops.map(q);
      pts[0][1]=-.18;
      farMereBlade(pts,stops.map(t=>t===1?0:w*(1-.45*t*t)),side,norm(add(mul(o,-.9),[0,s.kink?.3:.22,0])),mul(col,.32),lerp(col,rime,.28));
    }
    for(const s of lod===2?stalks.slice(0,4):stalks){
      const p=t=>[s.base[0]+s.lean[0]*s.h*t*t,s.base[1]+s.h*t,s.base[2]+s.lean[1]*s.h*t*t];
      const W=[.006,.007,.014][lod],foot=mul(s.col,.35),h0=p(1),up=norm(sub(p(1),p(.9))),root=at(p(0),Y,-.1);
      for(const v of lod===2?[X]:[X,Z])farMereBlade(lod?[root,h0]:[root,p(.5),h0],lod?[W,W*.7]:[W,W*.85,W*.7],v,v===X?Z:X,foot,s.col);
      const L=s.len,r=s.r*(lod===2?1.5:1),k=[7,4,3][lod],top=at(h0,up,L),tone=lerp(s.head,rime,.36);
      if(lod===2){tube(h0,top,r,r*.9,s.head,CLOTH,3);continue}
      const rings=lod?[[-.012,0],[.052,1],[.91,.95],[1,0]]:[[-.012,0],[.03,.82],[.12,1],[.83,1],[.94,.86],[.981,.57],[1,0]];
      for(let i=1;i<rings.length;i++)
        tube(at(h0,up,L*rings[i-1][0]),at(h0,up,L*rings[i][0]),r*rings[i-1][1],r*rings[i][1],i===rings.length-1?tone:s.head,CLOTH,k);
      const spike=at(top,up,L*.62);
      for(const v of [X,Z])farMereBlade([at(top,up,-.01),spike],[W*.55,0],v,v===X?Z:X,s.col,lerp(s.col,rime,.5));
    }
  };
  return farMereKit(name,[[build,5],[build,22],[build,90]],{shadow:false});
}
// A tussock of sedge: fine blades arching out of a mat of old thatch, their tips white with
// rime.
function farMereSedgeKit(name,tone,L){
  const rime=tint(0xb3bcc2);
  let blades=null;
  const build=lod=>{
    blades??=Array.from({length:46},(_,j)=>{
      const f=j*2.39996+rnd(-.35,.35),old=j%4===3;
      return {f,r:rnd(.02,.12),L:L*rnd(.55,1.1)*(old?.5:1),up:old?rnd(.12,.4):rnd(.7,1.35),out:rnd(.3,.75),
        fall:old?rnd(.35,.55):rnd(.35,1.05),col:mul(tone,old?rnd(.32,.55):rnd(.55,1.15))};
    });
    // Last year's growth lies matted round the root.
    if(lod<2)for(let i=0;i<(lod?6:15);i++){
      const a=i*2.4,r=.13+.09*((i*5)%7)/6,o=dir(a),p=[o[0]*.015,-.135,o[2]*.015];
      farMereBlade([p,[o[0]*r*.55,.064+.019*(i%3),o[2]*r*.55],[o[0]*r,-.035,o[2]*r]],[.026,.019,0],dir(a+PI/2),norm([o[0]*.5,1,o[2]*.5]),mul(tone,.24),mul(tone,.3+.5*farHash(i,3)));
    }
    for(let j=0;j<blades.length;j+=[1,2,4][lod]){
      const s=blades[j],o=dir(s.f),side=dir(s.f+PI/2),w=[.0052,.009,.016][lod];
      const q=t=>add([o[0]*s.r,t?.045:-.186,o[2]*s.r],[o[0]*s.L*(s.out*t+.2*t*t),s.L*(s.up*t-s.fall*t*t),o[2]*s.L*(s.out*t+.2*t*t)]);
      const stops=[[0,.24,.46,.7,1],[0,.45,1],[0,.5,1]][lod];
      farMereBlade(stops.map(q),stops.map(t=>t===1?0:w*(1-.5*t)),side,norm([o[0]*-.45,.5,o[2]*-.45]),mul(s.col,.34),lerp(s.col,rime,.42));
    }
  };
  return farMereKit(name,[[build,5],[build,20],[build,65]],{shadow:false});
}
// Distance from the way over the stepping stones.
function farMereWayDistance(x,z){
  const W=farMere.way||[];
  let best=99;
  for(let k=1;k<W.length;k++)best=min(best,segmentDistance(x,z,W[k-1][0],W[k-1][1],W[k][0],W[k][1]));
  return best;
}
function farMereShoreLife(){
  const L=farMere.level,T=farMereTone;
  const reeds=[farMereReedKit('reeds',1.85,20,.34),farMereReedKit('tall reeds',2.35,20,.42),farMereMaceKit('reedmace')];
  const sedge=[farMereSedgeKit('sedge',T.sedge,.62),farMereSedgeKit('pale sedge',tint(0x8f8977),.85)];
  const marsh=(x,z)=>{
    let m=0;
    for(const [bx,bz,r] of farMere.shallows)m=max(m,1-smooth(r*.5,r*1.15,hypot(x-bx,z-bz)));
    return m;
  };
  const towpath=(x,z,r)=>{
    if(x<-66||z<-113||z>-77)return false;
    if(hypot(x+63.6,z+96)<1.2+r||segmentDistance(x,z,-64.73,-100.486,-64.73,-103.686)<.71+r)return true;
    const path=farMere.towpath;
    for(let j=1;j<path.length;j++){
      if(segmentDistance(x,z,...path[j-1],...path[j])<r)return true;
    }
    return false;
  };
  for(let i=0;i<9000;i++){
    const x=rnd(-128,-60),z=rnd(-120,-56),k=floor(rnd(0,3)),turn=rnd(0,TAU),size=rnd(.75,1.2),keep=rnd();
    const d=farMereDepth(x,z);
    if(d<-.45||d>.8)continue;
    if(farMereUnder(x,z,.75)||farMereWayDistance(x,z)<1.2)continue;
    if(abs(x-farMere.boathouse[0])<2.2&&z<-60&&z>-76)continue;
    const stand=smooth(.4,.6,farFbm(x*.09-3,z*.09+6,3)),wet=d>-.12?1:.3;
    const want=wet*mix(stand*.8,1,marsh(x,z)*.85)*(d<.62?1:.5);
    if(keep>want*.85||towpath(x,z,1.374))continue;
    // Reedmace keeps to beds of its own; every reed plume streams down the same wind.
    const bed=farFbm(x*.16+21,z*.16-4,2)+(k-1)*.07,mace=bed>.515;
    farPlace(mace?reeds[2]:reeds[marsh(x,z)>.5&&k?1:k%2],x,z,
      {y:max(farGround(x,z),L+.03),turn:mace?turn:.45+(turn/TAU-.5)*1.7,scale:size*(.8+.25*smooth(.42,.62,bed+.1*k))});
  }
  for(let i=0;i<5000;i++){
    const x=rnd(-131,-57),z=rnd(-123,-53),k=floor(rnd(0,2)),turn=rnd(0,TAU),size=rnd(.7,1.35),keep=rnd();
    const d=farMereDepth(x,z);
    if(d<-1.1||d>.3||farMereUnder(x,z,.55)||farMereWayDistance(x,z)<.7)continue;
    if(farMereEdge(x,z)<-7)continue;
    const want=(d>-.5?.7:.3)*(.4+.6*smooth(.35,.6,farFbm(x*.15+8,z*.15-1,2)));
    if(keep>want||towpath(x,z,.648))continue;
    farPlace(sedge[k],x,z,{y:max(farGround(x,z),L+.04),turn,scale:size});
  }
}

// ---- What else the shore holds: the stumps of an older jetty in the west, a tree fallen
// into the water from the south-west bank with its limbs up through the ice, an oar left
// in the marsh ice, and nets on a drying rack west of the boathouse.
function farMereRelics(){
  const L=farMere.level,T=farMereTone;
  for(let i=0;i<8;i++){
    const x=-124.8+i*1.65+rnd(-.2,.2),z=-86.2+i*.25+rnd(-.2,.2),g=farGround(x,z),h=L+rnd(.1,1.15);
    if(rnd()<.15)continue;
    const top=[x+rnd(-.05,.05),h,z+rnd(-.05,.05)];
    const foot=[x,g-.3,z],a=rnd(.09,.12),r=rnd(.06,.1);
    skip(2);
    const spike=[x+rnd(-.04,.04),h+rnd(.05,.16),z];
    skip(2);
    // Water-blackened to the tide mark, with a ragged crown of
    // pale, split grain. Retain the tallest splinter on each pile.
    const u=norm([spike[0]-top[0],0,spike[2]-top[2]]),v=cross(u,Y);
    const ring=(p,b)=>Array.from({length:9},(_,j)=>at(at(p,u,b*cos(j*TAU/9)),v,b*sin(j*TAU/9)));
    const t=(L+.12-foot[1])/(h-foot[1]),rim=ring(top,r).map((p,j)=>at(p,Y,-.095+.09*farHash(i,j)));
    rim[0]=spike;
    const tone=[T.dark,T.pile,mul(T.grey,.8),tint(0xaa9472),T.dark];
    farMereSkin([ring(foot,a),ring(lerp(foot,top,t),mix(a,r,t)),ring(at(top,Y,-.14),r),rim,ring(top,0)],
      (k,j)=>mul(tone[k],.79+.34*farHash(i,j)),WOOD,1,TAU*a);
    // One last turn of hemp, trailing into the ice.
    if(i===2)aside(farSeed('mere/pile'),()=>{
      const centre=lerp(top,foot,.24/(h-foot[1])),rope=mul(T.straw,.85);
      for(const d of [0,-.032])farMereRing(at(centre,Y,d),r+.009,.018,rope,CLOTH,9);
      farMoulding([at(centre,Z,r),at(at(centre,Z,r+.08),Y,-.04),[x+.24,L+.38,z+.17],[x+.19,L-.08,z+.19]],.017,rope,CLOTH,5);
    });
  }
  // The fallen tree: a skeleton laid along the ground toward the water and slightly down,
  // so the far end goes under.
  aside(farSeed('mere/fallen tree'),()=>{
    const base=[-113.6,0,-117.4];
    base[1]=farGround(base[0],base[2])+.18;
    const toward=norm([1,-.035,.82]),side=norm(cross(toward,Y)),up=cross(side,toward);
    const segs=farTreeSkeleton('spar').map(([a,b,ra,rb,o])=>{
      const m=p=>add(base,add(add(mul(side,p[0]),mul(toward,p[1]+.25)),mul(up,p[2])));
      return [m(a),m(b),ra,rb,o];
    });
    farTreeEmit(segs,1,mul(T.bark,1.05));
    // The root plate, torn up on edge with the frozen turf still packed between the roots.
    for(let j=0;j<8;j++){
      const f=j*2.4,far=j?rnd(.25,.72):0,c=at(at(at(base,toward,rnd(-.4,-.2)),side,cos(f)*far),up,sin(f)*far*.9);
      farMereRock(c,[rnd(.2,.3),rnd(.32,.5),rnd(.34,.5)],atan2(toward[2],toward[0])+rnd(-.3,.3),mul(tint(0x2f2923),rnd(.7,1.2)),14,.7,true,c[1]>base[1]+.2);
    }
    const scar=tint(0x99764f),bark=mul(T.bark,.85);
    const torn=(p,n,r)=>lerp(bark,scar,.72*(1-smooth(.01,.045,r))+.19*max(0,n[1]));
    for(let j=0;j<15;j++){
      const f=j/15*TAU+rnd(-.25,.25),far=rnd(.85,1.65),o=add(mul(side,cos(f)),mul(up,sin(f))),out=q=>at(at(base,o,far*q),toward,-.22-rnd(-.05,.34)*q);
      const pts=[at(base,toward,.35),out(.3),out(.68),at(out(1),up,rnd(-.25,.1))];
      if(pts[3][1]<farGround(pts[3][0],pts[3][2])-.3)continue;
      const r=rnd(.07,.14);
      const path=farMereLimb(pts,[r*1.2,r,r*.5,0],torn,6);
      if(j%2)farMereLimb([path[4],at(at(path[4],o,.24),up,rnd(-.3,.3)),at(at(path[4],o,.5),up,rnd(-.4,.2))],[r*.4,r*.25,0],torn,4,1);
      // Fine torn roots spill forward from the plate. Run each
      // tendril out of the solid root, then double back under it.
      const t=cross(o,toward);
      for(let k=3;k<=5;k+=2){
        const curl=.11+.15*farHash(j,k),s=(j+(k-3)/2)%2?-1:1;
        const p=path[k],a=at(at(p,toward,-curl*(k===3?1.64:.82)),t,s*.07);
        const b=at(at(a,t,s*curl),o,.16*farHash(k,j));
        const q=at(at(at(b,t,s*curl*.62),up,-curl*(.34+.67*farHash(j+1,k))),toward,.085);
        aside(j,()=>farMereLimb([p,a,b,q],[r*.26,.019,.012,0],torn,3));
      }
    }
    farPillar(base[0],base[2],.7);
  });
  // An oar in the marsh ice, with one edge of its blade showing.
  farMereOar([-72.8,L+.05,-81.4],[-70.2,L+.03,-82.9],mul(T.wood,.95),[.4,1,.7]);
  // The drying rack.
  const rx=-109.2,rz=-59.9,g=farGround(rx,rz);
  for(const o of [-1.25,1.25]){
    tube([rx,g-.3,rz+o],[rx,g+1.85,rz+o],.06,.05,T.pile,WOOD,7,true);
    farPillar(rx,rz+o,.08);
  }
  tube([rx,g+1.8,rz-1.45],[rx,g+1.8,rz+1.45],.035,.035,T.dark,WOOD,6);
  farMereNet([rx+.04,g+1.78,rz-1.2],[rx+.04,g+1.78,rz+1.2],1.25,T.cloth);
  farMereNet([rx-.06,g+1.78,rz-1.1],[rx-.06,g+1.78,rz+1.0],.9,mul(T.cloth,1.3),true);
  aside(farSeed('mere/drying rack'),()=>{
    for(const [x,z] of [[.04,-1.2],[.04,1.2],[-.06,-1.1],[-.06,1]]){
      farMoulding([[rx+x,g+1.776,rz+z],[rx+x*.64,g+1.827,rz+z],[rx,g+1.834,rz+z],
        [rx-x*.67,g+1.817,rz+z],[rx,g+1.764,rz+z],[rx+x,g+1.776,rz+z]],.011,T.rope,CLOTH,4);
    }
  });
}

// ---- Where one can walk: the boards, the floors in the boathouse, the way over the
// stepping stones, and the ice, which holds wherever it is.
function farMereFloors(){
  const L=farMere.level,F=farMere.deck,B=farMere.boardwalk,[x0,x1,z0,z1]=farMere.jetty,[cx,cz]=farMere.boathouse;
  farFloor((x,z)=>{const d=farMereDepth(x,z);return d>-.12&&d<farMereIceLimit(x,z)?L+.04:null},[-129,-59,-121,-56]);
  farFloor((x,z)=>{
    for(let k=1;k<B.length;k++)if(segmentDistance(x,z,B[k-1][0],B[k-1][1],B[k][0],B[k][1])<.66)return F;
    return null;
  },[-100,-56.5,-80,-66]);
  farFloor((x,z)=>x>=x0-.12&&x<=x1&&z<=z0&&z>=z1?F:null,[x0-.12,x1,z1,z0]);
  farFloor((x,z)=>{
    const u=abs(x-cx),w=z-cz;
    return u<=2.6&&w<=4.2&&(w>=1||(w>=-4.2&&u>=1.55))?F:null;
  },[cx-2.6,cx+2.6,cz-4.2,cz+4.2]);
  const W=farMere.way;
  farFloor((x,z)=>{
    let best=null,near=.34;
    for(let k=1;k<W.length;k++){
      const [ax,az,ay]=W[k-1],[bx,bz,by]=W[k],dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz));
      const dist=hypot(x-ax-dx*t,z-az-dz*t);
      if(dist<near){near=dist;best=mix(ay,by,t)}
    }
    return best;
  },[min(...W.map(p=>p[0]))-.5,max(...W.map(p=>p[0]))+.5,min(...W.map(p=>p[1]))-.5,max(...W.map(p=>p[1]))+.5]);
}

// ---- The mirror. While the viewer is on the far side near the Mere, or looking at it from
// a little further off, the water's level is set and the renderer draws the reflection
// pass for it; elsewhere it is cleared, so the pass runs only here. Near the water it stays
// set whichever way the viewer faces, since it also keeps them out of the deep water.
far.onFrame.push(({eye,forward,region})=>{
  const L=farMere.level,[cx,cz]=farMere.middle,dx=cx-eye[0],dz=cz-eye[2],d=hypot(dx,dz);
  let want=null;
  if(region===1){
    if(d<54)want=L;
    else if(d<130){
      const f=hypot(forward[0],forward[2])||1,cosA=(forward[0]*dx+forward[2]*dz)/(f*d);
      if(cosA>cos(min(PI*.49,.95+Math.asin(min(1,38/d)))))want=L;
    }
  }
  if(want===far.waterLevel||(want===null&&far.waterLevel!==L))return false;
  far.waterLevel=want;far.waterBox=want===null?null:farMere.box;
  far.waterInView=want===null?null:farMereInView;
  far.waterCover=want===null?null:farMereCover;
  return true;
});
