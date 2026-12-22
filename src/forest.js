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
  // The trail needs every row and column, the far banks do not. Out there one point stands
  // in for its neighbours: columns before and behind the clearing, rows out to the sides.
  // Triangles between points that share a stand-in vanish and the sheet stays whole.
  const span=(list,a,b)=>[list.findIndex(q=>q>a),list.findLastIndex(q=>q<b)];
  const thin=([a,b],step)=>i=>i<a||i>b?i:min(b,a+step*Math.round((i-a)/step));
  const column=thin(span(xs,-8,8),6),bankRow=thin(span(zs,-2,15),8);
  const farRow=j=>zs[j]<-9.2||zs[j]>15.7,outer=i=>abs(xs[i])>13.8;
  const stride=xs.length,stand=new Int32Array(stride*zs.length);
  // Keep a temporary copy of the sampled heights while dressing the trail.
  // A second ground() lookup misses the coarse triangles on the outer banks.
  const heights=new Float32Array(stand.length),points=new Array(stand.length);
  zs.forEach((z,j)=>xs.forEach((x,i)=>{
    const k=i+stride*j;
    stand[k]=(farRow(j)?column(i):i)+stride*(outer(i)?bankRow(j):j);
    if(stand[k]!==k)return;
    const y=heights[k]=ground(x,z),n=norm([ground(x-.058,z)-ground(x+.058,z),.116,ground(x,z-.058)-ground(x,z+.058)]);
    const c=lerp(tint(0x665342),tint(0x424126),smooth(1.1,2.68,road(x,z)));
    points[k]=[[x,y,z],n,mul(c,(.89+.22*noise(x*2,z*2))*mix(.46,1,smooth(-.015,.113,y)))];
  }));
  // The points left out lie on the line between the two kept on either side of them.
  const between=(k,d,q,at)=>{
    if(points[k])return;
    let a=1,b=1;
    while(!points[k-a*d])a++;
    while(!points[k+b*d])b++;
    heights[k]=mix(heights[k-a*d],heights[k+b*d],(q[at]-q[at-a])/(q[at+b]-q[at-a]));
  };
  for(let j=0;j<zs.length;j++)for(let i=0;i<stride;i++)
    if(farRow(j))between(i+stride*j,1,xs,i);else between(i+stride*j,stride,zs,j);
  const triangle=(a,b,c)=>{
    if(a!==b&&b!==c&&c!==a)for(const k of [a,b,c]){const [p,n,col]=points[k];V(p,n,p[0],p[2],col,SOIL)}
  };
  for(let j=1;j<zs.length;j++)for(let i=1;i<stride;i++){
    const k=i+stride*j,b=stand[k-1],c=stand[k-stride];
    triangle(stand[k-stride-1],b,c);triangle(c,b,stand[k]);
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
    const i=cell(xs,x),j=cell(zs,z),k=i+stride*j;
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
// Where the moon must show through: on the trail as pools of light, [x, z, radius], and
// down the lane from the trail head to the moon itself.
const moonPools=[[.74,6.35,.62],[1.05,7.5,.5],[1.72,8.75,.55],[2.25,10.1,.6],[3.6,12.35,.95]];
function moonlit(p){
  const t=p[1]/.313,x=p[0]+.618*t,z=p[2]+.807*t;
  if(moonPools.some(([a,b,r])=>hypot(x-a,z-b)<r))return true;
  const w=sub(p,[5.247,1.306,13.862]),s=dot(w,[-.618,.313,-.807]);
  return s>0&&hypot(...at(w,[-.618,.313,-.807],-s))<.066*s+.12;
}
// How far a tree stands from where the viewer can walk.
function fromPath(x,z){
  const a=clamp(z,3,15),b=clamp(z,-4.6,3.7);
  return min(hypot(x-trail(a),z-a),hypot(x-4.8,z-b));
}
// A conifer's bough. Flat sprays leave the limb on both sides, longest where the limb is
// oldest, and hang a little from it, with one along the tip. The gaps between them are
// real, so the outline stays feathery at any distance.
function bough(root,mid,tip,a,width,col,count){
  const u=dir(a),side=dir(a+PI/2),along=t=>t<.5?lerp(root,mid,2*t):lerp(mid,tip,2*t-1);
  for(let i=0;i<count;i++){
    const t=.1+.8*(i+rnd(.1,.9))/count,s=i%2?1:-1;
    const d=norm(add(at(mul(u,.4+1.1*t),side,s*(1.08-.5*t)),[0,rnd(-.5,-.02),0]));
    const L=width*(.57-.31*t)*rnd(.78,1.24),p=along(t);
    if(moonlit(at(p,d,L*.6)))continue;
    card(p,at(p,d,L),mul(norm(at(cross(d,Y),Y,rnd(-.8,.8))),L*.86),mul(col,rnd(.7,1.22)),FIR,norm(at(at(Y,side,s*.42),u,.3)),.8);
  }
  const p=along(.5);
  card(p,at(tip,sub(tip,p),.12),mul(norm(at(side,Y,rnd(-.5,.5))),width*.46),col,FIR,norm(at(Y,u,.48)),.75);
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
    // A pair of crossed cards holds up only in the mist. The nearest are grown in full,
    // and farther out behind the gate, where the drive leaves the view open.
    if(fromPath(x,z)<(z>15?23:17))return aside(floor(abs(x*517+z*911)),()=>pine(x,z,H,r,1));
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
    const color=mul(green,rnd(.66,1.13));
    skip(1); // the roll of the old second card
    aside(i*7919+floor(abs(x*517+z*911)),()=>bough(root,mid,tip,a,width,color,lod?(f<.45?3:f<.75?2:1):f<.62?9:6));
    if(!lod)batch=solid;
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
// Cut the ends in the plane of the post, regardless of the slope or
// bend in the rail. Extending ordinary beams past both posts left two
// exposed ends poking through one another at every turn of the fence.
function splitBoard(a,b,start,end){
  const h=rnd(.108,.143),col=mul(oak,rnd(.393,.617)),roll=rnd(-.146,.103);
  const axis=sub(b,a),upright=[h*sin(roll),h*cos(roll),0];
  const p=at(a,axis,(start?-.129:.002)/axis[2]);
  const q=at(b,axis,(end?.132:-.002)/axis[2]);
  block(lerp(p,q,.5),sub(q,p),upright,[.076,0,0],col);
}
function railBolt(u,d){
  const p=x=>at(u,X,-d*x);
  aside(seed,()=>tube(p(.028),p(.051),.021,.014,steel,IRON,5,true));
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
        let u=lerp(a,b,j?.821:.504);u[0]-=d*.087;
        railBolt(u,d);
        if(i>0){
          let p=last[j],q=u;
          const fallen=i===2&&j===1&&d<0;
          if(fallen){
            // The dropped timber rests in the verge on the path side
            // of the lower rail, still pinned at the sound end.
            const x=u[0]+.396,z=u[2]-.256;
            q=[x,ground(x,z)-.046,z];
          }
          const first=i===1||j&&(i===5||d<0&&i===3),lastBoard=fallen||j&&i===3;
          if(i!==4||!j)splitBoard(p,q,first,lastBoard);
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
// The hearse left a flattened swath of weeds between its wheels.
// Keep small growth around the axles, with full-height stems farther
// out. Scaling on the spot preserves the scatter elsewhere.
function coachTrack(x,z){
  const d=max(abs(x-8.64)-.81,abs(z-12.34)-1.16);
  return .19+.81*smooth(0,.79,d);
}
// Hold the surrounding herb cards below the cold-frame lid, where
// only the trained briars come up through the broken lights.
function frameClearance(x,z){
  return .21+.79*smooth(0,.73,max(abs(x-5.23)-1.19,z+5.099));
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
      lump([x,surface(x,z)-r*.15,z],[r,r*rnd(.458,.896),r*.751],mul(tint(0x655441),rnd(.45,1.2)),ROCK,5,3,.194);
    }else fallenLeaf(x,z,r,n,surface);
  }
  for(let i=0;i<269;i++){
    let z=rnd(-6.16,11.827),x=trail(max(3,z))+pick([-1,1])*rnd(2.127,10);
    if(abs(x)<3.88&&z<2.381||road(x,z)<2.41)continue;
    let r=rnd(.084,.637)*coachTrack(x,z),h=r*rnd(.494,1.114);
    // Keep the same scatter, reducing only the rubble under the
    // sleepers and along the narrow walk from there to the cold frame.
    const apron=max(abs(x-4.22)-.48,abs(z+2.55)-1.15);
    const path=max(abs(x-5.02)-.221,abs(z+4.147)-.502);
    const scale=min(.04+.96*smooth(0,.56,apron),.33+.67*smooth(0,.37,path));
    r*=scale;h*=scale;
    lump([x,surface(x,z)-h*.167,z],[r,h,r*rnd(.68,1.209)],mul(tint(0x626053),rnd(.41,1.1)),MOSS,9,5,.198);
  }
  // Clumps of bent blades with dark roots.
  batch=plants;
  for(let i=0;i<8100;i++){
    let z=rnd(-5,13.55),x=trail(z)+rnd(-10,10);
    if(z<2.289&&abs(x)<3.72||road(x,z)<rnd(1.04,2.171))continue;
    let h=ground(x,z);if(h<.045)continue;
    let size=rnd(.073,.444)*(.975+.51*noise(x*1.49,z*1.53))*coachTrack(x,z);
    if(z<-4.36)size*=frameClearance(x,z);
    let base=[x,surface(x,z)-.028,z],col=mul(pick([tint(0x6b6e3d),tint(0x485335),tint(0x948053),tint(0x777047)]),rnd(.418,1.197));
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
    let y=surface(x,z),c=tint(0x515436,rnd(.506,1.62)),r=rnd(.263,.749)*coachTrack(x,z);
    if(z<-4.36)r*=frameClearance(x,z);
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
        let u=lerp(a,b,j?.821:.504);u[0]-=d*.087;
        railBolt(u,d);
        if(i!==8||!j||d>0)splitBoard(last[j],u,d<0&&j&&i===9,i===10||j&&d<0&&i===7);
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
    if(i%4===0)lump([x,surface(x,z)-r*.15,z],[r,r*rnd(.458,.896),r*.751],mul(tint(0x655441),rnd(.45,1.2)),ROCK,5,3,.194);
    else fallenLeaf(x,z,r,n,surface);
  }
  for(let i=0;i<130;i++){
    let z=rnd(13.3,30),x=trail(z)+pick([-1,1])*rnd(2.4,11);
    if(road(x,z)<2.41)continue;
    let r=rnd(.084,.637)*coachTrack(x,z),h=r*rnd(.494,1.114);
    lump([x,surface(x,z)-h*.167,z],[r,h,r*rnd(.68,1.209)],mul(tint(0x626053),rnd(.41,1.1)),MOSS,9,5,.198);
  }
  batch=plants;
  for(let i=0;i<4200;i++){
    let z=rnd(13.55,30),x=trail(z)+rnd(-10,10);
    if(road(x,z)<rnd(1.04,2.171))continue;
    let h=ground(x,z);if(h<.045)continue;
    let size=rnd(.073,.444)*(.975+.51*noise(x*1.49,z*1.53))*coachTrack(x,z);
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
    let y=surface(x,z),c=tint(0x515436,rnd(.506,1.62)),r=rnd(.263,.749)*coachTrack(x,z);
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

// The last bend in the drive. One hinge has settled slightly, while
// the two halves of the old sunburst are held together by the lock.
function carriageGate(surface){
  const z=16.84,x=trail(z),half=2.51;
  const stone=tint(0x776e5e),old=tint(0x575145),bronze=tint(0xb78751);
  const wrought=tint(0x383635),h=.192+surface(x,z);
  const course=(x,z,base,w,H,col)=>{
    const cut=w*.085,ring=[[-.5,-.415],[-.415,-.5],[.415,-.5],[.5,-.415],
      [.5,.415],[.415,.5],[-.415,.5],[-.5,.415]];
    const vertex=(i,lift,span=w)=>[x+ring[i][0]*span,base+lift,z+ring[i][1]*span];
    for(let i=0;i<8;i++){
      const j=(i+1)%8,A=vertex(i,0),B=vertex(j,0),C=vertex(j,H),D=vertex(i,H);
      face(A,B,C,D,norm(cross(Y,sub(B,A))),col,MOSS,i%2?w-cut*2:cut*1.41,H,i*.4,base);
      // Recess each bed joint into the stone core, including the
      // undersides visible on the climb up to the gate.
      for(const [a,b,lift] of [[A,B,-.006],[D,C,H+.006]]){
        const inner=vertex(i,lift,.59);
        face(a,b,vertex(j,lift,.59),inner,norm(mul(cross(sub(b,a),sub(inner,a)),lift<0?1:-1)),col,MOSS);
      }
    }
  };
  const hub=h+1.087-.02*half,lock=[x,hub,z+.049];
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
    const drop=s<0?.029:.017;
    const q=(u,v,d=0)=>[x+s*(half-u),h+v-u*drop,z+d+u*(s<0?.025:.02)];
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
      const collar=i===12?.039:r*1.79,spear=i===12?.04:r*2.18;
      tube(q(u,.043),q(u,crown),r,r,wrought,IRON,5);
      tube(q(u,crown-.086),q(u,crown-.054),collar,collar*.96,bronze,BRASS,5,true);
      tube(q(u,crown-.04),q(u,crown+.034),r*.8,spear,wrought,IRON,5);
      tube(q(u,crown+.034),q(u,crown+(i%3===0?.261:.154)),spear,0,wrought,IRON,5);
      if(i%3===0){
        for(const d of [-1,1]){
          // Keep terminal leaves out of the narrow gap above the latch.
          if(i===12&&d>0)continue;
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
          // Start at the shaft, turning inwards in its own half-bay.
          // Approaching the centre first folded the long first strip
          // back on itself where it met the tight end of the curl.
          const broken=s<0&&i===5&&d>0;
          const curl=[band(-d*.101,broken?rail(u-stride)-.194:top-.592)];
          for(let k=0;k<=9;k++){
            const v=k*.55-PI/2,r=.049*(1-.073*k);
            curl.push(band(d*(r*sin(v)-.052),top-.15+r*3.95*cos(v)));
          }
          driveStrap(curl,.011,.02);
        }
      }
    }
    // Mount the facing halves level on the two slightly skew leaves.
    const rosette=(r,a)=>{
      const u=half-.041-r*cos(a);
      return q(u,hub-h+u*drop+r*sin(a),-.068);
    };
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
    skip(4); // the two old hub studs
    aside(53810+s,()=>{
      for(const d of [-1,1]){
        const p=rosette(.425,d*PI/2);
        tube(at(p,Z,.063),at(p,Z,-.022),.025,.021,bronze,BRASS,6,true);
        beam(p,at(p,X,-.041*s),.025,.026,wrought,IRON);
      }
      // Hinges are bedded into the pier. A small shoulder on each
      // band connects the sliding pin to the shaft.
      for(const v of [.174,1.226]){
        tube(q(-.01,v-.117),q(-.01,v-.087),.036,.063,bronze,BRASS,7,true);
        tube(q(-.01,v+.087),q(-.01,v+.122),.063,.024,bronze,BRASS,7,true);
        box(...q(-.098,v),.052,.176,.128,wrought,IRON);
      }
    });
    // A low return ties each pier to the ragged bank beyond the timber rail.
    for(let i=0;i<5;i++){
      const ax=cx+s*(.69+i*.548),az=z+.182*i,ay=surface(ax,az);
      const H=max(.32,h+.92-.14*i-ay);
      box(ax,ay+H*.5-.16,az,.549,H+.32,.483,old,MOSS);
      box(ax,ay+H+.021,az,.55,.108,.569,mul(stone,rnd(.6,.95)),MOSS);
    }
  }
  aside(53812,()=>{
    // One shared escutcheon bridges the seam. The rays terminate
    // under its iron backplate, clear of the brass keyway.
    const p=(dy,d)=>add(lock,[0,dy,-d]);
    tube(p(0,.007),p(0,.087),.142,.139,wrought,IRON,14,true);
    tube(p(0,.086),p(0,.113),.132,.117,bronze,BRASS,14,true);
    tube(p(0,.112),p(0,.126),.095,.086,rust,IRON,14,true);
    tube(p(.028,.124),p(.028,.13),.028,.027,tar,IRON,9,true);
    box(...p(-.022,.128),.027,.074,.005,tar,IRON);
    for(let i=0;i<8;i++){
      const a=i*TAU/8,q=add(lock,[.106*cos(a),.106*sin(a),-.112]);
      tube(q,at(q,Z,-.009),.009,.007,bronze,BRASS,5,true);
    }
  });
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
    const n=norm(cross(sub(elbow,rib),sub(tip,root)));
    const N=mul(n,s);
    const c=mul(color,s<0?.85:1.08);
    const half=[[root,.22],[base,.36],[rib,.64],[rib,.64],[base,.36],
      [elbow,.63],[rib,.64],[elbow,.63],[tip,1.]];
    // Mirror the winding on the second side of the ridge as well.
    for(const [p,t] of s>0?half:half.reverse())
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
      arc.push(B(.539-r*sin(k),h-.26+r*cos(k)));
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
  const glassNormal=norm([0,1,.311/.919]);
  aside(11631,()=>{
    // Fill the triangular cheeks under the rake. The square ends of
    // the masonry stop well below the old hinged lid at the back.
    for(const d of [-1,1]){
      const u=d*1.017;
      face(panel(u,0),panel(u,1),q(u,.085,.46),q(u,.085,-.46),mul(X,d),iron,IRON);
      beam(panel(u,.003,-.026),panel(u,.997,-.026),.053,.078,copper,IRON);
      for(const t of [.16,.63])
        tube(q(u,.084,t*.919-.459),panel(u,t),.018,.018,copper,BRASS,5);
    }
    // Three shards retained in the putty where the briar broke through.
    for(const [u,t,s] of [[-.69,.513,1],[.009,.016,1],[.691,.482,-1]]){
      const a=panel(u,t),b=panel(u+.121*s,t),c=panel(u+.012*s,t+.131*s);
      for(const v of [a,c,b])V(v,glassNormal,v[0],v[2],tint(0x445860),GLASS);
      tube(b,c,.003,.002,tint(0x889799),IRON,4);
    }
  });
  for(let i=0;i<=6;i++){
    const a=(i-3)*.35;
    beam(panel(a,-.04),panel(a,1.051),.037,.042,iron,IRON);
    if(i===6)break;
    const b=a+.35;
    for(let j=0;j<2;j++){
      const t=j*.5;
      if((i===3||i===4)&&j===0||i===1&&j===1)continue;
      const c=mul(tint(0x709196),rnd(.41,.77));
      face(panel(a,t),panel(b,t),panel(b,t+.5),panel(a,t+.5),glassNormal,c,GLASS,.35,.49);
      beam(panel(a,t+.47,.004),panel(b,t+.47,.004),.012,.014,trim,WOOD);
    }
    const j=i%2===0?.375:.655;
    if(i===1||i===4||i===3)continue;
    for(const s of [-1,1])beam(panel(a+.17,j,.002),panel(a+.17+.17*s,j+.146*s,.002),.004,.004,iron,IRON);
  }
  beam(panel(-1.105,.5),panel(1.105,.5),.03,.054,iron,IRON);
  for(const d of [-1,1]){
    const u=d*.7;
    beam(panel(u,-.045,.017),panel(u,.097,.017),.018,.089,copper,BRASS);
    tube(panel(u-.071,.01,.037),panel(u+.071,.01,.037),.024,.024,iron,IRON,6,true);
    // Lift handles sit on the framed front rail, never on the glass.
    const handle=(s,h)=>panel(u+s*.079,1,h);
    wire([handle(-1,.012),handle(-1,.083),handle(1,.083),handle(1,.012)],.013,copper,BRASS,7);
    aside(11632,()=>{
      for(const s of [-1,1]){
        tube(handle(s,.002),handle(s,.021),.032,.024,iron,IRON,7,true);
        tube(handle(s,.073),handle(s,.095),.019,.013,copper,BRASS,7,true);
        tube(panel(u+s*.026,.067,.021),panel(u+s*.026,.067,.032),.008,.007,iron,IRON,6,true);
      }
      tube(panel(u-.081,1,.083),panel(u+.081,1,.083),.018,.018,iron,IRON,7);
    });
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
    points.push(q(1.18*cos(PI*f),.063+.072*sin(f*9)-pow(abs(f-.5)*2,5)*.89,.58+.04*sin(f*17)));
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

// A small passing bell survives in the west orchard wall. Two radii
// strike the pointed arch, one from each springing. The curve is cut
// into separate voussoirs with dressed outer faces and a dark joint.
function passingBell(surface){
  const front=norm([1,0,.338]),right=cross(Y,front);
  const base=[-2.147,surface(-2.147,10.874)+.061,10.874];
  const p=(u,h,w=0)=>at(at(at(base,right,u),Y,h),front,w);
  const stone=tint(0x9b8d76),shade=tint(0x5d5447),copper=tint(0x88633a),green=tint(0x375447);
  const blockAt=(u,h,w,width,height,depth,c,m=MOSS)=>{
    block(p(u,h,w),mul(right,width),mul(Y,height),mul(front,depth),c,m);
  };
  const spring=1.974;
  for(const d of [-1,1]){
    const x=.808*d,foot=p(x,0),bottom=surface(foot[0],foot[2])-base[1]-.414;
    blockAt(x,(bottom+.59)*.5,0,.586,.59-bottom,.593,shade);
    blockAt(x,.597,0,.618,.096,.623,stone);
    blockAt(x,1.302,0,.346,1.39,.347,shade);
    for(let i=0;i<6;i++){
      blockAt(x,.746+i*.202,0,rnd(.386,.416),.194,.448,mul(stone,rnd(.58,.88)));
    }
    blockAt(x,1.869,0,.47,.083,.471,shade);
    blockAt(x,1.936,0,.537,.092,.517,stone);
    // Faintly verdigrised shafts pinned to the two jambs.
    const post=h=>p(x,h,.222);
    tube(post(.723),post(1.83),.052,.046,green,IRON,8);
    for(const y of [.681,1.796]){
      tube(post(y-.037),post(y+.067),.089,.082,copper,BRASS,8,true);
      tube(post(y+.059),post(y+.104),.087,.057,shade,ROCK,8,true);
    }
    // A pair of broken flanks follows the bank. One has lost its
    // coping, the other still has the socket of a missing iron rail.
    for(let i=0;i<(d===1?2:3);i++){
      const u=d*(1.281+.437*i),q=p(u,0),cap=.678+(d===1?.284:.557)-i*.126;
      const low=surface(q[0],q[2])-base[1]-.276;
      blockAt(u,(cap+low)/2,0,.449,cap-low,.379,mul(shade,rnd(.6,1.1)));
      if(d<0)blockAt(u,cap+.034,0,.456,.118,.438,stone);
      if(i===0&&d<0)tube(p(u,cap+.083),p(u,cap+.223),.042,.029,rust,IRON,6,true);
    }
    // Inner and outer sweeps arrive at slightly different heights
    // along the same vertical joint under the finial.
    const arch=(t,r,z)=>p(d*(r*cos(t*Math.acos(.359/r))-.359),
      spring+r*sin(t*Math.acos(.359/r)),z);
    for(let i=0;i<9;i++){
      const r=i===8?1.426:rnd(1.294,1.335);
      const w=i===8?.263:.227,col=mul(stone,rnd(.61,1.04));
      const ring=(t,k)=>[arch(t,.967,k),arch(t,r,k),arch(t,r,-k),arch(t,.967,-k)];
      const a=ring((i+.018)/9,w),b=ring((i+.982)/9,w);
      const center=lerp(a[0],b[2],.5);
      function slab(q,s,t,u,c){
        const n=norm(cross(sub(s,q),sub(t,q)));
        face(q,s,t,u,dot(n,sub(q,center))>0?n:mul(n,-1),c,MOSS,hypot(...sub(q,s)),hypot(...sub(q,u)));
      }
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        slab(a[j],a[k],b[k],b[j],j===3?shade:col);
      }
      slab(...a,shade);slab(...b,shade);
      // Recessed joints. Without a bed of mortar the sky shone
      // straight through the radial cuts between the voussoirs.
      const bed=t=>[arch(t,.979,.212),arch(t,1.256,.212),arch(t,1.256,-.212),arch(t,.979,-.212)];
      const lo=bed((i+.973)/9),hi=bed(i===8?1:(i+1.027)/9);
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        slab(lo[j],lo[k],hi[k],hi[j],shade);
      }
      // The inner roll follows the underside of the arch, including
      // the last joint. A long metal pin crosses each pair of blocks.
      tube(arch(i/9,1.013,.231),arch((i+1)/9,1.013,.231),.026,.026,green,IRON,6);
      if(i%2===0){
        const q=arch((i+.5)/9,1.171,w);
        tube(at(q,front,-.01),at(q,front,.031),.036,.029,copper,BRASS,6,true);
      }
    }
  }
  lathe(p(0,3.24),[[.182,0],[.186,.143],[.101,.173],[.131,.23],[.063,.289],[0,.504]],8,shade,ROCK);
  // Yoke, bearings and two shoulders. The mouth rolls into the dark
  // interior of the bell with the clapper just below the lip.
  const yoke=2.084;
  blockAt(0,yoke,0,1.482,.146,.172,mul(oak,.547),WOOD);
  for(const d of [-1,1]){
    blockAt(.49*d,yoke,0,.071,.176,.195,rust,IRON);
    blockAt(.103*d,yoke-.123,0,.054,.226,.093,copper,BRASS);
    tube(p(.489*d,yoke,.091),p(.489*d,yoke,.115),.028,.017,agedGold,BRASS,7,true);
    // Brace the inboard end of the yoke into the stone. The outer
    // end is buried just inside the inner sweep, above the spring.
    beam(p(.338*d,2.071,-.083),p(.558*d,2.375,-.083),.081,.081,dark);
  }
  const bell=p(0,1.333);
  lathe(bell,[[.344,.007],[.379,.021],[.377,.069],[.318,.116],[.273,.184],
    [.211,.435],[.193,.531],[.137,.555],[.137,.58],[0,.58]],16,green,BRASS);
  lathe(bell,[[0,.394],[.164,.391],[.216,.146],[.277,.057],[.344,.007]],16,tar,IRON);
  for(const [h,r] of [[.041,.383],[.132,.315],[.471,.211],[.525,.202]])
    tube(at(bell,Y,h),at(bell,Y,h+.021),r,r-.004,agedGold,BRASS,16);
  tube(p(0,1.204),p(0,1.784),.023,.035,steel,IRON,7,true);
  lump(p(0,1.296),[.069,.105,.069],copper,BRASS,8,5,0);
  tube(p(0,1.897),p(0,2.034),.089,.097,copper,BRASS,9,true);
  for(let i=0;i<12;i++){
    const n=dir(i*PI/6);
    carvedLeaf(at(p(0,1.542),n,.265),at(p(0,1.77),n,.209),mul(cross(n,Y),.041),.018,n,agedGold);
  }
  // A torn pull rope trails down one side. The short ends unravel
  // just above the brambles. The rest has vanished into the trees.
  aside(33881,()=>{
    tube(p(-.49,2.068,.095),p(-.49,2.068,.148),.013,.016,steel,IRON,6,true);
    for(const s of [-1,1]){
      tube(p(-.49,2.068,.143),p(-.49+s*.037,2.015,.143),.01,.01,copper,BRASS,5);
      tube(p(-.49+s*.037,2.015,.143),p(-.49,1.989,.143),.01,.01,copper,BRASS,5);
      blockAt(.122*s,2.084,.092,.039,.148,.028,green,IRON);
      tube(p(.122*s,2.084,.101),p(.122*s,2.084,.123),.016,.013,copper,BRASS,6,true);
    }
    tube(p(-.49,1.945,.143),p(-.49,1.985,.143),.027,.029,trim,CLOTH,7,true);
  });
  const pull=[p(-.49,1.991,.143),p(-.461,1.824,.127),p(-.408,1.612,.17),
    p(-.423,1.294,.218),p(-.402,1.075,.212)];
  wire(pull,.017,tint(0xab8154),CLOTH,6);
  for(let k=0;k<6;k++)tube(pull.at(-1),p(-.459+k*.022,rnd(.877,.982),.213),.007,.001,trim,CLOTH,4);
  for(const d of [-1,1]){
    const vine=[];
    for(let i=0;i<21;i++){
      const t=i/20,angle=7*t+d;
      vine.push(p(d*(.823+.224*sin(angle)),.153+t*(d===1?1.562:1.897),.294+.044*cos(angle)));
    }
    const q=vine[0];
    q[1]=surface(q[0],q[2])-.047;
    briar(vine,.017,d===1);
    for(const i of d===1?[8,15]:[11,19]){
      const anchor=vine[i];
      tube(at(anchor,front,-.154),at(anchor,front,.023),.009,.012,rust,IRON,5,true);
    }
  }
}

// A tilted armillary dial between the bare tree and the winter garden.
// The meridian faces the end of the walk. Its shadowed blue moon rides
// the polar spindle, surrounded by pierced brass instead of flat discs.
function gardenSphere(surface){
  const x=7.52,z=-3.24,base=[x,surface(x,z)-.155,z];
  const stone=tint(0x958d7e),bronze=tint(0xb27a44),green=tint(0x416a61);
  const point=y=>at(base,Y,y);
  // Spread the foot of the pedestal into the bank. Copper collars
  // separate the rings of pale carved limestone.
  lathe(base,[[.556,-.198],[.556,.327],[.492,.341],[.492,.392],[.372,.415],
    [.321,.541],[.27,.552],[.158,1.061],[.281,1.135],[.298,1.19],[.372,1.207],
    [.361,1.276],[.248,1.287],[.18,1.312],[0,1.313]],10,stone,MOSS);
  for(const [y,r] of [[.54,.325],[1.134,.29],[1.27,.37]])
    tube(point(y-.014),point(y+.015),r,r,green,IRON,10,true);
  for(let i=0;i<10;i++){
    const a=i*PI/5+.1*PI,n=dir(a);
    const p=(y,r)=>at(point(y),n,r);
    carvedLeaf(p(.567,.244),p(1.104,.174),mul(dir(a+PI/2),.064),.059,n,stone,ROCK);
    tube(p(1.225,.343),p(1.225,.37),.022,.014,agedGold,BRASS,6,true);
  }
  lathe(base,[[.163,1.297],[.151,1.343],[.068,1.4],[.113,1.488],[0,1.503]],10,green,IRON);
  const mid=point(2.032),faceDir=norm([-1,0,-.24]),right=cross(Y,faceDir);
  const axis=norm(at(Y,right,.426)),east=cross(axis,faceDir);
  // Each ring has four closed surfaces. Use fewer sections for the
  // small orbit and pick a clean multiple of the hour divisions.
  function hoop(U,W,r,width,depth,c,m,divs,marks=0){
    const normal=norm(cross(U,W)),rad=t=>add(mul(U,cos(t)),mul(W,sin(t)));
    const p=(a,d,h)=>at(at(mid,rad(a),d),normal,h);
    for(let i=0;i<divs;i++){
      const a=i*TAU/divs,b=(i+1)*TAU/divs;
      for(const s of [-1,1]){
        const h=s*depth,d=r+s*width;
        face(p(a,r-width,h),p(a,r+width,h),p(b,r+width,h),p(b,r-width,h),mul(normal,s),c,m);
        face(p(a,d,depth),p(a,d,-depth),p(b,d,-depth),p(b,d,depth),mul(rad((a+b)*.5),s),c,m);
      }
      if(marks){
        const inner=r-width*(i%marks?.211:.86),rim=r+width*.92;
        const tick=(t,d)=>p(a+t,d,depth+.001);
        face(tick(-.009,inner),tick(.009,inner),tick(.009,rim),tick(-.009,rim),normal,agedGold,BRASS);
      }
    }
  }
  hoop(right,Y,.61,.051,.022,green,IRON,48,4);
  // Concentric tracks, with a little daylight between each pair.
  // Cant the polar hoop so its front arc clears the face of the moon.
  hoop(east,faceDir,.521,.021,.036,bronze,BRASS,36);
  hoop(axis,add(mul(east,.6),mul(faceDir,.8)),.451,.023,.016,green,IRON,32);
  hoop(east,norm(at(faceDir,axis,.688)),.374,.017,.025,bronze,BRASS,24);
  const anchor=y=>at(mid,axis,y);
  tube(anchor(-.719),anchor(.822),.018,.016,bronze,BRASS,8,true);
  for(const s of [-1,1]){
    tube(anchor(.653*s),anchor(.699*s),.065,.049,agedGold,BRASS,8,true);
    tube(anchor(.424*s),anchor(.477*s),.043,.041,bronze,BRASS,8,true);
    const q=at(mid,east,s*.61);
    // The tilted inner orbit and equator turn on the same east-west
    // pins, each seated inside a bearing on the main meridian.
    aside(11648,()=>{
      const pin=r=>at(mid,east,s*r);
      tube(pin(.354),pin(.613),.012,.012,green,IRON,7,true);
      for(const r of [.374,.52])
        tube(pin(r-.025),pin(r+.024),.026,.031,agedGold,BRASS,7,true);
    });
    tube(at(q,faceDir,-.035),at(q,faceDir,.054),.054,.037,bronze,BRASS,8,true);
    lump(at(q,faceDir,.049),[.031,.031,.031],claret,GARNET,7,4,0);
  }
  tube(anchor(.748),anchor(.982),.067,0,agedGold,BRASS,7);
  lump(anchor(-.725),[.062,.062,.062],bronze,BRASS,7,4,0);
  lump(mid,[.155,.155,.155],tint(0x143e50),GARNET,14,8,0);
  hoop(right,Y,.188,.01,.008,[.05,.218,.275],GLOW,24);
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    const n=add(mul(right,cos(a)),mul(Y,sin(a)));
    tube(at(mid,n,.143),at(mid,n,i%2?.233:.294),.016,0,agedGold,BRASS,6);
  }
  // Three broken fragments from the circular footpath are still
  // visible under the ivy on the houseward side of the instrument.
  for(const a of [2.47,3.26,3.747]){
    const q=(r,t,h)=>{
      const p=at(base,dir(a+t),r);
      p[1]=surface(p[0],p[2])+h;
      return p;
    };
    const edge=[[.72,-.19],[.742,.183],[1.215,.174],[1.166,-.163]];
    const top=edge.map(([r,t])=>q(r,t,.081));
    const bottom=edge.map(([r,t])=>q(r,t,-.145));
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      face(top[j],top[k],bottom[k],bottom[j],norm(cross(sub(top[k],top[j]),Y)),stone,MOSS);
    }
    face(...top,Y,stone,MOSS);
  }
}

