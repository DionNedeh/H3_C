'use strict';
const hashGrid=new Float32Array(256*256);
for(let i=0;i<hashGrid.length;i++)hashGrid[i]=rnd(-1,1);
function noise(x,y){
  let a=floor(x),b=floor(y),u=x-a,v=y-b;
  u*=u*(3-2*u);v*=v*(3-2*v);
  return mix(mix(hashGrid[(a&255)+((b&255)<<8)],hashGrid[((a+1)&255)+((b&255)<<8)],u),
             mix(hashGrid[(a&255)+(((b+1)&255)<<8)],hashGrid[((a+1)&255)+(((b+1)&255)<<8)],u),v);
}
function trail(z){return max(0,z-3.1)*.365+sin(z*.91)*.29}
function road(x,z){return abs(x-trail(z))+.28*noise(x*1.7,z*1.31)+.1*noise(x*4,z*5)}
function ground(x,z){
  let dist=road(x,z),side=smooth(1.25,2.84,dist),hills=smooth(4.2,13,hypot(x,z*.73));
  let h=.036+.053*noise(x*1.43,z*1.92)+.076*noise(.64*x+.92,.87*z+10)+.015*noise(x*6,z*6);
  h+=side*(.21+.25*noise(x*.51,z*.397)+.089*noise(x*2,z*2));
  const banks=smooth(2.7,7.6,dist);
  h+=hills*max(banks,1-smooth(-7,2,z))*(1.25+.94*noise(x*.186,z*.19)+.866*noise(x*.273,z*.137));
  h+=smooth(16,56,hypot(x,z))*(3.2+3.2*noise(x*.053,z*.052));
  h-=.074*exp(-.47*(x-.852)**2-1.6*(z-5.44)**2)+.094*exp(-.76*(x-3.02)**2-.91*(z-9.065)**2);
  h+=.011*noise(x*8.8,z*8.4)*smooth(5.3,7.86,z);
  let flat=1-smooth(3.56,5.62,abs(x));
  return mix(h,.032+.077*noise(x*.81,z*1.12),flat*(1-smooth(1.34,3.51,z))*smooth(-9.17,-5.6,z));
}
function land(){
  batch=terrain;
  let xs=[],zs=[];
  for(let x=-63;x<=63;) {xs.push(x);x+=abs(x)<8?.094:abs(x)<14?.26:1.25}
  for(let z=-66;z<=46;) {zs.push(z);z+=(z>-2&&z<15)?.097:z>-9?.34:1.21}
  // Keep a temporary copy of the sampled heights while dressing the trail.
  // A second ground() lookup misses the coarse triangles on the outer banks.
  const heights=new Float32Array(xs.length*zs.length);
  let row,index=0;
  for(let z of zs){
    let line=[];
    for(let x of xs){
      let y=ground(x,z),n=norm([ground(x-.058,z)-ground(x+.058,z),.116,ground(x,z-.058)-ground(x,z+.058)]);
      heights[index++]=y;
      let k=smooth(1.1,2.68,road(x,z));
      let c=lerp(tint(0x665342),tint(0x424126),k);
      line.push([[x,y,z],n,mul(c,(.89+.22*noise(x*2,z*2))*mix(.46,1,smooth(-.015,.113,y)))]);
    }
    if(row)for(let i=1;i<line.length;i++){
      for(let [p,n,c] of [row[i-1],line[i-1],row[i],row[i],line[i-1],line[i]]) V(p,n,p[0],p[2],c,SOIL);
    }
    row=line;
  }
  batch=pond;
  face([-12,0,-5],[-12,0,19],[13,0,19],[13,0,-5],Y,tint(0x21201a),WATER);
  function cell(grid,q){
    let lo=0,hi=grid.length-1;
    while(hi-lo>1){
      const m=(lo+hi)>>1;
      if(grid[m]>q)hi=m;else lo=m;
    }
    return lo;
  }
  return (x,z)=>{
    const i=cell(xs,x),j=cell(zs,z),stride=xs.length,k=i+stride*j;
    const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j]);
    const a=heights[k+1],b=heights[k+stride];
    return u+v<=1 ? heights[k]*(1-u-v)+a*u+b*v
                  : heights[k+stride+1]*(u+v-1)+a*(1-v)+b*(1-u);
  };
}
function card(a,b,span,col,m,normal,skew=1){
  const u=mul(span,.5),v=mul(u,skew);
  face(sub(a,u),add(a,u),add(b,v),sub(b,v),normal,col,m);
}
// Bent trunks with continuous bark and fluted buttresses. The rings share
// positions and normals at every bend, even where a branch leaves the trunk.
function barkColumn(points,radii,sides,col){
  const [x,,z]=points[0],phase=(x+z)*.72;
  const rows=points.map((p,j)=>{
    const r=radii[j],t=j/(points.length-1),twist=.24*t;
    return Array.from({length:sides},(_,i)=>{
      const a=i*TAU/sides,groove=sin(5*a+phase)+.43*cos(3*a-phase);
      const bulge=1+groove*(.036+.073*(1-smooth(0,.25,t)));
      return [at(p,dir(a+twist),r*bulge),mul(col,.93+.11*groove)];
    });
  });
  const circumference=TAU*radii[1];
  let length=phase;
  for(let j=0;j<rows.length;j++){
    const row=rows[j],prev=rows[max(0,j-1)],next=rows[min(rows.length-1,j+1)];
    if(j)length+=hypot(...sub(points[j],points[j-1]));
    for(let i=0;i<sides;i++){
      const around=sub(row[(i+1)%sides][0],row[(i+sides-1)%sides][0]);
      const normal=norm(cross(sub(next[i][0],prev[i][0]),around));
      row[i].push(normal,length);
    }
    if(!j)continue;
    const corner=(ring,i)=>{
      const [p,c,n,s]=ring[i%sides];
      V(p,n,s,circumference*i/sides,c,BARK);
    };
    for(let i=0;i<sides;i++){
      corner(prev,i);corner(row,i);corner(row,i+1);
      corner(prev,i);corner(row,i+1);corner(prev,i+1);
    }
  }
}
function pine(x,z,H,r,lod=0){
  if(lod&&x<-4&&abs(x-5.247-(z-13.708)*.771)<(13.708-z)*.107)return;
  let bottom=ground(x,z)-.14;
  const pos=[x,bottom,z],lean=dir(rnd(0,TAU)),bent=rnd(.12,1.45);
  let axis=f=>at(at(pos,Y,H*f),lean,bent*f);
  let c=mul(tint(0x514336),rnd(.48,.93)),green=mul(tint(0x3f4938),rnd(.55,1.06));
  if(lod===2){
    batch=woods;
    let w=H*rnd(.224,.325);
    for(let i of [0,1])card(pos,axis(1),mul(dir(i*1.57+.23),w),mul(green,.57),DISTANT,Y);
    return;
  }
  batch=lod?woods:solid;
  if(!lod){
    barkColumn([pos,axis(.019),axis(.067),axis(.24),axis(.52),axis(1)],
      [1.65*r,1.31*r,.985*r,.81*r,.62*r,.015],14,c);
    skip(4); // UV offsets of the two old lower trunk sections.
    for(let i=0;i<8;i++){
      let d=dir(i*.785+rnd(-.38,.38)),a=at(pos,d,r*2.48),b=at(a,d,r*rnd(1.5,3.8));
      a[1]=ground(a[0],a[2]);b[1]=ground(b[0],b[2])-.045;
      tube(axis(rnd(.021,.049)),a,r*.533,r*.4,c,BARK,6);
      tube(a,b,r*.4,.018,c,BARK,6);
    }
  }else tube(pos,axis(.52),r*1.13,r*.62,c,BARK,6);
  if(lod)tube(axis(.52),axis(1),r*.62,.015,c,BARK,6);else skip(2);
  let base=rnd(.16,.47),count=lod?73:108,angle=rnd(0,TAU);
  for(let i=0;i<count;i++){
    let t=i/count,f=.104+t*.897;
    let a=angle+i*2.405+rnd(-.23,.23),d=dir(a);
    let width=min(3.65,H*.171)*pow(1-f,.686)*rnd(.68,1.31);
    let down=rnd(.091,.42)-.42*f,root=axis(f);
    let mid=at(root,dir(a,-down),width*.497);
    let tip=at(at(root,dir(a,-down),width),Y,width*.163);
    if(f<base){
      if(lod||rnd()<.388)continue;
      let e=lerp(root,mid,rnd(.23,1.21));
      tube(root,e,r*.167,.012,c,BARK,5);
      if(rnd()<.5)tube(lerp(root,e,.68),at(e,dir(a+.72,.44),.283),.019,.005,c,BARK,4);
      continue;
    }
    if(!lod){
      // Above the boughs the needles hide the narrower end of the stem.
      // A tapered triangle fan is enough here, even against the moon.
      tube(root,mid,r*.111,.021,c,BARK,f>.42?3:5);
      tube(mid,tip,.021,0,c,BARK,3);
      batch=plants;
    }
    let j=dir(a+1.571);
    let scale=width*(lod?.732:.592),color=mul(green,rnd(.66,1.13));
    card(lerp(root,tip,-.07),tip,mul(j,scale),color,FIR,norm(at(Y,d,.48)),.77);
    card(root,tip,mul(norm(at(Y,j,rnd(-.6,.6))),scale*.845),mul(color,.92),FIR,norm(at(j,Y,.62)),.733);
    if(!lod){
      for(let s of [-1,1]){
        let v=at(lerp(root,tip,.876),dir(a+1.57*s,-.42),width*.251);
        card(lerp(root,mid,.34),v,mul(norm(at(j,Y,-s*.65)),width*.51),color,FIR,norm(at(Y,j,s*.44)),.81);
      }
      batch=solid;
    }
  }
}
// Recursive bare hardwoods. Asymmetric forks keep the trees open to the mist.
// The branches of the near trees are noted by the tree's x,z so birds can find a perch.
const perches={};
function deadwood(x,z,H,r,lean,lod=0,arch=false){
  batch=lod?woods:solid;
  let p=[x,ground(x,z)-.201,z],c=mul(tint(0x4c3d33),rnd(.52,.96));
  const log=lod?null:perches[x+','+z]=[];
  // Lift the outermost tips of the east crown above the roofline. Use
  // the same continuous curve at branch junctions and at the bird perches.
  const bendTip=q=>arch?at(q,Y,1.35*(1-smooth(.4,3.42,q[0]))):q;
  function branch(root,d,L,R,depth){
    let a=root,v=d,k=depth<2?3:5,bend=rnd(-1,1);
    for(let i=1;i<=k;i++){
      let end=i/k;
      v=norm(add(v,[rnd(-.253,.253),rnd(-.174,.23),rnd(-.238,.238)]));
      let b=at(a,v,L/k);
      const from=bendTip(a),to=bendTip(b);
      // The tiny terminal sprays are seen almost entirely in silhouette.
      // Close their ends with tapered tips. Keep every fork and perch.
      const tip=depth===0&&i===k;
      tube(from,to,R*(1-(i-1)/k*.71),tip?0:R*(1-end*.71),c,BARK,depth>2?7:depth<2?3:4);
      if(log)log.push([from,to,R*(1-end*.71)]);
      if(depth>0&&i>=2&&(i===k||rnd()<.68)){
        let angle=atan2(v[2],v[0])+(i%2?1:-1)*rnd(.77,1.846)*Math.sign(bend);
        let dir1=norm(at(v,dir(angle,rnd(-.64,.75)),rnd(.764,1.673)));
        branch(b,dir1,L*rnd(.408,.717),R*(1-end*.477)*.572,depth-1);
      }
      a=b;
    }
    if(depth>0)branch(a,v,L*rnd(.42,.68),R*.319,depth-1);
  }
  const trunk=[p],radii=[r*1.63];
  for(let i=1;i<=9;i++){
    let t=i/9, b=[x+lean*H*t*t+sin(i*.747)*r,p[1]+H*t,z+cos(i*.651)*r-pow(t,2)*.57];
    let radial=r*(1-t*.976);
    trunk.push(b);radii.push(radial);
    // Preserve the exact forks and perches. Each old section consumed two
    // tube offsets and a 12-sided, seven-band lump at its joint.
    skip(2+1+12*6);
    if(i>1){
      let theta=i*2.402;
      let d=norm(dir(theta,rnd(.047,.893)));
      branch(b,d,H*rnd(.218,.416)*(1-.614*t),r*(1-.832*t)*.594,lod?2:3);
    }
  }
  barkColumn(trunk,radii,lod?8:16,c);
  if(!lod)for(let i=0;i<8;i++){
    let a=i*.784,e=at(p,dir(a),r*rnd(2.6,5.2));e[1]=ground(e[0],e[2])-.046;
    tube(at(p,Y,r*1.84),e,r*.607,.052,c,BARK,7);
  }
}
function treeLine(){
  seed=24762;
  for(let i=0;i<480;i++){
    let a=rnd(0,TAU),r=rnd(20,56),x=r*cos(a),z=-6+r*sin(a);
    if(z<12)pine(x,z,rnd(12,30),.33,2);
  }
  for(let i=0;i<115;i++){
    let x=rnd(-24,25),z=rnd(-25,11);
    if((abs(x)<7&&z>-9)||hypot(x,z)<9.3||(z>1&&x>-8&&x<11))continue;
    pine(x,z,rnd(12,24),rnd(.135,.447),1);
  }
  for(let [x,z,h,r] of [[-5.61,-2.71,17,.31],[-7.65,1.8,19,.357],[-8.9,4.28,21,.41],[-3.6,-8,21,.354],
    [-1.24,-11.6,20,.2],[3.6,-9.7,19,.311],[6.73,-8.1,17,.277],[8.8,-6.4,23,.48],[8.04,-.64,19,.341],
    [6.106,1.34,17,.275],[8.9,3.67,22,.37],[9.49,6.78,19,.33],[-3.5,8.7,18,.35],[7.8,8.48,20,.44]])
    pine(x,z,h,r);
  seed=7181;
  deadwood(-4.69,3.428,11.69,.411,.15);
  deadwood(5.46,-2.19,12.93,.33,-.138);
  deadwood(-6.6,-6.4,15,.257,.072,1);
  deadwood(7.2,5.24,13.87,.413,.06,0,true);
  deadwood(-1.934,8.05,14.27,.38,-.105);
  for(let i=0;i<27;i++){
    let x=pick([-1,1])*rnd(4.7,16.9),z=rnd(-14.8,2.8);
    if(i%4===0)deadwood(x,z,rnd(3.01,6.21),rnd(.039,.116),rnd(-.16,.16),1);
    else pine(x,z,rnd(2.61,6.46),rnd(.031,.134),1);
  }
  for(let [x,z,h] of [[-5.42,1.44,4.38],[-4.22,5.16,2.611],[5.87,2.574,3.377],[6.435,4.308,5.826],[-5.95,-4.71,8.66]])
    pine(x,z,h,h*.021);
}

