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
// Signed distance to the shoreline in metres: positive over the water, negative ashore.
function farMereEdge(x,z){
  const L=farMereLine(),n=L.length;
  let best=Infinity,inside=false;
  for(let i=0,j=n-1;i<n;j=i++){
    const [ax,az]=L[j],[bx,bz]=L[i];
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
    best=min(best,segmentDistance(x,z,ax,az,bx,bz));
  }
  return inside?best:-best;
}
// How far out from the island's dry ground (0 at its edge, below 0 on it), in metres.
function farMereIsland(x,z){
  const [cx,cz]=farMere.island,a=atan2(z-cz,x-cx);
  const r=farMere.islandRadius*(1+.16*(farNoise(cos(a)*1.6+7,sin(a)*1.6-3)-.5)*2);
  return hypot(x-cx,z-cz)-r;
}
// How deep the snow lies at (x, z), s metres out from the shoreline: a broken bank of it all
// along the water's edge and long tongues out over the ice, streaming down the wind. Below
// zero is bare.
function farMereDrift(x,z,s){
  const bank=exp(-(((s+.25)/1.15)**2))*smooth(.33,.53,farFbm(x*.17-7,z*.17+13,3))*(.6+.4*farNoise(x*.8,z*.8+5));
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
      if(s>-3&&s<1.5)C[k*4+3]=max(C[k*4+3],floor(255*(1-smooth(.5,3,abs(s+.6)))*.85));
      if(s<-1.2)C[k*4]=max(C[k*4],floor(255*clamp(.4+.5*smooth(.45,.7,farFbm(x*.13,z*.13,3)))));
      // Snow has blown in along the edge and over the ice, and lies on the mud.
      const lying=s>-4?smooth(-.045,.02,farMereDrift(x,z,s)):0;
      if(lying>0){C[k*4]=max(C[k*4],floor(255*lying));C[k*4+3]=floor(C[k*4+3]*(1-lying))}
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
// Calls poly(points) for each piece of the region where f > 0 on a grid: whole runs of cells
// inside as one quad each (or every cell by itself, where heights or colours differ between
// them), the cells the edge crosses cut along it.
function farMereRegion(x0,x1,z0,z1,step,f,poly,merge=true){
  const nx=Math.ceil((x1-x0)/step),nz=Math.ceil((z1-z0)/step),w=nx+1,v=new Float32Array(w*(nz+1));
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++)v[j*w+i]=f(x0+i*step,z0+j*step);
  for(let j=0;j<nz;j++){
    let run=-1;
    const z=z0+j*step,flush=i=>{
      if(run<0)return;
      const a=x0+run*step,b=x0+i*step;
      poly([[a,z],[b,z],[b,z+step],[a,z+step]]);run=-1;
    };
    for(let i=0;i<nx;i++){
      const c=[v[j*w+i],v[j*w+i+1],v[(j+1)*w+i+1],v[(j+1)*w+i]];
      if(c[0]>0&&c[1]>0&&c[2]>0&&c[3]>0){if(run<0)run=i;if(!merge)flush(i+1);continue}
      flush(i);
      if(c[0]<=0&&c[1]<=0&&c[2]<=0&&c[3]<=0)continue;
      const x=x0+i*step,P=[[x,z],[x+step,z],[x+step,z+step],[x,z+step]],out=[];
      for(let k=0;k<4;k++){
        const a=c[k],b=c[(k+1)%4],q=P[(k+1)%4];
        if(a>0)out.push(P[k]);
        if((a>0)!==(b>0)){const t=a/(a-b);out.push([mix(P[k][0],q[0],t),mix(P[k][1],q[1],t)])}
      }
      if(out.length>=3)poly(out);
    }
    flush(nx);
  }
}
// A sheet over the same region with a height, a shading normal and a colour of its own at
// every corner: vert(x, z) gives [y, normal, color].
function farMereSheet(x0,x1,z0,z1,step,f,vert,mat){
  farMereRegion(x0,x1,z0,z1,step,f,points=>{
    const P=points.map(([x,z])=>[[x,0,z],...vert(x,z)]);
    for(const q of P)q[0][1]=q[1];
    for(let k=1;k+1<P.length;k++){
      const [a,b,c]=[P[0],P[k],P[k+1]];
      if(abs((b[0][0]-a[0][0])*(c[0][2]-a[0][2])-(b[0][2]-a[0][2])*(c[0][0]-a[0][0]))<1e-6)continue;
      for(const [p,,n,col] of [a,c,b])V(p,n,p[0],p[2],col,mat);
    }
  },false);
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
// The grain runs up the board.
function farMereSlab(a,b,ya0,yb0,ya1,yb1,n,th,col,m=WOOD){
  const o=[-n[0]*th,0,-n[1]*th],N=[n[0],0,n[1]],M=[-n[0],0,-n[1]];
  const A0=[a[0],ya0,a[1]],B0=[b[0],yb0,b[1]],B1=[b[0],yb1,b[1]],A1=[a[0],ya1,a[1]];
  const C0=add(A0,o),D0=add(B0,o),D1=add(B1,o),C1=add(A1,o);
  const w=hypot(b[0]-a[0],b[1]-a[1]),h=max(ya1-ya0,yb1-yb0),s=rnd(0,8),t=rnd(0,8);
  const side=norm([b[0]-a[0],0,b[1]-a[1]]),top=norm(cross(sub(B1,A1),o));
  face(A0,A1,B1,B0,N,col,m,h,w,s,t);
  face(C0,C1,D1,D0,M,col,m,h,w,s+1,t);
  face(A1,B1,D1,C1,dot(top,Y)<0?mul(top,-1):top,mul(col,.83),m,w,th,s,t+2);
  face(A0,B0,D0,C0,mul(Y,-1),mul(col,.83),m,w,th,s,t+3);
  face(A0,A1,C1,C0,mul(side,-1),mul(col,.83),m,h,th,s,t+.5);
  face(B0,B1,D1,D0,side,mul(col,.83),m,h,th,s,t+.7);
}
// A loop of rope or wire round (x, y, z), lying flat.
function farMereRing(c,r,thick,col,m,k=10,tilt=[0,0]){
  const pts=[];
  for(let i=0;i<=k;i++){
    const a=i/k*TAU;
    pts.push([c[0]+cos(a)*r,c[1]+cos(a)*r*tilt[0]+sin(a)*r*tilt[1],c[2]+sin(a)*r]);
  }
  wire(pts,thick,col,m,4);
}
// A vertical loop. Alternate the planes of consecutive links on the hoist.
function farMereLink(p,along,w,h,r,k){
  const pts=[];
  for(let i=0;i<=k;i++){
    const a=i*TAU/k;
    pts.push(at(at(p,along,w*sin(a)),Y,h*cos(a)));
  }
  wire(pts,r,farMereTone.iron,IRON,4);
}
// A hanging lantern: a ring to hang it by, a cap, four posts round the glass and a base.
// lit glass glows (LAMP); dark glass is only iron.
function farMereLantern(p,lit,scale=1){
  const iron=farMereTone.iron,s=scale,glass=lit?tint(0xffb56a,lit):tint(0x1d1d20);
  const at2=(dx,dy,dz)=>[p[0]+dx*s,p[1]+dy*s,p[2]+dz*s];
  box(...at2(0,-.16,0),.17*s,.035*s,.17*s,iron,IRON);
  box(...at2(0,.0,0),.12*s,.28*s,.12*s,glass,lit?LAMP:IRON);
  for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]])box(...at2(dx*.075,0,dz*.075),.02*s,.31*s,.02*s,iron,IRON);
  tube(at2(0,.15,0),at2(0,.27,0),.14*s,.025*s,iron,IRON,4,true,PI/4);
  farMereLink(at2(0,.305,0),X,.039*s,.041*s,.007*s,8);
  aside(farSeed('mere/lantern'),()=>{
    const trim=tint(0xbc9051);
    for(const h of [-.14,.14])box(...at2(0,h,0),.179*s,.017*s,.179*s,trim,BRASS);
    // Protective crossed wires catching the light just in front of the panes.
    for(const side of [-1,1])for(const d of [-1,1]){
      tube(at2(-.07,-.13*d,side*.069),at2(.07,.13*d,side*.069),.005*s,.005*s,iron,IRON,3);
      tube(at2(side*.069,-.13*d,-.07),at2(side*.069,.13*d,.07),.005*s,.005*s,iron,IRON,3);
    }
  });
}
// Oars: a loom from a to b with its blade at b.
function farMereOar(a,b,col,normal){
  const d=norm(sub(b,a)),l=hypot(...sub(b,a));
  tube(a,at(a,d,l*.72),.026,.024,col,WOOD,6);
  tube(a,at(a,d,-.06),.02,.016,col,WOOD,5,true);
  // A carved shoulder overlaps the loom. Carry the grain continuously
  // across the flared blade to the clipped corners of the thin tip.
  const side=norm(cross(d,normal||(abs(d[1])>.9?X:Y))),up=cross(d,side);
  const u=rnd(0,8),v=rnd(0,8);
  let prev;
  for(const [t,w,h] of [[.705,.023,.017],[.765,.052,.012],[.948,.065,.009],[.984,.064,.008],[1,.047,.006]]){
    const c=at(a,d,l*t),pt=(s,n)=>at(at(c,side,s*w),up,n*h);
    if(prev){
      const length=(t-prev.t)*l;
      for(const s of [-1,1]){
        const e=norm(at(mul(up,s),d,(prev.h-h)/length));
        const n=norm(at(mul(side,s),d,(prev.w-w)/length));
        face(prev.pt(-1,s),pt(-1,s),pt(1,s),prev.pt(1,s),e,col,WOOD,length,w*2,u+prev.t*l,v);
        face(prev.pt(s,-1),pt(s,-1),pt(s,1),prev.pt(s,1),n,col,WOOD,length,h*2,u+prev.t*l,v);
      }
    }
    if(!prev||t===1)face(pt(-1,-1),pt(1,-1),pt(1,1),pt(-1,1),prev?d:mul(d,-1),col,END_GRAIN,2*w,2*h);
    prev={pt,t,w,h};
  }
}

