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
    tube(pos,axis(.067),r*1.65,r*.981,c,BARK,12);
    tube(axis(.067),axis(.52),r*.988,r*.61,c,BARK,12);
    for(let i=0;i<8;i++){
      let d=dir(i*.785+rnd(-.38,.38)),a=at(pos,d,r*2.48),b=at(a,d,r*rnd(1.5,3.8));
      a[1]=ground(a[0],a[2]);b[1]=ground(b[0],b[2])-.045;
      tube(axis(rnd(.021,.049)),a,r*.533,r*.4,c,BARK,6);
      tube(a,b,r*.4,.018,c,BARK,6);
    }
  }else tube(pos,axis(.52),r*1.13,r*.62,c,BARK,6);
  tube(axis(.52),axis(1),r*.62,.015,c,BARK,6);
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
      tube(root,mid,r*.111,.021,c,BARK,5);
      tube(mid,tip,.021,.004,c,BARK,4);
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
function deadwood(x,z,H,r,lean,lod=0){
  batch=lod?woods:solid;
  let p=[x,ground(x,z)-.201,z],c=mul(tint(0x4c3d33),rnd(.52,.96));
  const log=lod?null:perches[x+','+z]=[];
  function branch(root,d,L,R,depth){
    let a=root,v=d,k=depth<2?3:5,bend=rnd(-1,1);
    for(let i=1;i<=k;i++){
      let end=i/k;
      v=norm(add(v,[rnd(-.253,.253),rnd(-.174,.23),rnd(-.238,.238)]));
      let b=at(a,v,L/k);
      tube(a,b,R*(1-(i-1)/k*.71),R*(1-end*.71),c,BARK,depth>2?7:4);
      if(log)log.push([a,b,R*(1-end*.71)]);
      if(depth>0&&i>=2&&(i===k||rnd()<.68)){
        let angle=atan2(v[2],v[0])+(i%2?1:-1)*rnd(.77,1.846)*Math.sign(bend);
        let dir1=norm(at(v,dir(angle,rnd(-.64,.75)),rnd(.764,1.673)));
        branch(b,dir1,L*rnd(.408,.717),R*(1-end*.477)*.572,depth-1);
      }
      a=b;
    }
    if(depth>0)branch(a,v,L*rnd(.42,.68),R*.319,depth-1);
  }
  let a=p;
  for(let i=1;i<=9;i++){
    let t=i/9, b=[x+lean*H*t*t+sin(i*.747)*r,p[1]+H*t,z+cos(i*.651)*r-pow(t,2)*.57];
    let radial=r*(1-t*.976);
    tube(at(a,norm(sub(b,a)),-.08),at(b,norm(sub(b,a)),.068),i===1?r*1.63:r*(1.11-t),radial,c,BARK,13);
    lump(b,[radial*1.008,radial*1.048,radial*1.019],c,BARK,12,7,.015);
    if(i>1){
      let theta=i*2.402;
      let d=norm(dir(theta,rnd(.047,.893)));
      branch(b,d,H*rnd(.218,.416)*(1-.614*t),r*(1-.832*t)*.594,lod?2:3);
    }
    a=b;
  }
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
  deadwood(7.2,5.24,13.87,.413,.06);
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
function forest(){
  const surface=land();
  treeLine();splitRail();brush(surface);
  aside(seed,()=>{rearForest();rearFence();rearBrush(surface)});
}