// Where each fence post stands, and the last rail ends, for walking and for the fence behind the viewer.
const fencePosts=[],fenceTail={};
function railPost(a,b,side,index){
  const col=mul(oak,rnd(.41,.707)),roll=rnd(-.25,.25);
  beam(a,b,.135,.156,col,WOOD,X,roll);
  // A rain-shedding bevel, and a band of iron at a few of the old joints.
  // Work in the actual tilted, twisted frame of the split post.
  aside(4516+index*19+side,()=>{
    const axis=norm(sub(b,a)),z=norm(cross(axis,X)),x=cross(z,axis);
    const along=at(mul(x,cos(roll)),z,-sin(roll)),across=cross(axis,along);
    const p=(dx,dz,h)=>at(at(at(b,along,dx),across,dz),axis,h);
    const pitch=rnd(-.04,.04);
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const base=corners.map(([i,j])=>p(i*.0675,j*.078,-.002));
    const end=corners.map(([i,j])=>p(i*.046,j*.055,.063+i*pitch));
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      const n=norm(cross(sub(base[j],base[i]),sub(end[i],base[i])));
      face(base[i],end[i],end[j],base[j],n,mul(col,.82),WOOD,.067,.15);
    }
    face(...end,norm(at(axis,along,-pitch/.046)),mul(col,.62),WOOD,.092,.11);
    if((index+side)%3===0){
      beam(lerp(a,b,.921),lerp(a,b,.964),.147,.168,rust,IRON,X,roll);
      const q=at(lerp(a,b,.943),along,-side*.07);
      tube(q,at(q,along,-side*.013),.017,.012,steel,IRON,6,true);
    }
  });
}
function splitRail(){
  batch=solid;
  fencePosts.length=0;
  for(let d of [-1,1]){
    let last=[];
    for(let i=0;i<6;i++){
      let z=3.489+i*1.724, x=trail(z)+d*(2.744+.18*i)+rnd(-.225,.225);
      let a=[x,ground(x,z)-.22,z],b=add(a,[rnd(-.21,.185),rnd(1.058,1.45),rnd(-.164,.164)]);
      railPost(a,b,d,i);
      if(i===1)aside(34979+d,()=>orchardGate(x,z,d));
      for(let j=0;j<2;j++){
        let u=lerp(a,b,j?.821:.504);u[0]-=d*.091;
        if(i>0){
          let p=last[j],q=u;
          if(i===2&&j===1&&d<0) q=[u[0],a[1]+.191,u[2]-.177];
          if(i!==4||!j)beam(lerp(p,q,-.086),lerp(p,q,1.084),rnd(.108,.143),.069,mul(oak,rnd(.393,.617)),WOOD,Y,rnd(-.146,.103));
        }
        last[j]=u;
      }
      fencePosts.push([a[0],a[2],d]);
    }
    fenceTail[d]=last;
  }
}
// Two fragments of a much older boundary stand behind the split rails.
// The surviving ironwork runs out into the undergrowth, away from the
// walkable trail and the view of the porch. The east panel has subsided.
function orchardGate(x,z,d){
  const X0=x+d*.452,base=ground(X0,z),H=d<0?1.56:1.297;
  const rock=tint(0x696357),gold=tint(0x95714a),old=tint(0x534439);
  const stone=(h,w,t,c)=>box(X0,base+h,z,w,t,w,c,ROCK);
  stone(.031,.489,.63,mul(rock,.63));
  stone(.365,.525,.099,rock);
  stone(.422,.438,.056,mul(rock,.81));
  stone((H+.422)*.5,.366,H-.422,mul(rock,.46));
  const step=(H-.426)/5;
  for(let j=0;j<5;j++)stone(.426+step*(j+.5),rnd(.397,.419),step-.01,mul(rock,rnd(.65,1.1)));
  stone(H+.015,.444,.076,rock);
  stone(H+.089,.521,.091,mul(rock,.86));
  stone(H+.148,.42,.048,mul(rock,.63));
  // A little cap of carved stone survives above the sound pier.
  const top=[X0,base+H+.172,z];
  if(d<0){
    lathe(top,[[.168,0],[.146,.041],[.101,.053],[.069,.137],[.087,.148],
      [.088,.176],[.052,.189],[.026,.25],[0,.328]],8,rock,ROCK);
  }else{
    lathe(top,[[.168,0],[.146,.041],[.101,.053],[.087,.073],[0,.082]],8,rock,ROCK);
    tube(at(top,Y,.074),add(top,[.016,.187,-.029]),.021,.012,rust,IRON,6,true);
  }
  // Set a dark lancet of cast iron in the face of each pier.
  const q=(u,h)=>[X0+u,base+h,z+.219],m=.563*H+.2;
  for(const s of [-1,1]){
    const l=q(.106*s,m),a=q(0,m+.259),b=q(0,m-.259);
    wire([a,l,b],.017,old,IRON,5);
    tube(l,at(l,Z,.019),.024,.016,gold,BRASS,7,true);
    tube(q(0,m),q(s*.051,m+.074),.021,0,gold,BRASS,5);
  }
  tube(q(0,m-.12),q(0,m+.163),.019,.006,gold,BRASS,6);
  for(const h of [m-.212,m,m+.212])
    tube(at(q(0,h),Z,-.051),at(q(0,h),Z,.016),.025,.016,steel,IRON,6,true);
  const sink=d<0?.081:.525;
  const pt=(t,h)=>[X0+d*(.17+t),base+h-t*sink,z+.37*t];
  for(const h of [.28,.946,1.053])beam(pt(0,h),pt(1.953,h),.039,.042,steel,IRON);
  for(let j=0;j<9;j++){
    if(d===1&&j===6||d===-1&&j===4)continue;
    const t=.12+j*.217,h=1.212+.153*cos(t*2.974),tip=pt(t,h);
    const bottom=pt(t,.001);
    bottom[1]=min(bottom[1],ground(bottom[0],bottom[2])-.035);
    tube(bottom,tip,.019,.014,old,IRON,5);
    tube(at(tip,Y,-.022),at(tip,Y,.015),.032,.037,steel,IRON,6);
    tube(at(tip,Y,.015),at(tip,Y,.161),.037,0,steel,IRON,6);
    if(j<5){
      for(const s of [-1,1])beam(at(tip,Y,-.013),pt(t+.049*s,h+.084),.017,.014,rust,IRON);
      tube(at(pt(t,1),Z,-.006),at(pt(t,1),Z,.022),.026,.021,gold,BRASS,6,true);
    }
    if(j===0||j===2||j===5){
      const arc=[];
      for(let k=0;k<=10;k++){
        const a=TAU*k/10;
        arc.push(pt(t+.108*(1+cos(a)),.721+.223*sin(a)));
      }
      wire(arc,.012,steel,IRON,4);
    }
  }
}
// A curled beech leaf. Its stem and two tips tuck into the rendered soil,
// while the crease catches a fine glint of light on the way up the trail.
function fallenLeaf(x,z,r,d,surface){
  const col=mul(pick([tint(0x885528),tint(0x8b642e),tint(0x4b301d),tint(0x5d472c)]),rnd(.62,1.114));
  const side=cross(Y,d);
  function contact(u,v,h){
    const p=at(at([x,0,z],d,u*r),side,v*r);
    p[1]=surface(p[0],p[2])+.003+r*h;
    return p;
  }
  const a=contact(0,0,0),b=contact(1.68,0,.045),mid=contact(.81,0,.23);
  for(const k of [-1,1]){
    const tip=contact(.81,.48*k,0),n=norm(at(Y,side,k*.47));
    V(a,n,0,0,mul(col,.51),LEAF);V(mid,n,.5,.6,col,LEAF);V(tip,n,.5,1,col,LEAF);
    V(mid,n,.5,.6,col,LEAF);V(b,n,1,0,mul(col,.73),LEAF);V(tip,n,.5,1,col,LEAF);
  }
}
// Only scraps of the old paving remain above the mud. Each broken edge
// follows the sampled bank, leaving open water down the middle of the road.
function trailRemains(surface){
  batch=solid;
  aside(94517,()=>trailVerge(surface));
  for(const [z0,side,count] of [[3.54,-1,4],[4.08,1,2],[5.21,-1,6],[7.08,1,4],[8.23,-1,7],[9.94,1,5],[11.31,-1,8]]){
    for(let j=0;j<count;j++)for(let k=0;k<2;k++){
      if(k&&rnd()<.44)continue;
      const z=z0+.272*j,x=trail(z)+side*(.863+.328*k+rnd(-.038,.038)),h=surface(x,z);
      if(h<.025||abs(x)<.8&&z<4)continue;
      const angle=rnd(-.46,.21),along=dir(angle),across=dir(angle+PI/2);
      const w=rnd(.089,.157),d=rnd(.078,.129),rise=rnd(.009,.031);
      const c=mul(tint(pick([0x675c51,0x645950,0x70665a,0x55524a])),rnd(.5,.96));
      const center=[x,h+rise,z],edge=[];
      for(const [u,v] of [[-1,-.4],[-.56,-1],[.81,-1],[1,.27],[.63,1],[-.87,.97]]){
        const a=at(at(center,along,u*w),across,v*d);
        a[1]=mix(h,surface(a[0],a[2]),.68)+rise*rnd(.36,.86);
        const b=lerp(center,a,1.23);
        b[1]=surface(b[0],b[2])-.022;
        edge.push([a,b]);
      }
      const triangle=(a,b,q,paint)=>{
        const n=norm(cross(sub(b,a),sub(q,a)));
        for(const p of [a,b,q])V(p,n,p[0],p[2],paint,ROCK);
      };
      for(let i=0;i<edge.length;i++){
        const [a,b]=edge[i],[q,r]=edge[(i+1)%edge.length];
        triangle(center,q,a,c);triangle(a,q,b,mul(c,.79));triangle(q,r,b,mul(c,.55));
      }
    }
  }
  // Fronds grow into the light from the foot of the steps and fence.
  for(const [x,z,size] of [[-1.49,2.87,.62],[1.86,2.6,.57],[-1.73,4.18,.57],[2.09,4.81,.48],
    [-.82,7.65,.76],[3.65,8.31,.58],[4.86,10.91,.7],[1.32,10.4,.64],[5.15,-.95,.44],[4.12,-3.95,.53]]){
    const root=[x,surface(x,z)-.036,z],spin=rnd(0,TAU);
    for(let j=0;j<6;j++){
      const a=spin+j*2.4,u=dir(a),v=dir(a+PI/2),length=size*rnd(.62,1.11);
      const lift=rnd(.8,1.55),col=mul(tint(0x647045),rnd(.58,1));
      const p=t=>at(at(root,u,length*t),Y,length*t*(lift-.72*t));
      for(let i=0;i<9;i++){
        const t=(i+1)/9,c=p(t),width=length*(1.03-t)*.018+.001;
        const b=p(i/9);
        face(at(b,v,-width),at(b,v,width),at(c,v,width),at(c,v,-width),Y,col,LEAF);
        if(!i)continue;
        for(const s of [-1,1]){
          const span=length*(.035+.14*sin(PI*t)),angle=.55+t*.75;
          const tip=at(at(at(c,v,s*span),u,span*angle),Y,span*(.54-t*.42));
          const mid=at(lerp(c,tip,.54),Y,.016);
          for(const d of [-1,1]){
            const e=at(at(mid,u,length*.037*d),Y,-.011);
            const n=norm(cross(sub(e,c),sub(tip,c)));
            const nn=n[1]<0?mul(n,-1):n;
            for(const pt of [c,e,mid,mid,e,tip])V(pt,nn,0,pt===mid?.9:.2,pt===c?mul(col,.6):col,LEAF);
          }
        }
      }
    }
  }
}
// A few colonies of small ochre mushrooms emerging through leaf litter.
// Their rims overhang the stalks, with the gills paler than the wet caps.
function trailVerge(surface){
  const stem=tint(0xb7a385),gills=tint(0xe1c59e);
  for(const [x,z,count] of [[-1.191,3.773,4],[1.556,3.151,3],[-.973,5.571,4],
    [3.626,7.157,5],[1.176,9.643,3],[4.984,-1.654,4],[4.696,2.222,3]]){
    const cap=pick([tint(0x985938),tint(0xaa8259),tint(0x85432f)]);
    for(let j=0;j<count;j++){
      const off=dir(j*2.4),root=at([x,0,z],off,sqrt(j)*.115);
      root[1]=surface(root[0],root[2])-.018;
      if(root[1]<-.006)continue;
      const r=rnd(.043,.076)*(1-.082*j),p=at(at(root,Y,r*rnd(1.69,2.28)),off,.32*r);
      tube(root,p,.236*r,.135*r,stem,CLOTH,5);
      lathe(p,[[.108*r,-.141*r],[.536*r,-.062*r],[.98*r,-.15*r]],7,mul(gills,.72),CLOTH);
      lathe(p,[[.98*r,-.15*r],[r,0],[.628*r,.49*r],[0,.653*r]],7,mul(cap,rnd(.69,1.3)),CLOTH);
    }
  }
  // The same dark-red petals as the roses on the porch, carried a short
  // way down the drive. Sample all four corners on the actual soil mesh.
  for(let i=0;i<38;i++){
    const z=rnd(3.298,6.962),x=trail(z)+pick([-1,1])*rnd(.668,1.313);
    if(surface(x,z)<.018||z<3.46&&abs(x)<1.15)continue;
    const angle=rnd(0,TAU),u=dir(angle),v=dir(angle+PI/2),size=rnd(.018,.043);
    const p=(a,b,h)=>{
      const q=at(at([x,0,z],u,a*size),v,b*size);
      q[1]=surface(q[0],q[2])+.004+h*size;
      return q;
    };
    const c=mul(claret,rnd(1.3,2.7));
    for(const s of [-1,1]){
      face(p(-.8,0,0),p(.064,s*.65,.25),p(.731,s*.516,.35),p(.879,0,.104),
        norm(at(Y,v,-s*.23)),c,CLOTH);
    }
  }
}
function brush(surface){
  seed=5977;
  // Soil litter and dry beech leaves.
  batch=solid;
  for(let i=0;i<3050;i++){
    let z=rnd(2.28,13.3),x=trail(z)+rnd(-6.58,6.58),r=rnd(.012,.098),d=road(x,z);
    if(rnd()>.18+d*.263||d<1.234&&r>.058)continue;
    let h=ground(x,z);if(h<0)continue;
    const n=dir(rnd(0,TAU));
    if(i%4===0){
      lump([x,h,z],[r,r*rnd(.458,.896),r*.751],mul(tint(0x655441),rnd(.45,1.2)),ROCK,5,3,.194);
    }else fallenLeaf(x,z,r,n,surface);
  }
  for(let i=0;i<269;i++){
    let z=rnd(-6.16,11.827),x=trail(max(3,z))+pick([-1,1])*rnd(2.127,10);
    if(abs(x)<3.88&&z<2.381||road(x,z)<2.41)continue;
    let r=rnd(.084,.637),h=r*rnd(.494,1.114);
    lump([x,ground(x,z)-h*.167,z],[r,h,r*rnd(.68,1.209)],mul(tint(0x626053),rnd(.41,1.1)),MOSS,9,5,.198);
  }
  // Clumps of bent blades with dark roots.
  batch=plants;
  for(let i=0;i<8100;i++){
    let z=rnd(-5,13.55),x=trail(z)+rnd(-10,10);
    if(z<2.289&&abs(x)<3.72||road(x,z)<rnd(1.04,2.171))continue;
    let h=ground(x,z);if(h<.045)continue;
    let size=rnd(.073,.444)*(.975+.51*noise(x*1.49,z*1.53));
    let base=[x,h-.028,z],col=mul(pick([tint(0x6b6e3d),tint(0x485335),tint(0x948053),tint(0x777047)]),rnd(.418,1.197));
    if(i%7===0){
      for(let j=0;j<4;j++){
        let a=j*1.578+x,top=at(base,dir(a,1.43),size);
        card(base,top,mul(dir(a+1.57),size*2),col,HERB,norm(dir(a,1)),1.13);
      }
    }else for(let j=0;j<7;j++){
      let a=rnd(0,TAU),p=at(base,dir(a),rnd(0,.165));
      p[1]=surface(p[0],p[2])-.018;
      let L=size*rnd(.421,1.231),u=dir(a+1.571),v=norm(dir(a,1.226)),q=at(p,dir(a,rnd(.784,2.317)),L*.604),w=rnd(.004,.024);
      V(at(p,u,-w),v,0,0,mul(col,.221),GRASS);V(at(p,u,w),v,1,0,mul(col,.26),GRASS);V(q,Y,.5,1,col,GRASS);
    }
  }
  for(let i=0;i<558;i++){
    let z=rnd(-5.65,13.127),x=trail(z)+pick([-1,1])*rnd(2.177,11);
    if(z<2&&abs(x)<3.92)continue;
    let y=ground(x,z),c=tint(0x515436,rnd(.506,1.62)),r=rnd(.263,.749);
    for(let j=0;j<8;j++){
      let a=rnd(0,TAU),p=[x,y-.093,z],end=at(p,dir(a,rnd(.475,1.7)),r*rnd(.561,1.12));
      card(p,end,mul(dir(a+1.57),r),c,SPRIG,norm(dir(a,.835)),1.25);
    }
  }
}
// The woods behind the trail head, so the scene holds up all the way round.
// Built from its own seeds, after everything else, so the views ahead are unchanged.
function rearForest(){
  seed=40213;
  const clear=(x,z,w)=>abs(x-trail(z))<w;
  for(let i=0;i<300;i++){
    let a=rnd(0,PI),r=rnd(14,44),x=r*cos(a)*1.25,z=14+r*sin(a);
    if(z>=12&&!clear(x,z,4))pine(x,z,rnd(12,30),.33,2);
  }
  for(let i=0;i<110;i++){
    let x=rnd(-24,28),z=rnd(12.5,34);
    if(clear(x,z,3.4))continue;
    pine(x,z,rnd(11,24),rnd(.135,.447),1);
  }
  for(let [x,z,h,r] of [[-4.6,14.2,18,.33],[12.4,15.6,21,.4],[3.1,17.9,17,.29],[15.9,19.4,22,.43],[-6.9,17.1,20,.36],[18.7,13.1,19,.34]])
    if(!clear(x,z,2.6))pine(x,z,h,r);
  deadwood(-2.9,13.1,12.4,.34,.11);
  deadwood(14.2,22.6,14.2,.39,-.09,1);
  for(let i=0;i<14;i++){
    let z=rnd(12.6,21),x=trail(z)+pick([-1,1])*rnd(3.6,12);
    if(i%3===0)deadwood(x,z,rnd(3.01,6.21),rnd(.039,.116),rnd(-.16,.16),1);
    else pine(x,z,rnd(2.61,6.46),rnd(.031,.134),1);
  }
}
// Five more fence sections each side, carried on from where the fence used to stop.
function rearFence(){
  seed=51647;
  batch=solid;
  for(let d of [-1,1]){
    let last=fenceTail[d];
    for(let i=6;i<11;i++){
      let z=3.489+i*1.724, x=trail(z)+d*(2.744+.18*min(i,7))+rnd(-.225,.225);
      let a=[x,ground(x,z)-.22,z],b=add(a,[rnd(-.21,.185),rnd(1.058,1.45),rnd(-.164,.164)]);
      railPost(a,b,d,i);
      for(let j=0;j<2;j++){
        let u=lerp(a,b,j?.821:.504);u[0]-=d*.091;
        if(i!==8||!j||d>0)beam(lerp(last[j],u,-.086),lerp(last[j],u,1.084),rnd(.108,.143),.069,mul(oak,rnd(.393,.617)),WOOD,Y,rnd(-.146,.103));
        last[j]=u;
      }
      fencePosts.push([a[0],a[2],d]);
    }
  }
}
// Ground cover behind the trail head: litter, moss rocks, grass and sprigs, thinner than in front.
function rearBrush(surface){
  seed=62417;
  batch=solid;
  for(let i=0;i<1600;i++){
    let z=rnd(13.3,30),x=trail(z)+rnd(-7,7),r=rnd(.012,.098),d=road(x,z);
    if(rnd()>.18+d*.263||d<1.234&&r>.058)continue;
    let h=ground(x,z);if(h<0)continue;
    const n=dir(rnd(0,TAU));
    if(i%4===0)lump([x,h,z],[r,r*rnd(.458,.896),r*.751],mul(tint(0x655441),rnd(.45,1.2)),ROCK,5,3,.194);
    else fallenLeaf(x,z,r,n,surface);
  }
  for(let i=0;i<130;i++){
    let z=rnd(13.3,30),x=trail(z)+pick([-1,1])*rnd(2.4,11);
    if(road(x,z)<2.41)continue;
    let r=rnd(.084,.637),h=r*rnd(.494,1.114);
    lump([x,ground(x,z)-h*.167,z],[r,h,r*rnd(.68,1.209)],mul(tint(0x626053),rnd(.41,1.1)),MOSS,9,5,.198);
  }
  batch=plants;
  for(let i=0;i<4200;i++){
    let z=rnd(13.55,30),x=trail(z)+rnd(-10,10);
    if(road(x,z)<rnd(1.04,2.171))continue;
    let h=ground(x,z);if(h<.045)continue;
    let size=rnd(.073,.444)*(.975+.51*noise(x*1.49,z*1.53));
    let base=[x,h-.028,z],col=mul(pick([tint(0x6b6e3d),tint(0x485335),tint(0x948053),tint(0x777047)]),rnd(.418,1.197));
    for(let j=0;j<7;j++){
      let a=rnd(0,TAU),p=at(base,dir(a),rnd(0,.165));
      p[1]=surface(p[0],p[2])-.018;
      let L=size*rnd(.421,1.231),u=dir(a+1.571),v=norm(dir(a,1.226)),q=at(p,dir(a,rnd(.784,2.317)),L*.604),w=rnd(.004,.024);
      V(at(p,u,-w),v,0,0,mul(col,.221),GRASS);V(at(p,u,w),v,1,0,mul(col,.26),GRASS);V(q,Y,.5,1,col,GRASS);
    }
  }
  for(let i=0;i<300;i++){
    let z=rnd(13.2,30),x=trail(z)+pick([-1,1])*rnd(2.4,11);
    let y=ground(x,z),c=tint(0x515436,rnd(.506,1.62)),r=rnd(.263,.749);
    for(let j=0;j<8;j++){
      let a=rnd(0,TAU),p=[x,y-.093,z],end=at(p,dir(a,rnd(.475,1.7)),r*rnd(.561,1.12));
      card(p,end,mul(dir(a+1.57),r),c,SPRIG,norm(dir(a,.835)),1.25);
    }
  }
}
// An octagonal oil lamp. The glass itself is luminous. Keep the panes
// separate so that the seam of each dark corner rib reads against the flame.
const driveLights={};
function driveLamp(o,scale,lit){
  const p=(h,r=0,a=0)=>at(at(o,Y,h*scale),dir(a),r*scale);
  const metal=tint(0x383334),edge=tint(0xa77b4b);
  if(lit)driveLights[o[2]>10?'gateFlame':'orchardFlame']=p(.263);
  const spun=(profile,color,m=IRON)=>
    lathe(o,profile.map(([r,h])=>[r*scale,h*scale]),8,color,m);
  spun([[0,0],[.074,0],[.084,.035],[.075,.062],[.109,.096],
    [.157,.106],[.157,.125],[.114,.136]],metal);
  spun([[.154,.109],[.162,.112],[.162,.12],[.155,.124]],edge,BRASS);
  spun([[.179,.437],[.203,.452],[.203,.477],[.164,.491],
    [.101,.536],[.061,.602],[.041,.607],[.04,.653],[0,.719]],metal);
  spun([[.197,.47],[.205,.476],[.204,.484],[.171,.494]],edge,BRASS);
  for(let i=0;i<8;i++){
    const a=i*PI/4,b=a+PI/4,n=dir(a+PI/8,-.17);
    const A=p(.125,.108,a),B=p(.125,.108,b),C=p(.445,.166,b),D=p(.445,.166,a);
    const glass=lit?mul([1.16,.43,.114],rnd(.55,.94)):tint(0x435050);
    face(A,B,C,D,norm(n),glass,lit?GLOW:GLASS,.13,.32);
    tube(A,D,.009*scale,.012*scale,metal,IRON,4);
    const v=p(.369,.146,a+PI/8);
    wire([p(.446,.17,a),v,p(.446,.17,b)],.006*scale,metal,IRON,3);
    if(i%2===0){
      const lip=p(.486,.177,a);
      tube(lip,p(.593,.142,a),.019*scale,0,edge,BRASS,5);
    }
  }
}