// ---- The whole build, called from the area with batch on the far side's tiles.
function farMereBuild(){
  farMereWater();
  skip(5880);
  farMereBoardwalk();
  farMereJetty();
  farMereBoathouse();
  farMereBoats();
  farMereIsle();
  farMereStones();
  farMereIce();
  farMereShoreLife();
  farMereRelics();
  aside(farSeed('mere/drowned'),farMereChapel);
  aside(farSeed('mere/bell'),farMereBell);
  aside(farSeed('mere/fishery'),farMereFishery);
  aside(farSeed('mere/banks'),()=>{
    farMereShale();
    for(const [x,z,turn,h] of [[-64.4,-90,.933*PI,3.7],[-83,-111.8,1.721,3.381],
      [-125.9,-92,-.254,4.26],[-79.6,-66.18,-1.431,3.163]]){
      farMereWillow(x,z,turn,h);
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
      tube(at(tip,Y,-.168),at(tip,Y,-.117),.038,.067,brass,BRASS,7);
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
      if(s>0&&i>=1){
        const q=at(a,up,.034),r=at(b,up,.034);
        block(at(lerp(q,r,.5),n,-.183),sub(r,q),mul(n,.93+.074*sin(1.73*i)),mul(up,.048),snow,PLASTER);
      }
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
  lathe(mouth,[[.292,.612],[.29,.641],[.275,.668]],20,brass,BRASS);
  tube(at(mouth,Y,.75),at(mouth,Y,.905),.084,.095,T.iron,IRON,8);
  tube(at(mouth,Y,.261),at(mouth,Y,-.149),.025,.038,T.iron,IRON,7);
  lump(at(mouth,Y,-.114),[.096,.12,.096],T.iron,IRON,8,5,.016);
  for(let j=0;j<16;j++){
    const v=dir(TAU*j/16),q=at(at(mouth,v,.323),Y,.393);
    tube(q,at(at(q,Y,-.099),v,.019),.022,.004,brass,BRASS,4);
  }
  const rope=[p(-.491,2.584),p(-.566,2.46),p(-.563,1.44),p(-.579,.946)];
  wire(rope,.013,T.rope,CLOTH,5);
  for(let i=0;i<3;i++)farMereRing(at(rope[3],Y,.019*i),.024,.011,T.rope,CLOTH,7);
  for(let i=0;i<6;i++){
    const end=at(at(rope[3],Y,-rnd(.078,.195)),dir(i),rnd(.011,.073));
    tube(rope[3],end,.004,0,T.straw,CLOTH,3);
  }
  // A warm lantern behind it lights the ropes as well as the bell.
  const hook=p(.762,2.245,-.849),light=at(hook,Y,-.433);
  beam(p(.762,2.245),hook,.059,.067,T.wood);
  beam(p(.762,1.813),p(.762,2.244,-.629),.056,.053,T.wood);
  farMereLantern(light,1.416,1.073);
  tube(hook,at(light,Y,.353),.009,.009,T.iron,IRON,4);
  farLight(light,[3.1,1.42,.52],8);
}

// East-bank fishery. The drying rack holds a row of silver pike
// with carved fins, forked tails and dark eyes. A pair of wicker
// traps stands at the foot of the rack in the frozen mud.
function farMereFishery(){
  const T=farMereTone,x=-64.73,z=-102.086,g=farGround(x,z);
  const p=(u,h,d=0)=>[x+d,g+h,z-u];
  const flesh=tint(0x948c71),back=tint(0x455b58),belly=tint(0xbab19a),fibre=tint(0x927041);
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
  wire(Array.from({length:17},(_,j)=>line(-1.6+.2*j)),.012,T.rope,CLOTH,4);
  for(const a of [-1.038,-.656,-.246,.403,.853]){
    const b=line(a),y=b[1]-g-.12,H=rnd(.507,.743);
    const axis=dir(rnd(-1.98,-1.186)),normal=cross(axis,Y);
    const q=(u,v,d=0)=>at(at(p(a,y-H*v,.051),axis,H*u),normal,H*d);
    tube(b,q(0,.076),.007,.007,T.rope,CLOTH,4);
    const outline=[[0,.012],[.115,.074],[.262,.102],[.426,.087],[.68,.061],[.809,.027]];
    for(const s of [-1,1]){
      for(let i=1;i<outline.length;i++){
        const [v0,w0]=outline[i-1],[v1,w1]=outline[i];
        const mid=(w,v)=>q(-w*.21,v,s*w*.527);
        for(const t of [-1,1]){
          const l=mid(w0,v0),r=mid(w1,v1),a=q(t*w1,v1),b=q(t*w0,v0);
          const n=norm(cross(sub(r,l),sub(b,l)));
          face(l,r,a,b,dot(n,normal)*s<0?mul(n,-1):n,t<0?back:belly,ROCK);
        }
      }
      tube(q(0,.129,.018*s),q(0,.129,.042*s),.012,.009,T.iron,IRON,6,true);
      for(const v of [0,.02])tube(q(-.072,.155+v,.018*s),q(.046,.2+v,.043*s),.003,.002,flesh,CLOTH,3);
    }
    // Paired lobes of the tail and a flattened dorsal fin.
    for(const t of [-1,1])face(q(0,.806),q(t*.027,.806),q(t*.116,1.024),q(0,.951),normal,flesh,CLOTH);
    face(q(-.064,.328),q(-.189,.528),q(-.128,.565),q(-.047,.533),normal,back,CLOTH);
  }
  for(const [a,d,r] of [[-1.007,.526,.318],[-.313,.679,.237]]){
    const o=p(a,0,d);
    o[1]=farGround(o[0],o[2])-.027;
    farPillar(o[0],o[2],r,o[1]-.3,o[1]+r*1.843);
    // Woven reed slats follow the hoops, then turn down into a funnel.
    const profile=[[.9,0],[1,.366],[.948,1.082],[.676,1.532],[.381,1.731],[.183,1.162]];
    const ring=([rad,h],j)=>at(at(o,Y,h*r),dir(j*TAU/12),r*rad);
    for(let i=0;i<12;i++){
      for(let j=1;j<profile.length;j++){
        const a=ring(profile[j-1],i),b=ring(profile[j],i);
        tube(a,b,.011,.01,mul(fibre,rnd(.61,1)),CLOTH,4);
      }
    }
    for(const [i,h] of profile)farMereRing(at(o,Y,h*r),i*r,.014,T.rope,CLOTH,12);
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
      farMereRing(peg,.056,.011,T.straw,CLOTH,7);
      if(prev){
        const cord=Array.from({length:7},(_,i)=>at(lerp(prev,peg,i/6),Y,-.21*sin(PI*i/6)));
        wire(cord,.011,fibre,CLOTH,4);
      }
      prev=peg;
      if(j%3===0)tube(at(top,Y,-.142),at(top,Y,-.212),.058,.052,tint(0x86283b),CLOTH,7);
    }
  }
}

// Two aisles of a flooded chapel run toward the jetty. Only the
// transverse arch survives above the water. Its piers stand entirely
// in the deep channel, clear of the ice and the way onto the island.
function farMereChapel(){
  const T=farMereTone,L=farMere.level,stone=tint(0x706c67),pale=tint(0xa39e94);
  const gold=tint(0xb59162),green=tint(0x4d5b54),black=tint(0x312f31);
  const a=-.498,u=dir(a),n=dir(a+PI/2),base=[-104.25,L,-97.8];
  const Q=(x,y,z=0)=>at(at(at(base,u,x),n,z),Y,y);
  const bar=(x,y,z,w,h,d,c)=>block(Q(x,y,z),mul(u,w),mul(Y,h),mul(n,d),c,SLATE);
  const foot=(x,z)=>{
    const [px,,pz]=Q(x,0,z);
    return min(-.15,farGround(px,pz)-L-.34);
  };
  const span=2.04,spring=3.16,apex=spring+sqrt(3)*span;
  // Short broken courses rising behind and in front of the crossing.
  // A tapered masonry plinth emerges from the dark water at each foot.
  const pier=(x,z,top,complete)=>{
    const bottom=foot(x,z),p=Q(x,0,z),r=.502;
    farPillar(p[0],p[2],.541,L+bottom,L+top+.133);
    tube(Q(x,bottom,z),Q(x,.195,z),.634,.562,mul(black,1.06),SLATE,8,true,a+PI/8);
    const count=Math.ceil((top-.193)/.344);
    for(let i=0;i<count;i++){
      const y=mix(.185,top,i/count),h=mix(.185,top,(i+1)/count);
      const tone=lerp(green,stone,smooth(0,.975,y));
      const radius=i===count-1&&!complete?.37:r;
      tube(Q(x,y,z),Q(x,h,z),r,radius,mul(tone,rnd(.65,1.14)),SLATE,8,false,a+PI/8);
    }
    bar(x,.282,z,1.052,.112,1.052,green);
    if(!complete){
      // An uneven cap of mortar with a few small pieces still bonded.
      tube(Q(x,top-.065,z),Q(x,top+.035,z),.411,.376,T.stone,SLATE,8,true,a+PI/8);
      const dx=rnd(-.171,.175);
      bar(x+dx,top+.09,z-.057,.35,.137,.461,mul(stone,.86));
      lump(Q(x+dx,top+.154,z),[.182,.059,.193],pale,PLASTER,6,2,.14);
      return;
    }
    for(const side of [-1,1]){
      const f=z+side*.425;
      for(const dx of [-.169,.169]){
        tube(Q(x+dx,.293,f),Q(x+dx,top-.137,f),.104,.083,pale,SLATE,6);
        tube(Q(x+dx,top-.31,f),Q(x+dx,top-.14,f),.099,.157,stone,SLATE,6);
      }
      const P=(dx,y)=>Q(x+dx,y,f+side*.047);
      // A blind lancet cut into the wet face of the pier.
      face(P(-.111,.524),P(.111,.524),P(.111,2.41),P(-.111,2.41),mul(n,side),black,SLATE,.222,1.886);
      face(P(-.111,2.41),P(.111,2.41),P(.074,2.508),P(-.074,2.508),mul(n,side),black,SLATE,.222,.098);
      for(const p of [P(-.074,2.508),P(.074,2.508),P(0,2.621)])V(p,mul(n,side),dot(p,u),p[1],black,SLATE);
      aside(seed,()=>{
        bar(x,.509,f+side*.042,.328,.057,.104,pale);
        tube(P(0,2.612),at(P(0,2.612),n,side*.065),.049,.037,gold,BRASS,6,true);
      });
      for(const way of [-1,1]){
        wire([P(.14*way,2.23),P(.089*way,2.497),P(0,2.637)],.035,stone,SLATE,5);
      }
    }
    bar(x,top-.151,z,1.08,.177,1.171,stone);
    bar(x,top-.034,z,1.147,.085,1.226,pale);
    for(let j=0;j<7;j++){
      const b=Q(x+rnd(-.521,.525),top-.068,z+(j%2?-.594:.594));
      tube(b,at(b,Y,-rnd(.128,.566)),rnd(.016,.045),0,tint(0x9cbbcc),ICE,4);
    }
  };
  for(const side of [-1,1]){
    const x=side*(span+.359);
    pier(x,0,spring,true);
    pier(x,-3.81,side<0?.587:1.298,false);
    pier(x,4.135,side<0?1.475:.48,false);
    pier(x,8.26,side<0?.697:.883,false);
    // A fallen lintel is still caught between two shattered piers.
    if(side<0){
      const q=Q(x+.257,1.309,4.26),r=Q(x+.275,-.411,7.74);
      beam(q,r,.371,.428,T.stone,SLATE);
      beam(at(q,u,.194),at(r,u,.194),.092,.106,pale,SLATE);
    }

    // The intrados and extrados of a pointed arch end at different
    // angles. Lay both on the same vertical plane through the keystone.
    const arc=(t,d,z)=>{
      const r=span*2+d,angle=t*Math.acos(span/r);
      return Q(side*(r*cos(angle)-span),spring+r*sin(angle),z);
    };
    for(let i=0;i<13;i++){
      const lo=i/13,hi=(i+1)/13,depth=.324;
      const c=mul(stone,rnd(.69,1.14)),v=mul(c,.694);
      const inner=arc(lo,0,-depth),upper=arc(lo,.524,-depth);
      const inner1=arc(hi,0,-depth),upper1=arc(hi,.524,-depth);
      const rise=p=>at(p,n,depth*2);
      for(const dir of [-1,1]){
        const z=dir*depth;
        face(arc(lo,0,z),arc(hi,0,z),arc(hi,.524,z),arc(lo,.524,z),mul(n,dir),c,SLATE,.36,.524);
        tube(arc(lo,.013,z),arc(hi,.013,z),.066,.066,pale,SLATE,5);
        tube(arc(lo,.439,z),arc(hi,.439,z),.087,.087,stone,SLATE,5);
      }
      const edge=(p,q,up,tone)=>{
        let normal=norm(cross(sub(q,p),n));
        if(normal[1]*up<0)normal=mul(normal,-1);
        face(p,q,rise(q),rise(p),normal,tone,SLATE,hypot(...sub(p,q)),depth*2);
      };
      edge(inner,inner1,-1,v);
      edge(upper,upper1,1,lerp(c,pale,rnd(.25,.69)));
    }
    // A broken pinnacle on one side. The intact one still carries
    // three projecting courses, each throwing a sharp little shadow.
    const x0=side*(span+.456),h=side<0?1.536:.488;
    bar(x0,spring+h*.5,0,.584,h,.579,stone);
    bar(x0,spring+h,0,.769,.116,.784,mul(stone,1.09));
    if(side<0){
      lathe(Q(x0,spring+h+.049),[[.461,0],[.344,.079],[.298,.393],[.363,.459],
        [.097,1.411],[.168,1.554],[0,1.939]],6,pale,SLATE);
      for(const way of [-1,1]){
        const p=Q(x0,spring+h+.058,way*.324);
        tube(p,at(p,Y,.655),.146,0,stone,SLATE,5,true);
      }
    } else {
      tube(Q(x0,spring+h,0),Q(x0+.131,spring+h+.511,.065),.364,.157,stone,SLATE,5,true);
    }
  }
  // The rose has lost most of its glass. The remaining wine-coloured
  // panes are solid triangles in the leading, with no transparent layer.
  const cy=apex-1.649,r=1.046;
  const on=(a,d,z=0)=>Q(sin(a)*d,cy+cos(a)*d,z);
  const rim=(radius,size,tone,m,k)=>{
    const arc=Array.from({length:k+1},(_,i)=>on(i*TAU/k,radius));
    wire(arc,size,tone,m,6);
  };
  rim(r,.118,stone,SLATE,32);
  rim(.159,.047,gold,BRASS,12);
  for(let i=0;i<8;i++){
    const t=i*PI/4;
    const heel=on(t,.167),tip=on(t,r),wine=tint(i===3?0x95503e:0x7f2332,.285);
    for(const side of [-1,1]){
      const knee=on(t+.24*side,.611);
      wire([heel,knee,tip],.054,stone,SLATE,5);
      if(i===0||i===3||i===6&&side===-1){
        for(const p of side>0?[heel,knee,tip]:[heel,tip,knee])V(p,n,dot(p,u),p[1],wine,LAMP);
      }
    }
    tube(on(t,.976,-.16),on(t,.976,.16),.055,.058,gold,BRASS,6,true);
  }
  // Brace the wheel into the arch at the top and the two springers.
  tube(Q(0,cy+r),Q(0,apex+.145),.101,.121,stone,SLATE,7);
  for(const side of [-1,1]){
    const spur=Q(side*2.108,spring-.104);
    const knuckle=Q(side*1.51,cy-.657);
    wire([spur,knuckle,Q(side*.929,cy-.449)],.129,pale,SLATE,6);
    const high=Q(side*.759,cy+.735);
    // The arch crosses this height at x = sqrt(4s² - h²) - s.
    const h=high[1]-L-spring,dx=sqrt(4*span*span-h*h)-span;
    tube(high,Q(side*(dx+.118),cy+.735),.069,.08,stone,SLATE,6);
  }
  lathe(Q(0,apex+.453),[[.328,0],[.31,.267],[.138,.53],[.224,.638],[.072,.843],[0,1.319]],7,pale,SLATE);
  // A single lamp remains hanging in the empty doorway. Emissive
  // glass makes it visible in the reflection without a local light.
  const hook=Q(0,cy-r);
  const lamp=Q(0,1.753);
  tube(hook,at(lamp,Y,.437),.023,.023,T.iron,IRON,5);
  farMereLantern(lamp,1.19,1.385);
}

// Thin strata of shale along the eroding edge. Their broad faces
// cant away from the water. The stones run in short groups with long
// untouched gaps for the reeds, the hauled boat and the walk.
function farMereShale(){
  const line=farMereLine(),T=farMereTone;
  const stones=[tint(0x655f59),tint(0x434042),tint(0x625e56)];
  const slab=(x,z,u,n,r,width,height)=>{
    const origin=[x,farGround(x,z)-.035,z];
    const pt=(a,b,h)=>at(at(at(origin,u,a*r),n,b*width),Y,h*height);
    const ring=[[-1,-.07],[-.45,-.938],[.64,-.77],[1,.349],[.45,1],[-.85,.72]];
    const skew=rnd(-.22,.22);
    const upper=ring.map(([a,b])=>pt(a*.938,b*.796,1+a*skew+b*.246+rnd(-.09,.057)));
    const toe=ring.map(([a,b])=>pt(a,b,-1.38));
    const center=pt(0,0,1.041),base=mul(pick(stones),rnd(.82,1.21));
    const rim=lerp(base,tint(0xc5ced2),rnd(.07,.364));
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length;
      const a=upper[i],b=upper[j];
      let normal=norm(cross(sub(b,center),sub(a,center)));
      if(normal[1]<0)normal=mul(normal,-1);
      for(const p of [center,b,a])V(p,normal,p[0],p[2],p===center?base:rim,ROCK);
      const side=norm(cross(sub(b,a),sub(toe[i],a)));
      face(a,b,toe[j],toe[i],dot(side,sub(a,center))<0?mul(side,-1):side,
        mul(base,rnd(.56,.86)),ROCK,hypot(...sub(a,b)),height*2);
    }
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
      slab(p[0],p[2],u,n,.794*scale,.44*scale,.26*scale);
      if(j%2===1){
        const q=at(p,n,-.535);
        slab(q[0],q[2],u,n,.329*scale,.246*scale,.207*scale);
      }
    }
  }
}