// The remains of a hand-drawn hearse on the east bank of the drive.
// The whole carriage leans downhill with its load. Seat all four
// tyres in the soil, even where one wheel has dropped into a rut.
function funeralCart(surface){
  const axle=norm([1,.357,0]),up=norm([-.357,1,.382]),bed=cross(axle,up);
  const origin=[8.84,0,12.17];
  const p=(x,y,z)=>at(at(at(origin,axle,x),up,y),bed,z);
  const wheel=(x,z,a,r)=>p(x,.38+r*cos(a),z+r*sin(a));
  const wheels=[[-.576,-.74],[-.576,.74],[.576,-.74],[.576,.74]];
  let seat=Infinity;
  for(const [x,z] of wheels){
    let limit=-Infinity;
    for(let i=7;i<=17;i++){
      const q=wheel(x,z,i*TAU/24,.38);
      limit=max(limit,surface(q[0],q[2])-q[1]);
    }
    seat=min(seat,limit);
  }
  origin[1]=seat-.021;
  const black=tint(0x372526),wood=tint(0x583227),brass=tint(0xd3a261);
  const plank=(x,y,z,w,h,l,c,m=WOOD)=>block(p(x,y,z),mul(bed,l),mul(up,h),mul(axle,w),c,m);
  for(const [x,z] of wheels){
    const sign=Math.sign(x),hub=p(x,.38,z);
    const rim=(i,r,w)=>wheel(x+w,z,i*TAU/24,r);
    // Each rim is a hollow hoop. The outer face is the metal tyre,
    // the inner face and cheeks are the bent wooden felloes.
    for(let i=0;i<24;i++){
      const radial=norm(sub(rim(i+.5,.38,0),hub));
      for(const d of [-1,1]){
        const w=d*.033,r=d===1?.38:.318;
        face(rim(i,.38,w),rim(i+1,.38,w),rim(i+1,.318,w),rim(i,.318,w),
          mul(axle,d),i%3?wood:black,WOOD,.091,.062);
        face(rim(i,r,-.033),rim(i+1,r,-.033),rim(i+1,r,.033),rim(i,r,.033),
          mul(radial,d),d===1?steel:black,d===1?IRON:WOOD,.087,.066);
      }
      if(i%2===0){
        tube(rim(i,.048,0),rim(i,.324,0),.023,.015,wood,WOOD,5);
        if(i%6===0)tube(rim(i,.353,sign*.029),rim(i,.353,sign*.041),.015,.012,brass,BRASS,5,true);
      }
    }
    const q=d=>at(hub,axle,d*sign);
    tube(q(-.085),q(.077),.071,.077,black,WOOD,8,true);
    tube(q(.068),q(.102),.088,.062,brass,BRASS,8,true);
    tube(q(.099),q(.128),.042,.026,steel,IRON,6,true);
  }
  for(const d of [-1,1]){
    const x=d*.32,z=d*.74;
    tube(p(-.551,.38,z),p(.551,.38,z),.043,.043,steel,IRON,7);
    plank(x,.536,0,.095,.109,2.34,wood);
    for(const side of [-1,1])plank(x,.446,.74*side,.128,.141,.158,steel,IRON);
    plank(d*.423,.632,0,.052,.14,2.322,black);
    plank(d*.451,.67,0,.01,.013,2.326,brass,BRASS);
    for(const s of [-1,1]){
      const post=(y)=>p(d*.413,y,1.089*s);
      tube(post(.575),post(.98),.042,.028,wood,WOOD,6);
      tube(post(.957),post(.994),.051,.053,brass,BRASS,6,true);
      tube(post(.994),post(1.131),.052,0,black,WOOD,6);
    }
    // The near end of the carriage still has its two short handles.
    tube(p(x,.528,1.129),p(x,.528,1.594),.036,.029,black,WOOD,7,true);
    tube(p(x,.528,1.562),p(x,.528,1.613),.038,.043,brass,BRASS,7,true);
  }
  plank(0,.621,0,.847,.072,2.277,wood);
  aside(39779,()=>{
    // A brake on the downhill wheel, attached to the forward corner
    // post. The shoe follows the outside radius of the tyre.
    const shoe=t=>wheel(-.576,.74,t,.399);
    for(let j=0;j<4;j++)
      beam(shoe(.872+j*.112),shoe(.984+j*.112),.081,.039,black,WOOD,axle);
    tube(p(-.41,.556,1.102),shoe(1.12),.025,.018,steel,IRON,7,true);
    tube(p(-.513,.556,1.102),p(-.484,.872,1.127),.016,.009,steel,IRON,7);
    tube(p(-.489,.812,1.122),p(-.477,.918,1.131),.024,.031,wood,WOOD,7,true);
    for(const d of [-1,1]){
      plank(.32*d,.53,1.139,.107,.119,.072,steel,IRON);
      plank(.32*d,.53,1.193,.085,.085,.023,brass,BRASS);
      for(const s of [-1,1])
        tube(p(.443*d,.632,1.089*s),p(.469*d,.632,1.089*s),.027,.018,brass,BRASS,7,true);
    }
  });
  // A narrow pall folds out of the hearse between the wheels, with a
  // gilt lower edge. Leave air between the scallops and both tyres.
  plank(0,.661,0,.921,.011,.596,claret,BROCADE);
  const fold=(i,t,k=0)=>{
    const a=i/24;
    return p(-.457-(.032+.021*sin(a*PI*9))*t-k,.666-t*(.324+.136*sin(a*PI)),.598*(a-.5));
  };
  for(let i=0;i<24;i++){
    const a=fold(i,0),b=fold(i+1,0),c=fold(i+1,1),d=fold(i,1);
    const normal=norm(cross(sub(d,a),sub(b,a)));
    face(a,b,c,d,normal,mul(claret,1.44+.51*sin(i*PI*.375)),BROCADE,1/24,1,i/24,0);
    face(fold(i,.9,.003),fold(i+1,.9,.003),fold(i+1,.945,.003),fold(i,.945,.003),normal,brass,CLOTH);
    tube(d,at(d,up,-rnd(.035,.073)),.008,.003,brass,CLOTH,4);
  }
  // The lining is empty. Rotate the lid about the actual sloping edge
  // at the back, so the two long hinges bear both the lid and its trim.
  const corners=[[-.202,-.967],[-.374,-.506],[-.182,.971],[.182,.971],[.374,-.506],[.202,-.967]];
  const rim=(i,y,r)=>{
    const [x,z]=corners[i%6];return p(x*r,y,z*r);
  };
  const pivot=rim(4,1.013,1),axis=norm(sub(rim(3,1.013,1),pivot)),angle=-1.51;
  const turn=v=>add(at(mul(v,cos(angle)),axis,dot(axis,v)*(1-cos(angle))),mul(cross(axis,v),sin(angle)));
  const lift=q=>add(pivot,turn(sub(q,pivot)));
  const lid=(i,y,r)=>lift(rim(i,y,r)),inside=turn(mul(up,-1)),velvet=tint(0x86243b);
  for(let i=0;i<6;i++){
    for(const [course,y,h,r,s,c,m] of [
      [rim,.655,.709,.979,1.02,wood,WOOD],[rim,.709,.722,1.02,1,brass,BRASS],
      [rim,.722,1.013,1,1,wood,WOOD],[rim,1.013,1.013,1,.88,brass,BRASS],
      [rim,1.013,.726,.88,.88,claret,BROCADE],[lid,1.013,1.055,1,1.04,wood,WOOD],
      [lid,1.055,1.073,1.04,1.04,brass,BRASS],[lid,1.073,1.144,1.04,.939,wood,WOOD],
      [lid,1.013,1.013,.921,1,black,WOOD],[lid,1.001,1.013,.863,.921,brass,BRASS]]){
      const a=course(i,y,r),b=course(i+1,y,r),e=course(i+1,h,s),d=course(i,h,s);
      face(a,b,e,d,norm(cross(sub(b,a),sub(d,a))),c,m,hypot(...sub(a,b)),hypot(...sub(a,d)));
    }
    for(const [course,y,r,n,c,m] of [[rim,.726,.88,up,claret,BROCADE],
      [lid,1.144,.939,turn(up),wood,WOOD],[lid,1.001,.863,inside,velvet,BROCADE]]){
      const a=course(i,y,r),b=course(i+1,y,r),q=course===lid?lift(p(0,y,0)):p(0,y,0);
      for(const v of n===inside?[b,a,q]:[a,b,q])V(v,n,dot(v,axis),dot(v,course===lid?turn(axle):axle),c,m);
    }
    if(i===1||i===3){
      for(const t of [.215,.695]){
        const h=lerp(rim(i,.865,1),rim(i+1,.865,1),t),d=i===1?-1:1;
        const rail=s=>at(at(h,bed,s),axle,(.068-s*.13)*d);
        for(const s of [-.117,.117])tube(at(rail(s),axle,-.085*d),rail(s),.046,.027,brass,BRASS,6,true);
        tube(rail(-.118),rail(.118),.022,.022,brass,BRASS,6,true);
        if(i===3){
          const pin=lerp(pivot,rim(3,1.013,1),t);
          tube(at(pin,axis,-.098),at(pin,axis,.098),.029,.029,steel,IRON,7,true);
        }
      }
    }
  }
  aside(51443,()=>{
    // Match the latch to the sloping side and to its lifted mate on
    // the lid. Bolt the opposite pair of hinge barrels into the lining.
    const edge=norm(sub(rim(2,1,1),rim(1,1,1))),out=norm(cross(edge,up));
    const point=(h,v)=>at(lerp(rim(1,h,1),rim(2,h,1),.459),out,v);
    block(point(.943,.006),mul(edge,.084),mul(up,.127),mul(out,.023),brass,BRASS);
    tube(point(.939,.016),point(.939,.032),.021,.018,steel,IRON,7,true);
    block(point(.916,.02),mul(edge,.013),mul(up,.047),mul(out,.011),steel,IRON);
    block(lift(point(1.057,.008)),turn(mul(edge,.083)),turn(mul(up,.101)),
      turn(mul(out,.032)),brass,BRASS);
    for(const t of [.215,.695]){
      const pin=lerp(pivot,rim(3,1.013,1),t),across=norm(cross(axis,up));
      const lower=at(pin,up,-.091),upper=at(at(pin,turn(across),.089),inside,.014);
      for(const [from,normal] of [[lower,mul(across,-1)],[upper,inside]]){
        tube(from,pin,.019,.016,steel,IRON,6);
        tube(from,at(from,normal,.018),.017,.012,brass,BRASS,6,true);
      }
    }
  });
  // A long brass cross is pressed into the damask on the lid.
  const gilt=(x,z)=>lift(p(x,.991,z));
  block(gilt(0,-.078),turn(mul(bed,1.09)),mul(inside,.022),turn(mul(axle,.041)),brass,BRASS);
  block(gilt(0,-.367),turn(mul(bed,.049)),mul(inside,.024),turn(mul(axle,.443)),brass,BRASS);
  const petal=(x,z)=>at(gilt(x,z),inside,.013);
  for(const d of [-1,1]){
    carvedLeaf(petal(.151*d,-.367),petal(.259*d,-.367),turn(mul(bed,.051)),.02,inside,brass);
    carvedLeaf(petal(0,-.078+.47*d),petal(0,-.078+.627*d),turn(mul(axle,.055)),.02,inside,brass);
  }
  carvedLeaf(petal(0,-.471),petal(0,-.221),turn(mul(axle,.068)),.04,inside,claret,GARNET);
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
  aside(32902,()=>funeralCart(surface));
  aside(32903,()=>gardenSphere(surface));
  aside(32904,()=>passingBell(surface));
}