// Flat, edge-on scrolls in cold rolled strap. Two crossing ribbons keep
// their thickness when seen obliquely, at four triangles per section.
function driveStrap(points,width,depth,paint=steel){
  const n=norm(cross(sub(points[1],points[0]),sub(points.at(-1),points[0])));
  let last;
  for(let i=0;i<points.length;i++){
    const p=points[i],dir=norm(sub(points[min(i+1,points.length-1)],points[max(0,i-1)]));
    const normal=norm(cross(n,dir)),across=mul(normal,width*.5),side=mul(n,depth*.5);
    const next=[sub(p,across),add(p,across),sub(p,side),add(p,side)];
    if(i){
      face(last[0],last[1],next[1],next[0],n,paint,IRON);
      face(last[2],last[3],next[3],next[2],normal,paint,IRON);
    }
    last=next;
  }
}

// The last bend in the drive. The hinge sides line up but one leaf of
// the gate has settled, leaving the two rosettes just out of register.
function carriageGate(surface){
  const z=16.84,x=trail(z),half=2.51;
  const stone=tint(0x776e5e),old=tint(0x575145),bronze=tint(0xb78751);
  const wrought=tint(0x383635),h=.192+surface(x,z);
  const course=(x,z,base,w,H,col)=>{
    const cut=w*.085,ring=[[-.5,-.415],[-.415,-.5],[.415,-.5],[.5,-.415],
      [.5,.415],[.415,.5],[-.415,.5],[-.5,.415]];
    const vertex=(i,lift)=>[x+ring[i][0]*w,base+lift,z+ring[i][1]*w];
    for(let i=0;i<8;i++){
      const j=(i+1)%8,A=vertex(i,0),B=vertex(j,0),C=vertex(j,H),D=vertex(i,H);
      face(A,B,C,D,norm(cross(Y,sub(B,A))),col,MOSS,i%2?w-cut*2:cut*1.41,H,i*.4,base);
    }
    // Square capitals cover the bevels at the top and bottom.
  };
  for(const s of [-1,1]){
    const cx=x+s*(half+.421),floor=surface(cx,z),rise=h+2.42;
    box(cx,(floor+rise)*.5-.18,z,.595,rise-floor+.36,.595,old,ROCK);
    box(cx,floor-.06,z,.888,.625,.888,old,MOSS);
    box(cx,floor+.282,z,.914,.104,.914,stone,MOSS);
    box(cx,floor+.367,z,.783,.067,.783,old,ROCK);
    const step=(rise-floor-.39)/9;
    for(let j=0;j<9;j++)
      course(cx,z,floor+.39+j*step,rnd(.676,.71),step-.012,mul(stone,rnd(.53,1.08)));
    for(const [y,w,t,c] of [[-.09,.751,.081,old],[-.02,.852,.083,stone],[.064,.953,.086,old],
      [.137,.837,.066,stone],[.187,.672,.053,old]])
      box(cx,rise+y,z,w,t,w,c,MOSS);
    lathe([cx,rise+.21,z],[[.331,0],[.308,.063],[.231,.086],[.157,.179],[.148,.221],
      [.186,.248],[.186,.29],[0,.29]],8,stone,MOSS);
    driveLamp([cx,rise+.499,z],1.15,s>0);
    // Lacquered lancet inset and fluted pilasters, only on the approach side.
    const tab=(u,v,w=0)=>[cx+u,rise+v,z-.365-w];
    beam(tab(0,-1.74),tab(0,-.423),.051,.3,wrought,IRON,Z);
    for(const d of [-1,1]){
      wire([tab(0,-.187,.026),tab(d*.146,-.42,.026),tab(d*.146,-1.74,.026),
        tab(0,-1.93,.026)],.019,bronze,BRASS);
      tube(tab(d*.238,-1.862),tab(d*.238,-.282),.038,.031,old,ROCK,6);
      for(const k of [-1.86,-.28])tube(tab(d*.238,k-.035),tab(d*.238,k+.035),.061,.062,stone,ROCK,6,true);
    }
    for(let k=0;k<3;k++){
      const v=-.676-k*.415;
      for(const d of [-1,1])wire([tab(0,v+.175,.03),tab(.086*d,v,.03),tab(0,v-.175,.03)],.012,bronze,BRASS,4);
      tube(tab(0,v,.02),tab(0,v,.065),.041,.023,bronze,BRASS,6,true);
    }
    const drop=s<0?.108:.017;
    const q=(u,v,d=0)=>[x+s*(half-u),h+v-u*drop,z+d+u*(s<0?.055:.02)];
    const rail=u=>1.36+.64*(1-cos(u*PI/half))*.5-.093*sin(u*TAU/half);
    const span=(a,b,v,w,t,c)=>beam(q(a,v),q(b,v),w,t,c,IRON);
    for(const v of [.174,1.226]){
      span(-.105,.313,v,.083,.078,rust);
      tube(q(-.01,v-.09),q(-.01,v+.09),.059,.057,wrought,IRON,7,true);
    }
    span(0,half-.024,.076,.08,.083,wrought);
    span(0,half-.024,.353,.042,.047,wrought);
    const stride=(half-.041)/12;
    for(let i=0;i<=12;i++){
      const u=i*stride,y=rail(u);
      if(i){
        for(const lift of [0,-.194]){
          const a=q(u-stride-.006,rail(u-stride)+lift),b=q(u+.006,y+lift);
          beam(a,b,lift?.034:.055,.051,wrought,IRON);
        }
      }
      const r=i===12||i===0?.036:.018;
      if(i===4&&s<0){
        tube(q(u,.05),q(u+.084,.712),r,r*.8,rust,IRON,5,true);
        continue;
      }
      const crown=y+(i%3===0?.214:.139);
      tube(q(u,.043),q(u,crown),r,r,wrought,IRON,5);
      tube(q(u,crown-.086),q(u,crown-.054),r*1.79,r*1.71,bronze,BRASS,5,true);
      tube(q(u,crown-.04),q(u,crown+.034),r*.8,r*2.18,wrought,IRON,5);
      tube(q(u,crown+.034),q(u,crown+(i%3===0?.261:.154)),r*2.18,0,wrought,IRON,5);
      if(i%3===0){
        for(const d of [-1,1]){
          const leaf=[q(u,crown-.038),q(u+d*.098,crown+.046),q(u+d*.072,crown+.103)];
          driveStrap(leaf,.032,.027);
        }
      }
      if(i){
        const band=(t,v)=>q(u-stride*.5+t,v,-.007);
        const loop=[];
        for(let k=0;k<=10;k++){
          const a=k*TAU/10;loop.push(band(.101*cos(a),.218+.124*sin(a)));
        }
        driveStrap(loop.slice(0,6),.021,.021);
        driveStrap(loop.slice(5),.021,.021);
        const top=y-.215;
        for(let d of [-1,1]){
          const curl=[];
          for(let k=0;k<=9;k++){
            const v=k*.55,r=.091*(1-.073*k);
            curl.push(band(d*r*sin(v),top-.16+r*1.82*cos(v)));
          }
          driveStrap([band(-d*.101,top-.592),...curl.reverse()],.017,.02);
        }
      }
    }
    // A pair of half sunbursts follows the uneven closing edges.
    const rosette=(r,a)=>q(half-.044-r*cos(a),1.087+r*sin(a),-.068);
    for(const r of [.346,.425]){
      const path=[];
      for(let k=0;k<=14;k++)path.push(rosette(r,(k/14-.5)*PI));
      driveStrap(path,.029,.032,r===.346?rust:wrought);
    }
    for(let j=-4;j<=4;j++){
      const a=j*PI/9;
      tube(rosette(.083,a),rosette(.43,a),.021,.008,bronze,BRASS,4);
      const b=rosette(.393,a);
      tube(b,at(b,Z,-.037),.031,.015,bronze,BRASS,5,true);
    }
    const stud=q(half-.062,1.087);
    tube(stud,at(stud,Z,-.128),.123,.071,wrought,IRON,8,true);
    tube(at(stud,Z,-.125),at(stud,Z,-.164),.063,.032,bronze,BRASS,7,true);
    // A low return ties each pier to the ragged bank beyond the timber rail.
    for(let i=0;i<5;i++){
      const ax=cx+s*(.69+i*.548),az=z+.182*i,ay=surface(ax,az);
      const H=max(.32,h+.92-.14*i-ay);
      box(ax,ay+H*.5-.16,az,.549,H+.32,.483,old,MOSS);
      box(ax,ay+H+.021,az,.55,.108,.569,mul(stone,rnd(.6,.95)),MOSS);
    }
  }
}