// Old pollarded willows, cut down to their knuckles. Bark, crown,
// split branches and trailing whips all grow from the same joints.
function farMereWillow(x,z,a,H){
  const T=farMereTone,ground=farGround(x,z);
  const base=[x,ground-.264,z],u=dir(a),v=dir(a+PI/2);
  const arm=(p,f,rise,reach)=>at(at(p,dir(f),reach*H),Y,rise*H);
  const knot=at(at(base,u,.085*H),Y,.416*H);
  const crown=at(at(knot,u,H*.142),Y,.38*H);
  const old=mul(T.bark,1.098),silk=tint(0x897965);
  tube(base,knot,.128*H,.078*H,T.bark,BARK,8);
  tube(knot,crown,.081*H,.105*H,old,BARK,8);
  lump(crown,[H*.133,H*.114,H*.136],old,BARK,8,4,.18);
  farPillar(x,z,.107*H,ground-1,crown[1]);
  for(let i=0;i<6;i++){
    const f=i*PI/3+rnd(-.23,.139);
    const toe=arm(base,f,0,rnd(.223,.484));
    toe[1]=farGround(toe[0],toe[2])-.083;
    tube(lerp(base,knot,.552),toe,.089*H,.015*H,T.bark,BARK,5);
    const wrist=arm(crown,f,rnd(.21,.49),rnd(.125,.309));
    const broken=i===2;
    tube(crown,wrist,H*.055,H*(broken?.038:.022),T.bark,BARK,6,broken);
    if(broken)continue;
    const tip=arm(wrist,f,rnd(.03,.261),rnd(.208,.419));
    tube(wrist,tip,H*.024,H*.01,old,BARK,5);
    const fork=arm(wrist,f+.51,rnd(.166,.361),rnd(.166,.307));
    tube(wrist,fork,H*.019,H*.008,old,BARK,4);
    // The fine twigs silhouette against the water in staggered veils.
    for(let j=0;j<6;j++){
      const joint=lerp(wrist,j<4?tip:fork,j<4?1-j*.218:1-(j-4)*.39);
      const bend=arm(joint,f+rnd(-.52,.52),rnd(-.244,.034),rnd(.087,.203));
      const end=at(at(bend,Y,-rnd(.175,.618)*H),v,rnd(-.183,.156));
      const mid=at(lerp(bend,end,.45),u,.038*H);
      const c=lerp(T.bark,silk,rnd(.17,.83));
      tube(joint,bend,.027,.017,c,BARK,4);
      tube(bend,mid,.018,.009,c,BARK,3);
      tube(mid,end,.011,0,c,BARK,3);
    }
  }
}

// A punched and folded copper bat pivots above the roof ridge. A
// brass spindle and a pair of crossed rods carry it over the eaves.
function farMereVane(roof){
  const [x,z]=farMere.boathouse,T=farMereTone,p=[x,roof+.061,z-3.26];
  const brass=tint(0xba8853),verdigris=tint(0x466356);
  lathe(p,[[.143,0],[.136,.107],[.062,.173],[.04,.253],[.025,1.226],
    [.048,1.257],[.039,1.306],[0,1.55]],7,T.iron);
  for(const y of [.179,.49,.73,1.257]){
    lathe(at(p,Y,y),[[.032,0],[.075,.047],[.065,.106],[.027,.134]],7,brass,BRASS);
  }
  for(const v of [X,Z]){
    const q=at(p,Y,v===X?.568:.581);
    tube(at(q,v,-.483),at(q,v,.483),.019,.019,T.iron,IRON,5);
    for(const side of [-1,1]){
      const a=at(q,v,.458*side),b=at(q,v,.639*side);
      tube(a,b,.079,0,brass,BRASS,5,true);
    }
  }
  const u=dir(-.846),n=dir(-.846+PI/2);
  const Q=(s,h,d=0)=>at(at(at(p,u,s),Y,h+.989),n,d);
  const silhouette=[[.035,.065],[.125,.179],[.308,.338],[.472,.355],[.707,.229],[.871,.003],
    [.642,.084],[.508,.013],[.461,-.073],[.362,-.049],[.29,-.093],[.231,-.198],[.12,-.156],[.045,-.227]];
  for(const side of [-1,1]){
    const wrist=Q(.287*side,.243,.057),points=silhouette.map(([s,h])=>Q(s*side,h));
    // Radiate the faces from the raised joint in the metal.
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      const normal=norm(cross(sub(a,wrist),sub(b,wrist)));
      const c=i%3===0?T.iron:verdigris;
      for(const point of [wrist,a,b])V(point,normal,dot(point,u),point[1],c,BRASS);
    }
    wire(points.slice(0,6),.019,brass,BRASS,4);
    for(const i of [5,8,11]){
      tube(wrist,points[i],.015,.008,brass,BRASS,4);
    }
    tube(Q(0,.103),Q(side*.109,.292),.061,0,T.iron,IRON,5);
  }
  lathe(Q(0,-.254),[[0,0],[.076,.136],[.069,.307],[.096,.362],[.046,.441],[0,.467]],8,T.iron);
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
      const offset=j===0?-.037:.053+t*(.128+.071*bend);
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
  strip(-.103,.052,.409,tint(0x5f2531));
  const tip=strip(.017,.061,.633,tint(0x842237));
  strip(.108,.029,.336,tint(0x322932));
  const q=at(tip,Y,-.111);
  tube(tip,q,.007,.007,T.iron,IRON,4);
  lathe(q,[[0,-.125],[.033,-.089],[.068,-.066],[.044,-.034],[.028,-.011],[0,.009]],6,gold,BRASS);
}