// A branch forks wherever it puts out a leaf. The two halves of the
// blade have different normals, so a wet ridge catches the sky as you pass.
function briarLeaf(root,a,length,tilt,color){
  const u=dir(a),d=dir(a+PI*.5);
  const rib=at(at(root,u,length*.52),Y,length*(tilt*.55+.124));
  const tip=at(at(root,u,length),Y,length*tilt);
  for(const s of [-1,1]){
    const elbow=at(at(rib,d,s*length*.266),Y,-.132*length);
    const base=at(lerp(root,elbow,.69),u,-.088*length);
    const n=norm(cross(sub(tip,root),sub(elbow,root)));
    const N=n[1]>0?n:mul(n,-1);
    const c=mul(color,s<0?.85:1.08);
    for(const [p,t] of [[root,.22],[base,.36],[rib,.64],[rib,.64],[base,.36],
      [elbow,.63],[rib,.64],[elbow,.63],[tip,1.]])
      V(p,N,0,t,p===root?mul(c,.44):c,LEAF);
  }
}

function briar(points,width,flowers=false){
  const bark=tint(0x493927),stem=tint(0x655134);
  let angle=rnd(0,TAU);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],r=width*(1-i/points.length);
    tube(a,b,r+width/points.length,r,bark,BARK,4);
    angle+=2.4;
    const twig=at(b,dir(angle,rnd(-.46,.69)),rnd(.058,.161));
    tube(b,twig,.005,.002,stem,BARK,3);
    for(let j=-1;j<=1;j++){
      const size=rnd(.077,.135);
      const c=pick([0x465638,0x68703a,0x454c30,0x5e632a,0x78483c]);
      briarLeaf(lerp(b,twig,j?.63:1),angle+j*1.28,size,rnd(-.84,.14),tint(c));
    }
    if(i%2){
      const thorn=lerp(a,b,.68);
      tube(thorn,at(thorn,dir(angle+PI,.78),.04),.01,0,rust,BARK,3);
    }else if(flowers){
      const hip=at(twig,Y,-.018);
      tube(twig,hip,.007,.021,tint(0x992e20),LEAF,5);
      tube(hip,at(hip,Y,-.037),.021,.006,tint(0x932817),LEAF,5);
    }
  }
}

// Thorny canes train along the old ironwork. The gardener's lamp is
// suspended from the intact pier. On the other one only its hook remains.
function orchardLamps(){
  for(const [x,z,d] of fencePosts){
    if(abs(z-5.213)>.001)continue;
    const cx=x+d*.452,b=ground(cx,z),y=b+(d<0?1.56:1.297);
    const pt=(u,v,w=0)=>[cx+u*d,y+v,z+w];
    const bronze=tint(0xbb834e),cold=tint(0x55463a);
    const h=d<0?.933:.495;
    const B=(u,v,w)=>pt(-u,v,w);
    const bracket=(u,v,r)=>tube(B(u,v,-.047),B(u,v,.047),r,r,bronze,BRASS,6,true);
    beam(B(.224,-.368),B(.224,.116),.106,.087,cold,IRON,Z);
    beam(B(.24,-.269),B(.331,h-.193),.037,.044,steel,IRON);
    beam(B(.327,h-.202),B(.604,h),.042,.039,steel,IRON);
    beam(B(.59,h),B(d<0?1.057:.816,h),.038,.044,steel,IRON);
    bracket(.255,-.22,.038);bracket(.328,h-.187,.042);
    const arc=[];
    for(let j=0;j<17;j++){
      const f=j/16,k=f*PI*2.29,r=.207-f*.142;
      arc.push(B(.539+r*sin(k),h-.26+r*cos(k)));
    }
    driveStrap([B(.87,h),...arc],.026,.032,cold);
    for(let i=0;i<3;i++){
      const u=.346+.047*i;
      tube(B(u-.024,h-.163),B(u+.048,h+.098+.049*i),.018,0,bronze,BRASS,5);
    }
    const u=d<0?.924:.755;
    wire([B(u,h+.046),B(u,h-.066),B(u+.049,h-.093),B(u+.06,h-.043)],.011,bronze,BRASS,5);
    if(d<0){
      const root=B(u+.034,h-.669);
      driveLamp(root,.809,true);
      const ring=[];
      for(let j=0;j<=9;j++)ring.push(add(root,[0,.545+.043*cos(j*TAU/9),.034*sin(j*TAU/9)]));
      wire(ring,.009,steel,IRON,4);
    }else{
      for(let i=0;i<4;i++){
        const a=h-.108-i*.063;
        const loop=[];
        for(let j=0;j<=8;j++){
          const f=j*TAU/8,k=.02*cos(f);
          loop.push(B(u+.031+(i%2?k:0),a+.041*sin(f),i%2?0:k));
        }
        wire(loop,.006,steel,IRON,4);
      }
    }
    for(const sign of [-1,1]){
      const points=[];
      for(let j=0;j<16;j++){
        const t=j/15,angle=sign*1.5+t*3.6;
        const r=.351-.062*sin(PI*t);
        points.push([cx+cos(angle)*r,mix(b-.112,y+.142,t),z+sin(angle)*r]);
      }
      briar(points,.022,sign===1);
    }
    const canes=[];
    for(let j=0;j<18;j++){
      const t=j/17;
      canes.push(pt(.214+t*1.73,-(d<0?.505:.35)-t*(d<0?.15:.93)+.071*sin(17*t),.66*t+.091*cos(15*t)));
    }
    briar(canes,.02,true);
  }
}