// The black water: one flat sheet at the surface, tucked a little under the banks so no
// seam shows, and none of it under the island.
function farMereWater(){
  const L=farMere.level;
  farMereRegion(-129,-59,-121,-56,1,(x,z)=>farMereEdge(x,z)>-3?farMereDepth(x,z)+.12:-1,
    poly=>farMereFlat(poly,L,farMereTone.water,WATER));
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
// under blown snow, breaking up toward the open lake into plates with white crushed rims,
// some ridden up over each other, the last of them adrift in the black.
function farMereIce(){
  const L=farMere.level,top=L+.04;
  const margin=(x,z)=>farMereIceLimit(x,z)-farMereDepth(x,z);
  const dark=tint(0x222d36),pale=tint(0x7f929e);
  farMereSheet(-129,-59,-121,-56,.5,(x,z)=>min(margin(x,z)-.15,farMereDepth(x,z)+.12),(x,z)=>{
    const m=margin(x,z),blown=farFbm((x*.86+z*.51)*.3+9,(z*.86-x*.51)*1.1+4,3);
    return [top,Y,lerp(dark,pale,clamp(smooth(.36,.62,blown)*.75+.35*smooth(.5,1,m)))];
  },ICE);
  aside(farSeed('mere/plates'),()=>{
    farMerePlates(margin,top);
    farMereRidges(margin,top);
  });
  farMereSnow();
}
// The snow lying along the shoreline and over the ice, as deep as farMereDrift says. It is
// the same stuff as the ground's own snow and hides the line where the ice meets the bank.
function farMereSnow(){
  const X0=-129,Z0=-121,W=2*70+3,edge=new Map(),top=farMere.level+.04;
  const depth=(x,z)=>{
    const key=Math.round((x-X0)*2)+W*Math.round((z-Z0)*2),grid=abs(x*2-Math.round(x*2))+abs(z*2-Math.round(z*2))<1e-6;
    if(grid&&edge.has(key))return edge.get(key);
    const d=farMereDepth(x,z);
    let h=-1;
    if(d>-.75&&d<farMereIceLimit(x,z)-.12&&farMereIsland(x,z)>2.4)
      h=min(farMereDrift(x,z,farMereEdge(x,z)),(farMereIceLimit(x,z)-.12-d)*.4);
    if(grid)edge.set(key,h);
    return h;
  };
  const y=(x,z)=>max(farGround(x,z),top)+max(-.02,depth(x,z))-.012,white=tint(0xc3ccd2);
  farMereSheet(X0,-58,Z0,-55,.5,depth,(x,z)=>[y(x,z),
    norm([(y(x-.5,z)-y(x+.5,z))*1.3,1,(y(x,z-.5)-y(x,z+.5))*1.3]),white],SOIL);
}
// A slab of ice: points are its outline round c as [along u, along v], its top facing up the
// normal n. The broken edge spreads outward and down, and catches the light.
function farMereFloe(c,points,u,v,n,thick,heart,rim,snow=null){
  const P=(q,s,h)=>at(at(at(c,u,q[0]*s),v,q[1]*s),n,h),k=points.length;
  const under=mul(heart,.7),flip=dot(cross(v,u),n)<0;
  const tri=(a,b,d,m,cols)=>{for(const [p,col] of flip?[[a,cols[0]],[d,cols[2]],[b,cols[1]]]:[[a,cols[0]],[b,cols[1]],[d,cols[2]]])V(p,m,p[0],p[2],col,ICE)};
  for(let i=0;i<k;i++){
    const a=points[i],b=points[(i+1)%k],r=.93;
    const a0=P(a,r,0),b0=P(b,r,0),a1=P(a,1.02,-thick),b1=P(b,1.02,-thick);
    const out=cross(sub(b0,a0),sub(a1,a0)),m=norm(flip?out:mul(out,-1));
    tri(c,a0,b0,n,[heart,snow||lerp(heart,rim,.2),snow||lerp(heart,rim,.2)]);
    tri(a0,a1,b1,m,[rim,under,under]);tri(a0,b1,b0,m,[rim,under,rim]);
  }
}
// The broken margin: the cells round scattered points, cut apart by leads of open water that
// widen toward the lake. margin(x, z) is how much deeper it could be and still be frozen.
function farMerePlates(margin,top){
  const L=farMere.level,S=1.12,{x:bx,z:bz}=farMere.mooring;
  const seedAt=(i,j)=>[(i+.5+.84*(farHash(i,j)-.5))*S,(j+.5+.84*(farHash(j+71,i-13)-.5))*S];
  const heart=tint(0x2b3843),white=tint(0x9db4c0),snow=tint(0x93a3ae);
  for(let j=floor(-120/S);j<-56/S;j++)for(let i=floor(-128/S);i<-60/S;i++){
    const [x,z]=seedAt(i,j),keep=rnd(),tone=rnd(),turn=rnd(-1,1),lift=rnd(),nudge=[rnd(-.2,.2),rnd(-.2,.2)],tip=[rnd(-1,1),rnd(-1,1)],cut=rnd(0,TAU);
    const m=margin(x,z),d=farMereDepth(x,z);
    if(m>.27||d<.2||m<-1.3)continue;
    const loose=smooth(.02,-.34,m);
    if(keep>1-.8*loose-.14*smooth(-.3,-.9,m)||farMereUnder(x,z,.35)||farMereWayDistance(x,z)<.95)continue;
    // The cell: a square cut back by the line half way to each neighbour, less the lead.
    const lead=.012+.055*tone*tone+.13*loose;
    let P=[[-S,-S],[S,-S],[S,S],[-S,S]];
    const clip=(nx,nz,h)=>{
      const out=[];
      for(let k=0;k<P.length;k++){
        const a=P[k],b=P[(k+1)%P.length],da=a[0]*nx+a[1]*nz-h,db=b[0]*nx+b[1]*nz-h;
        if(da<=0)out.push(a);
        if((da<0)!==(db<0)&&abs(da-db)>1e-9){const t=da/(da-db);out.push([mix(a[0],b[0],t),mix(a[1],b[1],t)])}
      }
      P=out;
    };
    for(let q=-2;q<=2;q++)for(let p=-2;p<=2;p++)if(p||q){
      const [ox,oz]=seedAt(i+p,j+q),l=hypot(ox-x,oz-z);
      clip((ox-x)/l,(oz-z)/l,l/2-lead);
    }
    if(lift>.55)clip(cos(cut),sin(cut),.3+.2*tone);
    P=P.filter((a,k)=>hypot(a[0]-P[(k+1)%P.length][0],a[1]-P[(k+1)%P.length][1])>.07);
    if(P.length<4)continue;
    const reach=max(...P.map(a=>hypot(...a))),X1=x+nudge[0]*loose,Z1=z+nudge[1]*loose;
    if(reach<.24||abs(X1-bx)<.75+reach&&abs(Z1-bz)<2.25+reach)continue;
    const a=turn*.5*loose,u=[cos(a),0,sin(a)],v=[-sin(a),0,cos(a)];
    const lean=(m>0?.035:.02)/reach,n=norm([tip[0]*lean,1,tip[1]*lean]);
    const U=norm(sub(u,mul(n,dot(u,n)))),W=norm(sub(v,mul(n,dot(v,n))));
    const y=mix(top+.008+.024*lift,L+.026+.012*lift,loose);
    farMereFloe([X1,y,Z1],P,U,W,n,y-L+.035,mul(heart,.8+.5*tone),white,tone>.52?lerp(snow,white,lift*.4):null);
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
    const e=.4,out=norm([margin(x-e,z)-margin(x+e,z),0,margin(x,z-e)-margin(x,z+e)]),run=cross(out,Y),slabs=floor(rnd(6,11));
    for(let k=0;k<slabs;k++){
      const c=at(at([x,0,z],run,(k/(slabs-1)-.5)*2.6*size+rnd(-.2,.2)),out,rnd(-.4,.3)),r=rnd(.2,.46)*size;
      const pitch=rnd(.12,.95)*(k%3===1?-.6:1),n=norm(add(mul(Y,cos(pitch)),add(mul(out,-sin(pitch)),mul(run,rnd(-.3,.3)))));
      const u=norm(cross(n,out)),v=cross(n,u),sides=floor(rnd(4,7)),t=rnd(0,TAU);
      const P=Array.from({length:sides},(_,j)=>{const a=t+j*TAU/sides+rnd(-.3,.3),q=r*rnd(.72,1.2);return [cos(a)*q,sin(a)*q*.8]});
      c[1]=top+min(.17,r*abs(sin(pitch))*.62)+rnd(-.02,.03);
      farMereFloe(c,P,u,v,n,rnd(.045,.085),mul(heart,rnd(.7,1.4)),white,k%3===0?tint(0x8fa0ab):null);
    }
  }
}
// Weathered square nailheads on the plank over each stringer. A single top
// face suffices here, and stays aligned even on the twisted and split boards.
function farMereNail(p,u,v){
  const a=mul(u,.012),b=mul(v,.012),c=at(p,Y,.0233);
  face(sub(sub(c,a),b),sub(add(c,a),b),add(add(c,a),b),add(sub(c,a),b),Y,farMereTone.iron,IRON,.024,.024,p[0],p[2]);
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
    if(i%4===1)aside(farSeed('mere/tie'+i),()=>farMereRibbons(a.top,b.top));
    if(fate>.3)beam(joint(a,.52),joint(b,.52-(fate<.38?sag:0)),.05,.07,T.grey);
  }
  // Where the path meets the boardwalk: a mooring post with a coil of rope hung on it.
  const [sx,sz]=B[0],g=farGround(sx-.2,sz+1.05);
  tube([sx-.2,g-.3,sz+1.05],[sx-.2,g+1.05,sz+1.05],.11,.095,T.pile,WOOD,8,true);
  // Lay the turns down the face of the post, on a peg, instead of
  // passing five tilted horizontal rings through the timber.
  for(let i=0;i<5;i++){
    const r=rnd(.127,.172),d=sz+.929-i*.025,t=rnd(-.024,.024);
    const loop=Array.from({length:10},(_,k)=>{
      const a=k*TAU/9;
      return [sx-.2+sin(a)*r,g+.861-(1-cos(a))*.246,d+t*sin(a)];
    });
    wire(loop,.012,T.rope,CLOTH,4);
  }
  aside(farSeed('mere/rope peg'),()=>{
    tube([sx-.2,g+.819,sz+.962],[sx-.2,g+.837,sz+.781],.03,.032,T.dark,WOOD,7,true);
    tube([sx-.2,g+.837,sz+.784],[sx-.2,g+.854,sz+.759],.044,.042,T.iron,IRON,7,true);
    lathe([sx-.2,g+.949,sz+1.05],[[.099,0],[.107,.052],[.102,.077]],8,T.iron);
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
    for(const side of [-1,1])farMereNail(at(c,u,side*(W/2-.22)),u,v);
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
        lathe(at(head,Y,-.162),[[.087,0],[.096,.018],[.096,.063],[.087,.076]],8,T.iron);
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
      wire(loop,.012,T.rope,CLOTH,4);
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
      wire(rail,.031,T.iron,IRON,6);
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
    // A silk shawl left over one end of the bench. Its pleats settle
    // against the seat and fall over the lip in a ragged bullion fringe.
    const silk=tint(0x742535),gold=tint(0xb88f56),front=mul(across,-1);
    const seat=(x,h,z)=>at(at([bx,y+h,bz],along,x),across,z);
    const fold=i=>{
      const u=i/12,w=.013+.011*cos(u*PI*7.2),x=.238+(u-.5)*.23;
      return [seat(x,.693+.036*u,.232+w),seat(x,.916+w*.63,.228+w),
        seat(x,.916+w*.63,.174-w),seat(x-.026,.717,.163-w),
        seat(x-.052,.496+w,.098),seat(x-.035,.487+w,-.142),
        seat(x-.03,.47+w,-.177-w),seat(x-.021,.323-.079*u,-.185-w)];
    };
    let row=fold(0);
    for(let i=1;i<=12;i++){
      const next=fold(i);
      for(let j=1;j<row.length;j++){
        const a=row[j-1],b=next[j-1],c=next[j],d=row[j],n=norm(cross(sub(a,d),sub(b,a)));
        const col=i===1||i===12?mul(gold,.68):silk;
        face(a,b,c,d,n,col,BROCADE,1/12,1/7,(i-1)/12,(j-1)/7);
      }
      const hem=next[7];
      tube(hem,at(at(hem,Y,-rnd(.028,.067)),along,rnd(-.009,.009)),.005,.002,mul(gold,.76),CLOTH,3);
      row=next;
    }
    for(const x of [-.48,.48])for(const h of [.776,.865]){
      const p=seat(x,h,.18);
      tube(p,at(p,front,.012),.014,.011,T.iron,IRON,5,true);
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
    lathe([px,y+3.11,pz],[[.077,0],[.083,.062],[.064,.088],[.067,.13],[0,.24]],8,brass,BRASS);
    for(let k=0;k<4;k++)farMereRing([px,y+.37+k*.03,pz],.082,.016,T.rope,CLOTH,9);
    const bollard=[x1-.07,y+.39,z0-18.15];
    for(let k=0;k<3;k++)farMereRing(at(bollard,Y,-k*.032),.094,.016,T.rope,CLOTH,9);
    const sling=Array.from({length:9},(_,i)=>{
      const t=i/8;
      return add(lerp(bollard,[px,y+.4,pz],t),[.08,-t*(1-t)*.93,0]);
    });
    wire(sling,.015,T.rope,CLOTH,5);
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
      wire(line,.022,fibre,CLOTH,6);
      if(i!==3)for(let k=1;k<=3;k++){
        const root=line[k*2],float=at(root,Y,-rnd(.112,.194));
        tube(root,float,.009,.009,T.rope,CLOTH,4);
        lathe(at(float,Y,-.159),[[0,0],[.054,.027],[.066,.107],[.037,.149],[.008,.168]],6,
          k===2?tint(0x793128):tint(0xb29b71),WOOD);
        tube(at(float,Y,-.062),at(float,Y,-.039),.067,.062,T.iron,IRON,6);
      }
    }
    if(i%2===1){
      const p=at(foot,X,-.141);
      wire([tie,at(at(tie,X,-.094),Y,-.035),at(p,Y,.093)],.018,T.rope,CLOTH,4);
      lathe(at(p,Y,-.373),[[.012,0],[.07,.05],[.088,.13],[.086,.33],[.062,.401],[.016,.473]],7,T.rope,CLOTH);
      for(const h of [-.265,-.134,-.054])tube(at(p,Y,h),at(p,Y,h+.026),.096,.094,fibre,CLOTH,7);
    }
    last=tie;
  });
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
      for(const [p,q] of cut([[foot(...uv(s))+.05,E-.02]],(i+1)*pitch))farMereSlab(A,Bq,p,p,q,q,wl.n,.028,bc);
      if(wl.gable)farMereSlab(A,Bq,E,E,gable(c0[0],.06),gable(c1[0],.06),wl.n,.028,bc);
    }
  }
  // The frame inside: corner posts, studs, plates along the tops of the walls and a rail
  // halfway up, and the tie beams across under the roof.
  for(const [u,w] of [[-HW,-HL],[HW,-HL],[HW,HL],[-HW,HL]]){
    const p=[u-Math.sign(u)*.08,w-Math.sign(w)*.08];
    beam(P(p[0],foot(u,w),p[1]),P(p[0],E-.12,p[1]),.14,.14,T.dark);
  }
  for(const w of [-2.1,0,2.1])for(const u of [-HW+.07,HW-.07])if(!(u>0&&w===2.1))beam(P(u,foot(u,w),w),P(u,E-.12,w),.09,.11,T.dark);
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
  // The roof: rafters to a ridge, boards over them, slates over the boards with a hole torn
  // in the west side near the north end, a ridge of round tiles, barge boards, and icicles.
  const hole=([s,w])=>s>.3&&s<.62&&w>1.5&&w<2.9;
  for(const side of [-1,1]){
    const eave=[side*(HW+.36),E-.36*slope],dirS=[-side*cos(.66),sin(.66)],nrm=[side*sin(.66),cos(.66)];
    const onRoof=(s,w,h)=>P(eave[0]+dirS[0]*s*run+nrm[0]*h,eave[1]+dirS[1]*s*run+nrm[1]*h,w);
    // Rafters and verge boards finish at the vertical centreline.
    // A square cut through the sloped timbers makes both halves overlap.
    const rafter=(t,w,h,width,depth,col)=>{
      const end=onRoof(t,w,h),peak=P(0,R+h/cos(.66),w);
      block(lerp(end,peak,.5),sub(peak,end),mul(Y,depth/cos(.66)),mul(Z,width),col,WOOD);
    };
    for(let w=-HL-.2;w<=HL+.21;w+=.6)rafter(0,w,-.08,.06,.12,T.dark);
    // Boards, in three lengths round the hole on the west side.
    const boards=(s0,s1,w0,w1)=>block(at(onRoof((s0+s1)/2,(w0+w1)/2,0),Y,-.0125/cos(.66)),
      [0,0,w1-w0],sub(onRoof(s1,0,0),onRoof(s0,0,0)),mul(Y,.025/cos(.66)),mul(T.dark,.9));
    if(side<0){boards(0,1,-HL-.3,1.5);boards(0,1,2.9,HL+.3);boards(0,.3,1.5,2.9);boards(.62,1,1.5,2.9)}
    else boards(0,1,-HL-.3,HL+.3);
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
        face(a,b,c,d,n3,col,SLATE,w1-w0,(s1-s0)*run,rnd(0,9),rnd(0,9));
        face(sub(a,mul(n3,.014)),sub(b,mul(n3,.014)),b,a,norm([-dirS[0],-dirS[1],0]),mul(col,.7),SLATE,w1-w0,.014);
      }
    }
    // The barge boards along both gables, and a fascia board along the eave.
    for(const w of [-HL-.32,HL+.32])rafter(-.01,w,-.026,.066,.177,T.grey);
    beam(onRoof(0,-HL-.33,-.05),onRoof(0,HL+.33,-.05),.18,.03,T.grey);
    // Icicles hang along the eave.
    for(let w=-HL-.25;w<HL+.25;w+=rnd(.1,.3)){
      if(rnd()<.35)continue;
      const top=at(onRoof(0,w,-.05),Y,-.076),len=rnd(.04,.5)**1.3*1.2;
      tube(top,[top[0]+rnd(-.01,.01),top[1]-len,top[2]],rnd(.016,.035),.002,farMereTone.ice,ICE,5);
    }
  }
  for(let w=-HL-.3;w<HL+.3;w+=.42)tube(P(0,R+.05,w),P(0,R+.05,min(HL+.3,w+.4)),.085,.085,mul(T.slate,rnd(.8,1.1)),SLATE,6);
  aside(seed,()=>tube(P(0,R+.05,-HL-.304),P(0,R+.05,HL+.304),.066,.066,T.dark,SLATE,6,true));
  beam(P(0,R-.08,-HL-.3),P(0,R-.08,HL+.3),.16,.08,T.dark);
  aside(farSeed('mere/vane'),()=>farMereVane(R));
  // The water door: posts and a lintel round the opening, one leaf swung out on the water,
  // the other hanging askew from its top hinge with its foot in the ice.
  for(const u of [-1.6,1.6])beam(P(u,L-.4,-HL-.04),P(u,E,-HL-.04),.13,.13,T.dark);
  beam(P(-1.75,F+2.27,-HL-.05),P(1.75,F+2.27,-HL-.05),.14,.12,T.dark);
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
        wire([q(width-.12,center-.081,.014),q(width-.12,center-.063,.085),
          q(width-.12,center+.063,.085),q(width-.12,center+.081,.014)],.012,brass,BRASS,5);
      }
    });
    if(width>1)aside(farSeed('mere/straps'),()=>{
      for(const f of [.15,.85]){
        const h=height*f;
        // Pointed strap ends, bolt heads and rust over the ledges.
        block(q(.335,h,.057),mul(across,.684),mul(up,.063),mul(out,.017),T.iron,IRON);
        block(q(.673,h,.056),mul(add(across,up),.053),mul(sub(across,up),.053),mul(out,.019),T.iron,IRON);
        for(const d of [.079,.362,.673,1.19,1.43])tube(q(d,h,.046),q(d,h,.078),.019,.014,tint(0x9c7045),BRASS,6,true);
      }
      const handle=s=>q(width-.142,height*.5+s,.116);
      wire([q(width-.142,height*.5-.135,0),handle(-.092),handle(.092),q(width-.142,height*.5+.135,0)],.016,T.iron,IRON,6);
      // Tarred, salt-stained plank feet. The splash line follows the
      // water, even on the leaf which has pulled away from its hinge.
      for(let i=0;i<k;i++){
        const u0=i*width/k+.005,u1=(i+1)*width/k-.005,w=u1-u0;
        const h=x=>max(.062,(L+.237+rnd(-.046,.052)-q(x,0,0)[1])/up[1]);
        const h0=h(u0),h1=h(u1),colour=mul(T.dark,rnd(.74,1.25));
        for(const s of [-1,1]){
          const z=s*.019;
          face(q(u0,0,z),q(u0,h0,z),q(u1,h1,z),q(u1,0,z),mul(out,s),colour,WOOD,h0,w,h0,u0);
        }
      }
      // Braced corner plates, a hasp and the remains of a chain.
      for(const s of [-1,1]){
        const h=height-.095,p=q(width-.169,h,s*.024);
        block(p,mul(across,.264),mul(up,.067),mul(out,.014),T.iron,IRON);
        for(const d of [-.091,.091])tube(at(p,across,d),at(at(p,across,d),out,.029*s),.016,.011,tint(0xb28452),BRASS,5,true);
      }
      const lock=q(width-.142,height*.5-.108,.074);
      for(let i=0;i<5;i++)farMereLink(at(lock,Y,-.061*i),i%2?out:across,.024,.041,.007,6);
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
  for(const w of [1.6,2.5])beam(P(HW+.01,F,w),P(HW+.01,F+2.02,w),.09,.09,T.dark);
  beam(P(HW+.01,F+2.04,1.5),P(HW+.01,F+2.04,2.6),.08,.1,T.dark);
  box(...P(HW,F+.015,2.05),.3,.03,.92,T.grey);
  leaf(P(HW-.06,F+.03,2.48),norm([-cos(.25),0,-sin(.25)]),Y,.86,1.92);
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
    box(...P(side*1.6,F+.03,(1.05-HL)/2),.1,.1,HL+1.05,T.grey);
  }
  for(const u of [-2.2,-1.1,0,1.1,2.2])farMereStringer(cx+u,cz+1,cx+u,cz+HL-.05);
  for(const u of [-HW+.12,-1.6,1.6,HW-.12])farMereStringer(cx+u,cz-HL+.05,cx+u,cz+1.05);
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
  wire([P(0,E-.12,-1.05),P(0,E-.34,-1.05)],.012,T.iron,IRON);
  for(let k=0;k<14;k++)farMereLink(P(0,E-.6-(k+.5)*.162,-1.05),k%2?X:Z,.034,.096,.009,6);
  tube(P(0,E-2.88,-1.05),P(.05,E-3.02,-1.05),.015,.012,T.iron,IRON,5);
  tube(P(.05,E-3.02,-1.05),P(.12,E-2.92,-1.05),.012,.008,T.iron,IRON,5);
  // The lamp over the water door, on an iron bracket from the gable.
  const arm=E+.66;
  aside(farSeed('mere/rose'),()=>{
    // A battered brass compass on tarred oak, with each point folded
    // down a different side to catch the glow from the gable lamp.
    const dial=P(0,arm,-HL-.104),brass=tint(0xb08049),edge=tint(0x765136),front=mul(Z,-1);
    const point=(a,r,d=0)=>add(dial,[sin(a)*r,cos(a)*r,-d]);
    tube(at(dial,Z,.112),dial,.438,.423,T.dark,WOOD,16,true);
    const bezel=Array.from({length:25},(_,i)=>point(i*TAU/24,.397,.009));
    wire(bezel,.021,brass,BRASS,5);
    for(let i=0;i<8;i++){
      const a=i*PI/4,tip=point(a,i%2?.255:.371,.011),ridge=point(a,0,.089);
      for(const side of [-1,1]){
        const heel=point(a+.39*side,.126,.018),n=norm(cross(sub(heel,ridge),sub(tip,ridge)));
        const outward=dot(n,front)>0,N=outward?n:mul(n,-1);
        for(const p of outward?[ridge,heel,tip]:[ridge,tip,heel])V(p,N,p[0],p[1],side>0?brass:edge,BRASS);
      }
      tube(point(a+.39,.337,.009),point(a+.39,.337,.038),.023,.017,brass,BRASS,6,true);
    }
    tube(dial,at(dial,front,.117),.08,.058,T.iron,IRON,8,true);
    // A pair of long crossed ash oars hung along the lakeward approach.
    for(const s of [-1,1]){
      const x=HW+.116+.064*s;
      farMereOar(P(x,F+1.29-s*.443,-3.63),P(x,F+1.29+s*.443,-.5),mul(T.grey,1.25),X);
      for(const w of [-2.92,-1.17]){
        const y=F+1.29+s*.443*((w+3.63)*2/3.13-1)-.036;
        beam(P(HW-.025,y,w),P(x+.026,y,w),.045,.044,T.dark);
        tube(P(x+.024,y,w),P(x+.024,y+.094,w),.013,.014,edge,BRASS,5,true);
      }
    }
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
  wire([P(0,arm-.5,-HL-.04),P(0,arm,-HL-.52)],.014,T.iron,IRON);
  farMereRing(P(0,arm-.6,-HL-.04),.06,.008,T.iron,IRON,6);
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
  for(const u of [bench[0]+.06,bench[1]-.06])for(const w of [bench[2]+.06,bench[3]-.06])box(...P(u,F+.42,w),.07,.85,.07,T.dark);
  box(...P(.7,top+.06,bench[2]+.06),.2,.12,.14,T.iron,IRON);
  tube(P(.7,top+.04,bench[2]),P(.7,top+.04,bench[2]-.2),.012,.012,T.iron,IRON,5);
  tube(P(.62,top+.04,bench[2]-.2),P(.78,top+.04,bench[2]-.2),.01,.01,T.iron,IRON,5);
  lathe(P(-.2,top,bench[2]+.25),[[.06,0],[.065,.1],[.04,.13],[.012,.2],[.01,.26]],8,tint(0x3a3326),IRON);
  box(...P(-1.1,top+.04,bench[2]+.3),.28,.08,.18,tint(0x2a2f2a),IRON);
  for(let i=0;i<4;i++)farMereRing(P(-1.55,top+.013+i*.027,bench[2]+.32),.14-i*.008,.016,T.rope,CLOTH,10);
  // Tools hung on a rail over the bench.
  beam(P(-1.9,F+1.98,HL-.09),P(.9,F+1.98,HL-.09),.05,.04,T.dark);
  box(...P(-1.5,F+1.72,HL-.1),.55,.12,.01,T.iron,IRON);
  box(...P(-1.835,F+1.72,HL-.1),.181,.081,.029,T.wood);
  tube(P(-.85,F+1.94,HL-.1),P(-.85,F+1.6,HL-.1),.013,.013,T.wood,WOOD,5);
  box(...P(-.85,F+1.94,HL-.1),.12,.035,.035,T.iron,IRON);
  tube(P(.45,F+1.95,HL-.1),P(.45,F+1.5,HL-.1),.01,.01,T.iron,IRON,4);
  tube(P(.45,F+1.5,HL-.1),P(.52,F+1.45,HL-.1),.008,.008,T.iron,IRON,4);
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
    farMereOar(P(-HW+.12+lean*2.6,F+.054,w),P(-HW+.14,F+2.231,w+rnd(-.08,.08)),mul(T.wood,rnd(.9,1.2)));
  }
  tube(P(-HW+.192,F+.011,1.4),P(-HW+.14,F+2.165,1.55),.02,.018,T.wood,WOOD,5);
  tube(P(-HW+.14,F+2.165,1.55),P(-HW+.1,F+2.285,1.6),.012,.012,T.iron,IRON,4);
  tube(P(-HW+.116,F+2.236,1.58),P(-HW+.19,F+2.145,1.62),.01,.008,T.iron,IRON,4);
  // Crates and a barrel in the north-west corner.
  box(...P(-2.15,F+.25,HL-1.05),.5,.5,.5,mul(T.wood,.9));
  box(...P(-2.1,F+.7,HL-1.0),.42,.4,.42,mul(T.wood,1.1));
  lathe(P(-2.1,F,1.45),[[.24,0],[.28,.2],[.29,.38],[.28,.56],[.24,.76],[.0,.77]],10,mul(T.wood,.8),WOOD);
  for(const y of [.08,.68])farMereRing(P(-2.1,F+y,1.45),.27,.012,T.iron,IRON,12);
  // A net hung from the tie beams along the west walkway, sagging between them.
  farMereNet(P(-HW+.4,E-.183,-3.1),P(-HW+.4,E-.183,-1.05),1.5,T.cloth);
  farMereNet(P(-HW+.45,E-.183,-1.05),P(-HW+.45,E-.2,.6),1.2,T.cloth);
  aside(farSeed('mere/workshop'),()=>{
    // Tie off the free end at the next truss, then add the tool hooks
    // and the brass cheek plates on the pulley above the slip.
    tube(P(-HW+.45,E-.2,.6),P(-HW+.45,E-.107,1.05),.012,.012,T.rope,CLOTH,4);
    for(const u of [-1.76,-1.37,-.85,.45]){
      const long=u<-1;
      wire([P(u,F+1.986,HL-.08),P(u,F+(long?1.69:1.918),HL-.112),P(u,F+(long?1.695:1.918),HL-.143)],.009,T.iron,IRON,4);
    }
    const brass=tint(0xa17c4f);
    // Clamp the rail to the studs and hang the saw on two brass pins.
    for(const u of [-1.2,.79]){
      box(...P(u,F+1.98,HL-.05),.075,.138,.083,T.dark);
      tube(P(u,F+1.98,HL-.1),P(u,F+1.98,HL-.126),.016,.012,brass,BRASS,6,true);
    }
    for(const u of [-1.785,-1.32]){
      tube(P(u,F+1.735,HL-.092),P(u,F+1.735,HL-.125),.012,.01,brass,BRASS,5,true);
    }
    // Lower edge ground into teeth, clear of the wooden grip.
    for(let k=0;k<18;k++){
      const x=-1.736+k*.028;
      for(const p of [P(x,F+1.663,HL-.104),P(x+.024,F+1.663,HL-.104),P(x+.021,F+1.644,HL-.104)])
        V(p,mul(Z,-1),p[0],p[1],T.iron,IRON);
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
          block(pt(s*(r-.039),0,.009),mul(Y,2*b),mul(along,.048),mul(normal,.027),T.dark,WOOD);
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
  // The lantern turned low, hung from a tie beam over the bench.
  wire([P(-.4,E-.2,3.1),P(-.4,E-.46,3.1)],.007,T.iron,IRON);
  const inner=P(-.4,E-.8,3.1);
  farMereLantern(inner,1.1,1);
  farMere.lights.push(farLight(inner,[2.6,1.4,.6],7));
  // Outside: a life ring by the side door, a stack of firewood along the north wall and a
  // chopping block with the axe left in it.
  const ring=P(HW+.07,F+1.45,3.25);
  for(let k=0;k<12;k++){
    const a0=k/12*TAU,a1=(k+1)/12*TAU,col=k%3===0?tint(0x8a8378):tint(0x6a2c22);
    tube([ring[0],ring[1]+cos(a0)*.25,ring[2]+sin(a0)*.25],[ring[0],ring[1]+cos(a1)*.25,ring[2]+sin(a1)*.25],.055,.055,col,CLOTH,6);
  }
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
      wire(cord,.009,T.rope,CLOTH,4);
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
      tube(a,b,r,r,mul(T.bark,rnd(.8,1.3)),BARK,6,true);
      next.push({ends:[a,b],r});
    }
    support=next;
  }
  const block0=P(1.45,farGround(cx+1.45,cz+HL+1.35),HL+1.35);
  tube(sub(block0,[0,.2,0]),add(block0,[0,.48,0]),.26,.24,T.bark,BARK,9,true);
  tube(add(block0,[.02,.47,0]),add(block0,[.12,.98,.25]),.018,.016,T.wood,WOOD,5);
  box(...add(block0,[0,.5,-.02]),.03,.12,.17,T.iron,IRON);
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
// A net hung from a to b, sagging, hanging down depth metres in loose folds.
function farMereNet(a,b,depth,col){
  const cols=floor(hypot(...sub(b,a))/.16),rows=floor(depth/.16);
  const at2=(i,j)=>{
    const t=i/cols,s=j/rows,sag=sin(PI*t)*.25*(1-s*.5),fold=sin(t*PI*cols/3+j*.3)*.05*s;
    return add(lerp(a,b,t),[fold,-s*depth-sag,0]);
  };
  for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++)tube(at2(i,j),at2(i+1,j),.006,.006,col,CLOTH,3);
  for(let i=0;i<=cols;i+=1)for(let j=0;j<rows;j++)tube(at2(i,j),at2(i,j+1),.006,.006,col,CLOTH,3);
}

// ---- The rowboat: a clinker-built hull of five strakes a side, ribs and bottom boards
// inside, three thwarts, oarlocks, its oars shipped and a skin of ice in the bilge. Bow
// toward +x, the keel at y 0. The moored boat is empty and rides high.
const mereSheer=t=>.5+.16*((t-.45)/.55)**2;
function farMereBoatKit(){
  const T=farMereTone,len=4.3,B=1.38,paint=tint(0x4b5457),inside=tint(0x5c4c3c);
  const half=t=>t>.42?B/2*(1-((t-.42)/.58)**2):B/2*(1-.42*((.42-t)/.42)**2);
  const sheer=mereSheer;
  const keel=t=>.38*smooth(.68,1,t)**1.6+.08*(1-smooth(0,.22,t));
  const pt=(t,v,side)=>[(t-.5)*len,mix(keel(t),sheer(t),v**.85),side*half(t)*sin(v*PI/2)**.55];
  // Interpolate the five actual strakes at a given height. A fraction
  // of the gunwale width alone leaves the seat ends hanging in midair.
  function breadth(t,y){
    const f=clamp((y-keel(t))/(sheer(t)-keel(t)))**(1/.85),k=min(4,floor(f*5));
    const a=pt(t,k/5,1),b=pt(t,(k+1)/5,1);
    return mix(a[2],b[2],clamp((y-a[1])/(b[1]-a[1])));
  }
  const normal=(t,v,side)=>{
    const e=.01,dt=sub(pt(min(1,t+e),v,side),pt(max(0,t-e),v,side)),dv=sub(pt(t,min(1,v+e),side),pt(t,max(0,v-e),side));
    const n=norm(cross(dt,dv));
    return n[2]*side<0?mul(n,-1):n;
  };
  const build=lod=>{
    const N=lod?8:18,S=lod?3:5,lap=lod?0:.013;
    for(const side of [-1,1])for(let k=0;k<S;k++)for(let i=0;i<N;i++){
      const t0=i/N,t1=(i+1)/N,v0=k/S,v1=(k+1)/S;
      const corner=(t,v,o)=>at(pt(t,v,side),normal(t,v,side),o);
      const q=[corner(t0,v0,lap),corner(t1,v0,lap),corner(t1,v1,0),corner(t0,v1,0)];
      const n=normal((t0+t1)/2,(v0+v1)/2,side),col=k===S-1?tint(0x6c2e28):mul(paint,.67+.33*k/S);
      face(q[0],q[1],q[2],q[3],n,col,WOOD,len/N,.2,t0*len,k);
      if(!lod){
        const r=[corner(t0,v0,-.02),corner(t1,v0,-.02),corner(t1,v1,-.02),corner(t0,v1,-.02)];
        face(r[0],r[1],r[2],r[3],mul(n,-1),inside,WOOD,len/N,.2,t0*len,k+5);
        // Close each lap with a dark return, so the lake cannot show
        // through the 13 mm offset between successive strakes.
        if(k>0)face(q[0],q[1],pt(t1,v0,side),pt(t0,v0,side),norm(sub(pt((t0+t1)/2,v0,side),pt((t0+t1)/2,v1,side))),T.dark,WOOD,len/N,lap,t0*len,k);
      }
    }
    // The transom across the stern, the keel and the stem.
    const tr=[];
    for(let k=0;k<=6;k++)tr.push(pt(0,k/6,1));
    for(let k=6;k>0;k--)tr.push(pt(0,k/6,-1));
    for(let k=1;k+1<tr.length;k++)for(const p of [tr[0],tr[k],tr[k+1]])V(p,mul(X,-1),p[2],p[1],inside,WOOD);
    beam(sub(pt(.02,0,0),[0,.03,0]),sub(pt(.7,0,0),[0,.03,0]),.06,.07,T.dark);
    const stem=[];
    for(let k=0;k<=5;k++)stem.push(add(pt(.68+.32*k/5,0,0),[k===5?.02:0,0,0]));
    stem.push(add(pt(1,1,0),[.03,.03,0]));
    wire(stem,.035,T.dark,WOOD,lod?4:6);
    // The gunwale along the sheer.
    for(const side of [-1,1])for(let i=0;i<N;i++)beam(add(pt(i/N,1,side),[0,.015,0]),add(pt((i+1)/N,1,side),[0,.015,0]),.05,.045,T.grey);
    // Thwarts and the stern seat, tapered to the hull at each corner.
    for(const t of [.12,.36,.6,.83]){
      const y=sheer(t)-.17,width=t===.12?.34:.22,seat=mul(T.grey,1.1);
      const q=(s,d,h)=>{
        const u=t+s*width/(2*len);
        return [(u-.5)*len,y+h,d*(breadth(u,y+h)-.013)];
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
    for(let t=.1;t<.92;t+=.08){
      const pts=[];
      for(let k=1;k<=7;k++)pts.push(at(pt(t,k/8,1),normal(t,k/8,1),-.035));
      const back=[];
      for(let k=7;k>=1;k--)back.push(at(pt(t,k/8,-1),normal(t,k/8,-1),-.035));
      wire([...back,...pts],.014,T.dark,WOOD,3);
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
    // Oarlocks, the oars shipped along the thwarts, and a ring at the stem for the painter.
    for(const side of [-1,1]){
      const p=add(pt(.6,1,side),[0,.04,0]);
      tube(add(p,[-.05,0,0]),add(p,[-.05,.1,0]),.009,.009,T.iron,IRON,4);
      tube(add(p,[.05,0,0]),add(p,[.05,.1,0]),.009,.009,T.iron,IRON,4);
      tube(add(p,[-.05,.1,0]),add(p,[.05,.1,0]),.009,.009,T.iron,IRON,4);
      const loom=[-1.75,sheer(.12)-.127,side*.215],blade=[1.45,sheer(.83)-.143,side*.164];
      farMereOar(loom,blade,mul(T.wood,1.15));
      // Secure the shipped oars to the end seats, including when this
      // same hull is laid upside down on the shore trestles.
      aside(farSeed('mere/lash'),()=>{
        for(const t of [.12,.83]){
          const x=(t-.5)*len,oar=lerp(loom,blade,(x-loom[0])/(blade[0]-loom[0]));
          const s=t===.12?.026:.065,h=t===.12?.029:.015;
          const tie=(d,r)=>at(at(oar,Z,d),Y,r);
          wire([tie(-s-.011,-h),tie(-s,h*.71),tie(0,h),tie(s,h*.71),tie(s+.011,-h)],.007,T.rope,CLOTH,5);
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
    wire(pts,.011,T.rope,CLOTH,4);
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
  // And one sunk in the west bay, its bow up through the ice.
  farPlace(boat,-120.8,-101.4,{y:L-.52,turn:2.4,lean:[.26,-.14]});
}

// The island's lower crown spreads across the water in front of the moon.
// Follow the instanced tree's lean, so hooks and roots meet its actual trunk.
function farMereWidow(segs,rows){
  const T=farMereTone,brass=tint(0xad8750),bark=tint(0x423737);
  const place=([x,y,z])=>[0,4,8].map(i=>rows[i]*x+rows[i+1]*y+rows[i+2]*z+rows[i+3]);
  const trunk=h=>{
    for(const [a,b,,,order] of segs)if(!order&&a[1]<=h&&b[1]>=h)return place(lerp(a,b,(h-a[1])/(b[1]-a[1])));
    return place([0,h,0]);
  };
  // Dead roots grip the slope, tips buried in the sloping turf.
  for(let k=0;k<11;k++){
    const a=k*TAU/11,d=dir(a),across=dir(a+PI/2);
    let p=trunk(rnd(.22,.67)),radius=rnd(.105,.235);
    for(let j=0;j<4;j++){
      const q=at(at(p,d,rnd(.48,.74)),across,rnd(-.28,.28));
      q[1]=farGround(q[0],q[2])+radius*(j===3?-1.3:j===0?.85:.26);
      tube(p,q,radius,radius*.64,bark,BARK,6);
      if(j===1){
        const b=at(at(q,d,.7),across,rnd(-.67,.67));
        b[1]=farGround(b[0],b[2])-.065;
        tube(q,b,radius*.6,.019,T.bark,BARK,4);
      }
      radius*=.64;p=q;
    }
  }
  const boughs=[
    [1.25,[-1.2,2.7,.3],[-2.18,3.85,.1],[-3.22,3.61,-.24],[-4.58,4.57,.15],[-5.16,4.5,.01]],
    [1.25,[1.26,2.55,.5],[2.22,2.75,.18],[3.09,3.34,.25],[4.07,3.01,.04],[4.89,3.29,-.2]],
    [1.91,[-.06,3.2,-1.15],[.4,3.8,-1.85],[.23,4.36,-2.87],[.53,5.27,-3.41],[.39,5.63,-3.89]],
    [3.15,[-.69,5.21,.15],[-1.55,5.8,.63],[-2.38,5.86,.51],[-2.81,6.93,.71],[-3.75,7.31,.96]],
    [3.53,[.75,5.24,-.27],[1.16,6.21,.48],[2.1,6.86,.53],[2.19,7.47,.41],[2.67,8.04,.74]],
    [4.47,[-.26,6.85,-.52],[-.15,7.11,-1.32],[-1.04,7.51,-2.17],[-1.16,8.37,-2.89]]
  ];
  const foot=trunk(0);
  boughs.forEach(([h,...path],k)=>{
    let p=trunk(h),r=k<3?.243:.164;
    let tie;
    for(let i=0;i<path.length;i++){
      const q=add(foot,path[i]),t=norm(sub(q,p)),end=i===path.length-1;
      const nr=end?.008:r*.73;
      // Knees like old knuckles where the tree changes direction. Keep
      // each chain and each fork pinned to the bent centre line.
      const lateral=norm(cross(t,Y)),mid=at(at(lerp(p,q,.56),lateral,.157*sin(31*i+k)),Y,.127*cos(5*i+k));
      const along=f=>f<.56?lerp(p,mid,f/.56):lerp(mid,q,(f-.56)/.44);
      tube(at(p,t,-r*.44),lerp(p,mid,1.064),r,nr*1.17,bark,BARK,i<3?7:5);
      tube(lerp(mid,p,.06),at(q,t,nr*.51),nr*1.17,nr,bark,BARK,i<3?7:5);
      if(i<3)aside(farSeed('mere/knuckle'+k+i),()=>{
        lump(mid,[r*.92,r,r*.96],mul(T.bark,.8),BARK,7,4,.19);
      });
      for(const sign of [-1,1]){
        const d=norm(add(t,[rnd(-1.35,1.35),rnd(.4,2.3),sign*rnd(.46,1.26)]));
        const a=along(rnd(.49,.98)),b=at(a,d,rnd(.45,1.3)),c=at(b,norm(add(d,dir(rnd(0,TAU),.26))),rnd(.29,.9));
        tube(a,b,r*.38,r*.15,bark,BARK,5);
        tube(b,c,r*.15,.003,T.bark,BARK,4);
        tube(lerp(a,b,.7),at(b,dir(rnd(0,TAU),.9),rnd(.27,.72)),r*.105,.002,T.bark,BARK,3);
        aside(farSeed('mere/twig'+k+i+sign),()=>{
          const tip=at(c,dir(rnd(0,TAU),rnd(-.56,1.14)),rnd(.29,.81));
          const fork=lerp(b,c,.58);
          tube(fork,tip,.018,.006,T.bark,BARK,3);
          tube(lerp(fork,tip,.58),at(tip,dir(rnd(0,TAU),.86),.25),.009,0,T.bark,BARK,3);
          if(rnd()<.37)tube(b,at(at(b,Y,-rnd(.19,.68)),lateral,.09),.013,.002,T.bark,BARK,3);
        });
      }
      if(k<3&&(i===2||i===3)){
        const hook=along(.6),lit=i===2,stem=at(hook,Y,i===2?-.86-rnd(.01,.26):-.6);
        if(lit)tie=hook;
        else aside(farSeed('mere/ribbon'+k),()=>{
          // The remnants of a funeral garland. Trace the cord from
          // the lantern's knot to the bell so both ends touch bark.
          const silk=tint(0x751c2c),cord=Array.from({length:11},(_,j)=>{
            const f=j/10;
            return at(lerp(tie,hook,f),Y,-.557*4*f*(1-f));
          });
          wire(cord,.014,T.rope,CLOTH,4);
          const across=norm([hook[0]-tie[0],0,hook[2]-tie[2]]),out=cross(across,Y);
          for(const j of [2,5,8]){
            const start=cord[j],drop=rnd(.287,.651);
            const tail=(i,s)=>{
              const t=i/6,w=.064*(1-.6*t),twist=1.9*t;
              const right=add(mul(across,cos(twist)),mul(out,sin(twist)));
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
        });
        wire([hook,stem],.013,T.iron,IRON,5);
        // Mourning lanterns and the small, silent bells between them.
        if(lit){
          const base=at(stem,Y,-.31);
          lathe(base,[[0,0],[.124,.052],[.124,.084],[.091,.094]],6,brass,BRASS);
          lathe(base,[[.069,.09],[.091,.17],[.071,.24]],6,tint(0xc6e4f9,1.33),LAMP);
          lathe(base,[[.118,.227],[.079,.261],[.01,.314]],6,T.iron);
          for(let j=0;j<4;j++){
            const post=at(base,dir(j*PI/2),.099);
            tube(at(post,Y,.057),at(post,Y,.246),.009,.009,T.iron,IRON,4);
          }
          if(k===0)farLight(at(base,Y,.134),[.74,1.17,1.8],6.1);
        }else{
          lathe(at(stem,Y,-.205),[[.114,0],[.117,.022],[.075,.077],[.061,.163],[.008,.215]],8,brass,BRASS);
          tube(stem,at(stem,Y,-.238),.009,.014,T.iron,IRON,4);
        }
      }
      p=q;r=nr;
    }
  });
}

// ---- The island: a low hump of frozen turf and stone with one great dead tree, a cairn
// on its south side with a lantern on it that nobody lights, and a stake at the landing.
function farMereIsle(){
  const L=farMere.level,[cx,cz]=farMere.island,T=farMereTone;
  let segs,barkSeed;
  aside(farSeed('mere/island tree'),()=>{segs=farTreeSkeleton('crook');barkSeed=seed});
  const emit=lod=>aside(barkSeed,()=>farTreeEmit(segs,lod,mul(T.bark,.92)));
  const tree=farMereKit('island tree',[[emit,26],[emit,80],[emit,Infinity]]);
  farPlace(tree,cx-.5,cz+.6,{turn:2.1,scale:1.38,lean:[.05,-.04]});
  aside(farSeed('mere/branches'),()=>farMereWidow(segs,tree.places[0].rows));
  farPillar(cx-.5,cz+.6,.5);
  // Stones round its edge, half sunk, some standing out in the water.
  for(let i=0;i<11;i++){
    const a=i/11*TAU+rnd(-.2,.2),r=farMere.islandRadius*rnd(.8,1.18),x=cx+cos(a)*r,z=cz+sin(a)*r;
    const size=[rnd(.3,.85),rnd(.22,.55),rnd(.3,.7)],col=mul(T.stone,rnd(.75,1.15));
    if(hypot(x+91.7,z+105.6)<1.6)continue;
    lump([x,farGround(x,z)-size[1]*rnd(.2,.55),z],size,col,ROCK,11,6,.12);
    if(size[0]>.55&&farMereDepth(x,z)<.2)farPillar(x,z,size[0]*.8);
  }
  // The cairn: flat stones stacked to a man's waist, a dark lantern on top.
  const kx=cx+1.5,kz=cz-2.3,g=farGround(kx,kz);
  let y=g-.05;
  for(let i=0;i<7;i++){
    const r=.45-i*.045,h=rnd(.07,.11);
    lump([kx+rnd(-.04,.04),y+h,kz+rnd(-.04,.04)],[r*rnd(.9,1.1),h,r*rnd(.85,1.05)],mul(T.stone,rnd(.7,1.1)),ROCK,9,4,.1);
    y+=h*1.7;
  }
  farMereLantern([kx,y+.19,kz],false,1);
  aside(farSeed('mere/cairn'),()=>{
    // The unlit lantern rests on a brass tray. Strands of old
    // offerings and split willow roots lie around the foot of the cairn.
    lathe([kx,y-.081,kz],[[.094,0],[.106,.052],[.186,.073],[.187,.096],[0,.096]],10,tint(0x946539),BRASS);
    const bronze=tint(0xa48051);
    for(let i=0;i<8;i++){
      const a=i*TAU/8,d=dir(a),u=dir(a+PI/2),p=[kx,g,kz];
      const line=[at(at(p,d,.194),Y,.618),at(at(p,d,.327),Y,.438),at(at(p,d,.43),Y,.239)];
      wire(line,.008,T.rope,CLOTH,4);
      tube(at(line[2],d,-.163),at(line[2],d,.029),.011,.016,T.iron,IRON,4);
      const r=at(line[1],d,.017);
      tube(at(r,d,-.043),r,.042,.038,bronze,BRASS,6,true);
      const toe=at(at(p,d,rnd(.588,1.066)),u,rnd(-.18,.18));
      toe[1]=farGround(toe[0],toe[2])-.035;
      const root=at(at(p,d,.26),Y,.086),fork=at(lerp(root,toe,.48),Y,.06);
      tube(root,fork,.034,.023,T.bark,BARK,4);
      tube(fork,toe,.024,.008,T.bark,BARK,4);
      const bud=at(toe,u,.177);
      bud[1]=farGround(bud[0],bud[2])-.015;
      tube(fork,bud,.011,.004,T.bark,BARK,3);
    }
  });
  farPillar(kx,kz,.48);
  // The stake at the landing, with an iron ring.
  const sx=-91.25,sz=-105.2,sg=farGround(sx,sz);
  tube([sx,sg-.4,sz],[sx+.04,sg+.85,sz-.02],.075,.06,T.pile,WOOD,7,true);
  farMereRing([sx+.03,sg+.62,sz-.09],.07,.012,T.iron,IRON,8,[0,1]);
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
      const rime=lerp(col,tint(0x8d919a),.3);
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
      farMereFloe([x,y,z],jagged(rx+.21,9),X,Z,Y,.06,heart,white);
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
      const W=[.0052,.0085,.014][lod],steps=[3,2,1][lod],stem=Array.from({length:steps+1},(_,i)=>p(s.snap*i/steps));
      for(const turn of lod?[s.face]:[s.face,s.face+PI/2])
        farMereBlade(stem,stem.map((_,i)=>W*(1-.55*s.snap*i/steps)),dir(turn),dir(turn+PI/2,.12),foot,col);
      if(s.snap<1){
        // The broken top hangs down the wind from the fold.
        const q=stem[steps],L=h*(1-s.snap)*.8,end=add(q,[L*.55,-L*(.35+.6*s.leaves[0][3]),L*s.leaves[0][1]*.4]);
        farMereBlade([q,end],[W*.7,W*.3],Z,norm([.3,.25,1]),col,pale);
        continue;
      }
      // Leaves spring from the joints of the stem, stream out and droop.
      for(const [t,yaw,L,droop] of s.leaves.slice(0,[3,1,0][lod])){
        const o=dir(yaw),root=p(t),side=dir(yaw+PI/2),k=lod?.012:.0085;
        const q=u=>add(root,[o[0]*L*u*.8,L*(.62*u-(.4+.75*droop)*u*u),o[2]*L*u*.8]);
        const pts=lod?[root,q(.5),q(1)]:[root,q(.25),q(.6),q(1)];
        farMereBlade(pts,lod?[k*.6,k,0]:[k*.5,k,k*.7,0],side,norm([-o[0]*.5,.42,-o[2]*.5+.5]),mul(col,.8),pale);
      }
      if(!s.plume)continue;
      // The plume: a nodding rachis with its strands combed over to one side.
      const top=p(1),L=.24*s.size,nod=.35+.5*s.leaves[1][3];
      const rach=u=>add(top,[L*(.14*u+nod*u*u),L*(.9*u-nod*.75*u*u)-.02,L*.14*sin(s.face)*u]);
      const husk=lerp(mul(T.plume,.38+.34*s.size),rime,.05),tip=lerp(husk,rime,.32);
      if(lod===2){farMereBlade([p(.93),rach(.5),rach(1)],[.005,.03,0],dir(s.face),dir(s.face+PI/2,.1),husk,tip);continue}
      const w=lod?.02:.0048;
      farMereBlade([p(.96),rach(.35),rach(.72),rach(1.08)],[.004,w,w*.7,0],Z,norm([-.35,.1,1]),husk,tip);
      if(lod){farMereBlade([p(.97),rach(.45),rach(.95)],[.004,w*.8,0],X,norm([1,.1,-.3]),husk,tip);continue}
      for(let k=0;k<17;k++){
        const u=k/17,root=rach(u*.98),z=(k%3-1)*.5+.3*sin(k*4+s.face),l=L*(.44-.2*u)*(.7+.5*((k*7)%5)/5);
        const end=add(root,[l*(.42+.3*u),l*(.5-1.15*u),l*z*.8]);
        farMereBlade([root,end],[.0042,.0007],norm([-.4,.8,.45*z+.1]),norm([-.2,.12,z>0?1:-1]),husk,tip);
      }
    }
  };
  return farMereKit(name,[[build,11],[build,34],[build,90]],{shadow:false});
}
// Reedmace: long strap leaves standing in a fan, some folded at a kink, and here and there
// a stalk with a brown velvet head, rime on its shoulder, the oldest bursting into down.
function farMereMaceKit(name){
  const T=farMereTone,rime=tint(0xaeb7bd),down=tint(0x9d9079);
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
        r:rnd(.0115,.0145),col:mul(T.straw,rnd(.6,1)),head:mul(T.head,rnd(.75,1.25)),burst:j%3===1};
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
      const w=[.0082,.0115,.021][lod],pts=stops.map(q);
      farMereBlade(pts,stops.map(t=>t===1?0:w*(1-.45*t*t)),side,norm(add(mul(o,-.9),[0,s.kink?.3:.22,0])),mul(col,.32),lerp(col,rime,.28));
    }
    for(const s of lod===2?stalks.slice(0,4):stalks){
      const p=t=>[s.base[0]+s.lean[0]*s.h*t*t,s.base[1]+s.h*t,s.base[2]+s.lean[1]*s.h*t*t];
      const W=[.0042,.007,.012][lod],foot=mul(s.col,.35),h0=p(1),up=norm(sub(p(1),p(.9)));
      for(const v of lod===2?[X]:[X,Z])farMereBlade(lod?[p(0),p(1)]:[p(0),p(.5),p(1)],lod?[W,W*.7]:[W,W*.85,W*.7],v,v===X?Z:X,foot,s.col);
      const L=s.len,r=s.r*(lod===2?1.5:1),k=[7,4,3][lod],top=at(h0,up,L),tone=lerp(s.head,rime,.36);
      if(lod===2){tube(h0,top,r,r*.9,s.head,GRASS,3);continue}
      const rings=lod?[[0,.4],[.12,1],[.93,.95],[1,.2]]:[[-.01,.3],[.03,.82],[.12,1],[.86,1],[.96,.78],[1,.25]];
      for(let i=1;i<rings.length;i++)
        tube(at(h0,up,L*rings[i-1][0]),at(h0,up,L*rings[i][0]),r*rings[i-1][1],r*rings[i][1],i===rings.length-1?tone:s.head,GRASS,k);
      const spike=at(top,up,L*.62);
      for(const v of [X,Z])farMereBlade([at(top,up,-.01),spike],[W*.55,0],v,v===X?Z:X,s.col,lerp(s.col,rime,.5));
      if(s.burst&&!lod){
        // Down spilling from one side of a split head.
        for(let i=0;i<9;i++){
          const a=i*2.4,root=at(at(h0,up,L*(.3+.06*i)),dir(a*.35),r*.8),end=add(root,[.022*cos(a)+.03,.008-.006*i,.026*sin(a)]);
          farMereBlade([root,lerp(root,end,.6),end],[.004,.013,.003],norm([sin(a),.8,cos(a)]),norm([cos(a),.25,sin(a)]),down,lerp(down,rime,.45));
        }
      }
    }
  };
  return farMereKit(name,[[build,11],[build,34],[build,90]],{shadow:false});
}
// A tussock of sedge: a dark stool of old thatch with fine blades arching out of it, their
// tips white with rime.
function farMereSedgeKit(name,tone,L){
  const rime=tint(0xb3bcc2);
  let blades=null;
  const build=lod=>{
    blades??=Array.from({length:46},(_,j)=>{
      const f=j*2.39996+rnd(-.35,.35),old=j%4===3;
      return {f,r:rnd(.02,.12),L:L*rnd(.55,1.1)*(old?.8:1),up:old?rnd(.12,.4):rnd(.7,1.35),out:rnd(.3,.75),
        fall:old?rnd(.55,.8):rnd(.35,1.05),col:mul(tone,old?rnd(.32,.55):rnd(.55,1.15))};
    });
    const stool=mul(tone,.3),k=lod?5:8;
    if(lod<2)for(let i=0;i<k;i++){
      const a=i*TAU/k,b=(i+1)*TAU/k,r=.17+.03*sin(i*2.6),s=.17+.03*sin(((i+1)%k)*2.6);
      const p=[cos(a)*r,-.07,sin(a)*r],q=[cos(b)*s,-.07,sin(b)*s],t=[0,.115,0];
      for(const [v,m,c] of [[p,a,.5],[t,(a+b)/2,1],[q,b,.5]])V(v,norm(dir(m,.2)),0,c,mul(stool,c),GRASS);
    }
    for(let j=0;j<blades.length;j+=[1,2,4][lod]){
      const s=blades[j],o=dir(s.f),side=dir(s.f+PI/2),w=[.0048,.0085,.015][lod];
      const q=t=>add([o[0]*s.r,.045,o[2]*s.r],[o[0]*s.L*(s.out*t+.2*t*t),s.L*(s.up*t-s.fall*t*t),o[2]*s.L*(s.out*t+.2*t*t)]);
      const stops=[[0,.22,.48,.75,1],[0,.45,1],[0,.5,1]][lod];
      farMereBlade(stops.map(q),stops.map(t=>t===1?0:w*(1-.5*t)),side,norm([o[0]*-.45,.5,o[2]*-.45]),mul(s.col,.34),lerp(s.col,rime,.42));
    }
  };
  return farMereKit(name,[[build,10],[build,27],[build,65]],{shadow:false});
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
  const reeds=[farMereReedKit('reeds',1.85,20,.34),farMereReedKit('tall reeds',2.35,24,.42),farMereMaceKit('reedmace')];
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
    const bed=farFbm(x*.16+21,z*.16-4,2)+(k-1)*.07,mace=bed>.56;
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
    tube([x,g-.3,z],top,rnd(.09,.12),rnd(.06,.1),T.pile,WOOD,7,true);
    tube(at(top,Y,-.024),[x+rnd(-.04,.04),h+rnd(.05,.16),z],.06,.01,T.pile,WOOD,5);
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
    // The root plate, torn up.
    for(let j=0;j<7;j++){
      const f=j/7*TAU+rnd(-.3,.3),o=add(mul(side,cos(f)*rnd(.7,1.4)),mul(up,sin(f)*rnd(.6,1.2)));
      tube(base,add(add(base,o),mul(toward,-rnd(.1,.5))),.12,.02,mul(T.bark,.8),BARK,5);
    }
    lump(add(base,mul(toward,-.15)),[.55,.6,.55],tint(0x2a2520),ROCK,9,5,.25);
    farPillar(base[0],base[2],.7);
  });
  // An oar in the marsh ice.
  farMereOar([-72.8,L+.05,-81.4],[-70.2,L+.03,-82.9],mul(T.wood,.95));
  // The drying rack.
  const rx=-109.2,rz=-59.9,g=farGround(rx,rz);
  for(const o of [-1.25,1.25]){
    tube([rx,g-.3,rz+o],[rx,g+1.85,rz+o],.06,.05,T.pile,WOOD,7,true);
    farPillar(rx,rz+o,.08);
  }
  tube([rx,g+1.8,rz-1.45],[rx,g+1.8,rz+1.45],.035,.035,T.dark,WOOD,6);
  farMereNet([rx+.04,g+1.78,rz-1.2],[rx+.04,g+1.78,rz+1.2],1.25,T.cloth);
  farMereNet([rx-.06,g+1.78,rz-1.1],[rx-.06,g+1.78,rz+1.0],.9,mul(T.cloth,1.3));
  aside(farSeed('mere/drying rack'),()=>{
    for(const [x,z] of [[.04,-1.2],[.04,1.2],[-.06,-1.1],[-.06,1]]){
      wire([[rx+x,g+1.776,rz+z],[rx+x*.64,g+1.827,rz+z],[rx,g+1.834,rz+z],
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
  return true;
});