// Hellebores in the wet hollows. Five cupped sepals hang from each
// bowed stalk, pale on the inside with a darker wine-coloured throat.
function winterRose(p,az,size,ivory){
  const stem=tint(0x68663b),u=dir(az),v=dir(az+PI/2);
  const point=(x,y)=>at(at(p,Y,size*y),u,size*x);
  const head=point(.352,.817),elbow=point(.146,.969);
  wire([p,point(.081,.664),elbow,point(.282,.924),head],.012*size,stem,BARK,4);
  for(let j=0;j<4;j++){
    const b=point(.019+.016*j,.217+j*.091);
    briarLeaf(b,az+j*2.3,size*.49,.31-.16*j,tint(0x536036));
  }
  const n=norm(at(u,Y,-.408)),d=norm(cross(v,n));
  const sepal=(a,w,h)=>at(at(at(head,d,cos(a)*w*size),v,sin(a)*w*size),n,size*h);
  for(let j=0;j<5;j++){
    const a=j*TAU/5;
    const col=mul(tint(ivory?0xe4cca6:0xa34551),rnd(.74,1.15));
    const rim=sepal(a,.117,.086),middle=sepal(a,.076,.019);
    for(const s of [-1,1]){
      const edge=sepal(a+s*.69,.092,.071);
      const normal=norm(sub(n,mul(sub(edge,head),8/size)));
      for(const q of [head,edge,middle,middle,edge,rim])V(q,normal,0,q===rim?1:.45,q===head?rust:col,LEAF);
    }
  }
  tube(head,at(head,n,.064*size),.021*size,.034*size,tint(0xf9be56),LEAF,6,true);
}

// The brick cold frame ends the narrow walk around the side of the
// cabin. Its raked cover is empty in places. Only surviving panes have
// a reflected strip of sky and a line of putty under the bottom edge.
function coldFrame(surface){
  const x=5.23,z=-5.661,y=surface(x,z)+.37;
  const iron=tint(0x504337),copper=tint(0x846447),brick=tint(0x925440);
  const q=(u,h,v=0)=>[x+u,y+h,z+v];
  for(const d of [-1,1]){
    const back=d<0,m=back?.461:.148;
    const wall=q(0,m-.584,.464*d);
    box(...wall,2.196,1.123,.124,tint(0x544239),ROCK);
    for(let i=0;i<7;i++){
      const w=.31,dx=(i-3)*w;
      for(let j=0;j<4;j++){
        const lift=m-.068-.144*j;
        const px=dx+(j%2?.057:-.027);
        const c=mul(brick,rnd(.45,.91));
        box(...q(px,lift,.499*d),w-.009,.134,.115,c,ROCK);
      }
    }
    for(let i=0;i<3;i++)
      box(...q(.979*d,-.41,(i-1)*.25),.141,1.073,.248,tint(0x605143),MOSS);
    beam(q(-1.169,m+.02,.447*d),q(1.169,m+.02,.447*d),.069,.099,copper,IRON);
    for(const v of [-.437,.437]){
      const top=q(d*1.083,v<0?.478:.162,v);
      tube(at(top,Y,-1.31),top,.063,.056,iron,IRON,6,true);
      tube(top,at(top,Y,.112),.046,.008,copper,BRASS,6);
    }
  }
  box(...q(0,-.18),1.997,.553,.896,tint(0x382a24),MOSS);
  const panel=(u,t,lift=0)=>q(u,.504-.311*t+lift,-.459+.919*t);
  for(let i=0;i<=6;i++){
    const a=(i-3)*.35;
    beam(panel(a,-.04),panel(a,1.051),.037,.042,iron,IRON);
    if(i===6)break;
    const b=a+.35;
    for(let j=0;j<2;j++){
      const t=j*.5;
      if((i===3||i===4)&&j===0||i===1&&j===1)continue;
      const c=mul(tint(0x709196),rnd(.41,.77));
      face(panel(a,t),panel(b,t),panel(b,t+.5),panel(a,t+.5),norm([0,1,.339]),c,GLASS,.35,.49);
      beam(panel(a,t+.477,.004),panel(b,t+.477,.004),.012,.011,trim,WOOD);
    }
    const j=i%2===0?.375:.655;
    if(i===1||i===4||i===3)continue;
    for(const s of [-1,1])beam(panel(a+.17,j,.002),panel(a+.17+.17*s,j+.146*s,.002),.004,.004,iron,IRON);
  }
  beam(panel(-1.105,.5),panel(1.105,.5),.03,.054,iron,IRON);
  for(const d of [-1,1]){
    const u=d*.82;
    beam(panel(u,-.045,.017),panel(u,.097,.017),.018,.089,copper,BRASS);
    tube(panel(u-.071,.01,.037),panel(u+.071,.01,.037),.024,.024,iron,IRON,6,true);
    wire([panel(u-.063,.815),panel(u-.063,.81,.062),panel(u+.063,.81,.062),panel(u+.063,.815)],.013,copper,BRASS);
  }
  for(let i=0;i<4;i++){
    const points=[];
    for(let j=0;j<=13;j++){
      const t=j/13;
      const u=i===0?-.55+.057*cos(t*11):.34+.14*cos(t*14+i);
      points.push(q(u,.048+.739*t+.174*sin(t*4),i===0?.228:-.22+.102*sin(t*8)));
    }
    briar(points,.024,true);
  }
  const points=[];
  for(let i=0;i<=26;i++){
    const f=i/26;
    points.push(q(1.18*cos(PI*f),.124+.118*sin(f*9)-pow(abs(f-.5)*2,5)*.89,.58+.04*sin(f*17)));
  }
  briar(points,.018);
  // A nested pair of clay pots beside the frame.
  const foot=[x-.61,surface(x-.61,z+.83)-.054,z+.83];
  for(let j=0;j<2;j++)
    lathe(at(foot,Y,j*.148),[[.112,0],[.171,.247],[.188,.254],[.189,.313],[.156,.312],
      [.147,.246],[.093,.041],[0,.038]],11,mul(brick,1.36-j*.36),ROCK);
  winterRose(at(foot,Y,.174),.86,.59,true);
}

function vergeBlooms(surface){
  const clumps=[[-1.22,3.03],[-1.83,4.46],[1.78,3.28],[2.6,5.511],[-.97,6.4],
    [4.3,8.12],[.591,9.328],[5.47,10.81],[3.965,-4.59],[4.47,-4.65],[5.91,-4.76]];
  for(const [x,z] of clumps){
    const a=rnd(0,TAU);
    for(let j=0;j<5;j++){
      const angle=a+2.4*j;
      const u=x+.177*cos(angle),v=z+.18*sin(angle);
      winterRose([u,surface(u,v)-.038,v],angle,rnd(.251,.51),j===1||j===3);
    }
  }
}

function forest(){
  const surface=land();
  treeLine();splitRail();brush(surface);
  aside(seed,()=>{rearForest();rearFence();rearBrush(surface)});
  aside(91643,()=>trailRemains(surface));
  batch=solid;
  aside(81735,()=>carriageGate(surface));
  aside(72806,orchardLamps);
  aside(16715,()=>coldFrame(surface));
  aside(16902,()=>vergeBlooms(surface));
}
