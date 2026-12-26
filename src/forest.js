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
function ground(x,z,dist=road(x,z)){
  const side=smooth(1.25,2.84,dist),hills=smooth(4.2,13,hypot(x,z*.73));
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
  // in for its neighbours: columns before and behind the clearing and on the west bank, rows
  // out to the sides. Triangles between points that share a stand-in vanish and the sheet
  // stays whole.
  const thin=(list,a,b,step)=>{
    a=list.findIndex(q=>q>a);b=list.findLastIndex(q=>q<b);
    return i=>i<a||i>b?i:min(b,a+step*Math.round((i-a)/step));
  };
  const farColumn=thin(xs,-8,8,6),westColumn=thin(xs,-8,-5,3),outerRow=thin(zs,-2,15,8),bankRow=thin(zs,-2,15,3);
  const farRow=j=>zs[j]<-9.2||zs[j]>15.7;
  const column=(i,j)=>farRow(j)?farColumn(i):westColumn(i);
  const bank=(i,j)=>abs(xs[i])>13.8?outerRow(j):abs(xs[i])>10.2?bankRow(j):j;
  // Every other row and column is enough under the growth away from the walks, and out where
  // the woods stand between. Decide once for each square and share it across both passes.
  const squaresWide=Math.ceil(xs.length/2);
  const looseSquares=new Uint8Array(squaresWide*Math.ceil(zs.length/2));
  const square=(i,j)=>(j>>1)*squaresWide+(i>>1);
  for(let j=0;j+2<zs.length;j+=2)for(let i=0;i+2<xs.length;i+=2){
    const x=xs[i],z=zs[j];
    looseSquares[square(i,j)]=x>-4.7&&x<7.7&&z>-1.7&&z<14.7?fromPath(x,z)>2.7:abs(x)>15&&(z<-11||z>17)&&hypot(x,z)>22;
  }
  const stride=xs.length,stand=new Int32Array(stride*zs.length);
  // Keep a temporary copy of the sampled heights while dressing the trail.
  // A second ground() lookup misses the coarse triangles on the outer banks.
  const heights=new Float32Array(stand.length),points=new Array(stand.length);
  const trailTint=tint(0x665342),bankTint=tint(0x424126);
  zs.forEach((z,j)=>xs.forEach((x,i)=>{
    const k=i+stride*j,a=i-i%2,b=j-j%2;
    stand[k]=looseSquares[square(i,j)]?a+stride*b:column(i,j)+stride*bank(i,j);
    if(stand[k]!==k)return;
    const dist=road(x,z),y=heights[k]=ground(x,z,dist);
    const n=norm([ground(x-.058,z)-ground(x+.058,z),.116,ground(x,z-.058)-ground(x,z+.058)]);
    const c=lerp(trailTint,bankTint,smooth(1.1,2.68,dist));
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
  for(let j=0;j<zs.length;j++)for(let i=0;i<stride;i++){
    const k=i+stride*j,a=i%2,b=j%2;
    // The middle of a loose square lies on its diagonal.
    if(looseSquares[square(i,j)]){if(a||b)heights[k]=mix(heights[stand[k]+(b?2*stride:0)],heights[stand[k]+(a?2:0)],.5)}
    else if(column(i,j)!==i||farRow(j))between(k,1,xs,i);else between(k,stride,zs,j);
  }
  // Nothing is laid under the cabin, where the footing stands on it.
  const covered=k=>abs(points[k][0][0])<3.44&&points[k][0][2]>-5.62&&points[k][0][2]<-.06;
  const triangle=(a,b,c)=>{
    if(a===b||b===c||c===a||covered(a)&&covered(b)&&covered(c))return;
    for(const k of [a,b,c]){const [p,n,col]=points[k];V(p,n,p[0],p[2],col,SOIL)}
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
  const [x,y,z]=points[0],phase=(x+z)*.72;
  // Between the broad flutes on an old trunk, water has stained a
  // narrower channel. Fade the furrows out above the low branches.
  const near=sides>8&&radii[1]>.23&&fromPath(x,z)<5.6,mossTint=tint(0x646637,.63);
  if(near)sides*=2;
  const rows=points.map((p,j)=>{
    const r=radii[j],t=j/(points.length-1),twist=.24*t,h=p[1]-y;
    const relief=near?1-smooth(2.6,7,h):0;
    return Array.from({length:sides},(_,i)=>{
      const bend=relief*sin(phase+2.41*i+.63*h);
      const a=(i+.24*bend)*TAU/sides,groove=sin(5*a+phase)+.43*cos(3*a-phase);
      const bulge=1+groove*(.036+.073*(1-smooth(0,.25,t)));
      const ridge=relief*(i%2?-.95:.55)*(.74+.26*cos(i*1.53+phase-h));
      const q=at(p,dir(a+twist),r*(bulge+.096*ridge));
      let bark=mul(col,.93+.11*groove+.46*ridge);
      if(near&&h<2.5){
        const moss=(1-smooth(.3,2.5,h))*smooth(-.54,.48,noise(q[0]*4.1,q[2]*4.1)+.44*groove);
        bark=lerp(bark,mossTint,.61*moss);
      }
      return [q,bark];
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
// A single skin of bark. Carry the same edge around each bend so that
// neither the grain nor the silhouette breaks when a limb turns upright.
function sweep(points,radii,K,col,grain=null){
  const spin=grain?0:rnd(0,TAU),t=grain?grain[1]:rnd(0,9),girth=TAU*max(...radii);
  // Two reusable rings of alternating position, normal. The seam
  // repeats the first pair at the far edge of the bark texture.
  let ring=[],last=[],x,s=grain?grain[0]:rnd(0,9);
  for(let j=0;j<points.length;j++){
    const p=points[j],a=max(0,j-1),b=min(points.length-1,j+1),axis=sub(points[b],points[a]);
    const length=hypot(...axis)||1,d=mul(axis,1/length),slope=(radii[a]-radii[b])/length;
    const tangent=x?dot(x,d):1;
    x=abs(tangent)<.99?norm(at(x,d,-tangent)):norm(cross(d,abs(d[1])<.92?Y:Z));
    const y=cross(x,d),r=radii[j];
    for(let i=0;i<K;i++){
      const angle=spin+i*TAU/K,n=at(mul(x,cos(angle)),y,sin(angle));
      ring[2*i]=at(p,n,r);ring[2*i+1]=norm(at(n,d,slope));
    }
    ring[2*K]=ring[0];ring[2*K+1]=ring[1];
    if(j){
      const end=s+hypot(...sub(p,points[j-1]));
      for(let i=0;i<K;i++){
        const k=2*i,u=t+girth*i/K,v=t+girth*(i+1)/K;
        if(r){
          V(last[k],last[k+1],s,u,col,BARK);
          V(ring[k],ring[k+1],end,u,col,BARK);
          V(ring[k+2],ring[k+3],end,v,col,BARK);
        }
        V(last[k],last[k+1],s,u,col,BARK);
        V(ring[k+2],ring[k+3],end,v,col,BARK);
        V(last[k+2],last[k+3],s,v,col,BARK);
      }
      s=end;
    }
    const tmp=last;last=ring;ring=tmp;
  }
}
// Fieldstone: a ball split along a dozen planes, with the arrises weathered round. The
// underside is left open because it always lies in the ground. The stone is grained in
// metres on whichever way each facet looks, so nothing stretches down its sides.
function boulder(p,[rx,ry,rz],col,mat=MOSS,k=14,bands=7){
  const cuts=Array.from({length:12},()=>{
    const h=rnd(-.35,1);
    return mul(norm(at([0,h,0],dir(rnd(0,TAU)),sqrt(1-h*h))),1/rnd(.66,1.02));
  });
  const turn=rnd(0,TAU),u=dir(turn),w=dir(turn+PI/2),f=rnd(0,90);
  const skin=(a,b)=>{
    const d=[cos(a)*cos(b),sin(b),sin(a)*cos(b)];
    let sum=.35;
    for(const n of cuts){const q=dot(d,n);if(q>0)sum+=pow(q,11)}
    const r=pow(sum,-1/11)*(1+.045*noise(d[0]*3+f,d[2]*3+d[1]*2+f)+.018*noise(d[0]*9+f,d[2]*9-d[1]*7));
    return add(p,add(at(mul(u,d[0]*r*rx),w,d[2]*r*rz),[0,d[1]*r*ry,0]));
  };
  const rows=Array.from({length:bands+1},(_,j)=>{
    const b=mix(-.62,PI/2,j/bands);
    return Array.from({length:k},(_,i)=>skin((i+j%2*.5)*TAU/k,b));
  });
  // Smooth normals from the finished shape, so the arrises catch one soft line of light.
  const normals=rows.map((row,j)=>row.map((q,i)=>j===bands?Y:
    norm(cross(sub(rows[j+1][i],rows[max(0,j-1)][i]),sub(row[(i+1)%k],row[(i+k-1)%k])))));
  const facet=(a,b,c)=>{
    const n=norm(cross(sub(b[0],a[0]),sub(c[0],a[0]))),ax=abs(n[0]),ay=abs(n[1]),az=abs(n[2]);
    for(const [q,m] of [a,b,c]){
      const [s,t]=ay>ax&&ay>az?[q[0],q[2]]:ax>az?[q[2],q[1]]:[q[0],q[1]];
      V(q,norm(lerp(m,n,.4)),s,t,mul(col,.5+.5*clamp((q[1]-p[1])/ry*1.6+.62)),mat);
    }
  };
  const vertex=(j,i)=>[rows[j][i%k],normals[j][i%k]];
  for(let j=0;j<bands;j++)for(let i=0;i<k;i++){
    const l=i+1,a=vertex(j,i),b=vertex(j,l),c=vertex(j+1,i),d=vertex(j+1,l);
    if(j===bands-1)facet(a,c,b);
    else if(j%2){facet(a,c,d);facet(a,d,b)}
    else{facet(a,c,b);facet(b,c,d)}
  }
}
// One root of a tree at x, z whose foot is r thick: it leaves the trunk as a buttress,
// settles onto the ground, wanders off along angle a and dives under. reach is in metres.
function root(x,z,r,a,reach,thick,col,forked){
  const points=[],radii=[],climb=r*rnd(1.3,2.9),bend=rnd(-.5,.5),wave=rnd(0,TAU),N=forked?7:5;
  for(let j=0;j<=N;j++){
    const t=j/N,d=r*.18+reach*t*(.7+.3*t),b=a+bend*t+.16*sin(wave+t*7)*t;
    const u=x+d*cos(b),v=z+d*sin(b),R=j===N?0:j?thick*(1.08-.94*pow(t,.7)):thick*.45;
    // Half sunk where it lies, proud of the trunk's own flare where it starts.
    const h=ground(u,v)+R*(.25-1.5*t*t)+climb*pow(max(0,1-t*2.5),1.7);
    points.push([u,h,v]);radii.push(R);
  }
  sweep(points,radii,forked?6:5,col);
  if(forked)aside(floor(reach*1e6),()=>{
    const p=points[3],side=pick([-1,1]),b=a+bend*.5+side*rnd(.5,.9),L=reach*rnd(.35,.55),q=[],R=radii[3]*.72;
    for(let j=0;j<=4;j++){
      const t=j/4,u=p[0]+L*t*cos(b-side*t*.4),v=p[2]+L*t*sin(b-side*t*.4);
      q.push([u,j?ground(u,v)+R*(.3-1.6*t*t):p[1]-R*.2,v]);
    }
    sweep(q,q.map((_,j)=>j===4?0:R*(1-.2*j)),5,col);
  });
}
// The foot of a trunk near the trail: buttress roots of uneven size on all sides. Where
// each tree stands is kept, so the undergrowth can stay low over its roots.
const treeFeet=[];
function rootFlare(x,z,r,col){
  const near=fromPath(x,z)<6.5,n=near?6+floor(rnd(0,3)):5,turn=rnd(0,TAU);
  treeFeet.push([x,z,r]);
  for(let i=0;i<n;i++){
    const reach=r*rnd(2.6,6.4);
    root(x,z,r,turn+(i+rnd(-.28,.28))*TAU/n,reach,r*rnd(.26,.46),mul(col,rnd(.8,1.12)),near&&reach>.9);
  }
}
// Bracket fungus up the side of a trunk that faces the path. centre(h) and radius(h) give
// the trunk h metres above the ground.
function brackets(x,z,centre,radius){
  const px=clamp(z,3,15),near=fromPath(x,z)<hypot(x-trail(px),z-px)-.01?[4.8,clamp(z,-4.6,3.7)]:[trail(px),px];
  const face0=atan2(near[1]-z,near[0]-x),low=rnd(.5,.85),count=3+floor(rnd(0,3));
  for(let i=0;i<count;i++){
    const h=low+i*rnd(.17,.25),a=face0+rnd(-.62,.62),out=dir(a),side=cross(Y,out),R=rnd(.075,.155)*(1-.08*i);
    const p=at(centre(h),out,radius(h)*.93-R*.34),cap=mul(tint(pick([0x6a4a34,0x7a5a3c,0x5d4a3e])),rnd(.7,1.1)),rim=mul(tint(0xc2a681),rnd(.6,.9));
    const crown=[at(p,Y,R*.25),Y,mul(cap,.5)],heel=[at(p,Y,-R*.55),[0,-1,0],mul(rim,.5)];
    const put=([q,m,c])=>V(q,m,q[0],q[2],c,CLOTH);
    let last;
    for(let k=0;k<=7;k++){
      const t=(k/7-.5)*PI*1.08,s=1+.12*sin(4*t+a)+.07*cos(7*t+i);
      const n=at(mul(out,cos(t)),side,sin(t));
      const wave=at(at(mul(out,s*cos(t)),side,s*1.18*sin(t)),Y,.16*sin(t+a)+.04*cos(5*t));
      const over=at(at(p,wave,R*.84),Y,R*.13),lip=at(at(p,wave,R),Y,-R*.02),under=at(at(p,wave,R*.86),Y,-R*.17);
      const row=[crown,[over,norm(at(n,Y,2)),cap],[lip,norm(at(n,Y,.12)),rim],
        [under,norm(at(n,Y,-2.5)),mul(rim,.88)],heel];
      if(last)for(let j=0;j<4;j++){
        if(j<3){put(last[j]);put(last[j+1]);put(row[j+1])}
        if(j>0){put(last[j]);put(row[j+1]);put(row[j])}
      }
      last=row;
    }
  }
}
// Where a trunk's lowest ring must lie to be in the ground on every side of it.
function trunkFoot(x,z,r){
  let low=ground(x,z);
  for(let i=0;i<8;i++)low=min(low,ground(x+r*cos(i*PI/4),z+r*sin(i*PI/4)));
  return [x,low-.12,z];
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
    let w=H*rnd(.28,.4);
    // A pair of crossed cards holds up only in the mist. The nearest are grown in full,
    // and farther out behind the gate, where the drive leaves the view open.
    if(fromPath(x,z)<(z>15?23:17))return aside(floor(abs(x*517+z*911)),()=>pine(x,z,H,r,1));
    for(let i of [0,1])card(pos,axis(1),mul(dir(i*1.57+.23),w),mul(green,.57),DISTANT,Y);
    return;
  }
  batch=lod?woods:solid;
  if(!lod){
    barkColumn([trunkFoot(x,z,1.7*r),axis(.019),axis(.067),axis(.24),axis(.52),axis(1)],
      [1.7*r,1.31*r,.985*r,.81*r,.62*r,.015],14,c);
    // The numbers of two old lower trunk sections and eight straight roots.
    skip(4+8*7);
    aside(floor(abs(x*517+z*911)),()=>{
      rootFlare(x,z,r,c);
      if(r>.27&&r<.29||r>.43)brackets(x,z,h=>axis(h/H),h=>r*mix(1.31,.985,clamp((h/H-.019)/.048)));
    });
  }else tube(pos,axis(.52),r*1.13,r*.62,c,BARK,6);
  if(lod)tube(axis(.52),axis(1),r*.62,.015,c,BARK,6);else skip(2);
  let base=rnd(.16,.47),count=lod?73:108,angle=rnd(0,TAU);
  const away=fromPath(x,z);
  for(let i=0;i<count;i++){
    let t=i/count,f=.104+t*.897;
    let a=angle+i*2.405+rnd(-.23,.23),d=dir(a);
    let width=min(3.65,H*.171)*pow(1-f,.686)*rnd(.68,1.31);
    let down=rnd(.091,.42)-.42*f,root=axis(f);
    // Leave room for the spread of the needles below the west eave.
    if(!lod&&x<-4.25&&z>-6.4&&z<.5&&root[1]<5&&d[0]>.32)
      width=min(width,max(.12,(-4.12-root[0])/(d[0]+.32)));
    let mid=at(root,dir(a,-down),width*.497);
    let tip=at(at(root,dir(a,-down),width),Y,width*.163);
    if(f<base){
      if(lod||rnd()<.388)continue;
      let e=lerp(root,mid,rnd(.23,1.21));
      tube(root,e,r*.167,.012,c,BARK,5,away<5&&f*H<4.3);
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
    aside(i*7919+floor(abs(x*517+z*911)),()=>bough(root,mid,tip,a,width,color,lod?(away>15?1:away>10?(f<.45?2:1):f<.45?3:f<.75?2:1):away>4?(f<.62?7:4):f<.62?9:5));
    if(!lod)batch=solid;
  }
}
// Recursive bare hardwoods. Asymmetric forks keep the trees open to the mist.
// The branches of the near trees are noted by the tree's x,z so birds can find a perch.
const perches={},lichenBends=new Map();
function deadwood(x,z,H,r,lean,lod=0,arch=false,turns=null){
  batch=lod?woods:solid;
  let p=[x,ground(x,z)-.201,z],c=mul(tint(0x4c3d33),rnd(.52,.96));
  const log=lod?null:perches[x+','+z]=[];
  // Lift the outermost tips of the east crown above the roofline. Use
  // the same continuous curve at branch junctions and at the bird perches.
  const bendTip=q=>arch?at(q,Y,1.35*(1-smooth(.4,3.42,q[0]))):q;
  let steer=null;
  function branch(root,d,L,R,depth){
    const points=[bendTip(root)],radii=[R];
    let a=root,v=d,k=depth<2?3:5,bend=rnd(-1,1),grain;
    for(let i=1;i<=k;i++){
      let end=i/k;
      v=norm(add(v,[rnd(-.253,.253),rnd(-.174,.23),rnd(-.238,.238)]));
      let b=at(a,v,L/k);
      const from=bendTip(a),to=bendTip(b);
      // Broaden the first section into a collar where a heavy limb
      // leaves the trunk. The fork and every perch stay on the axis.
      if(i===1&&depth===3&&R>.08){
        const reach=hypot(...sub(to,from));
        radii[0]=R*1.56;
        points.push(lerp(from,to,min(.72,1.94*R/reach)));
        radii.push(R*1.28);
      }
      // Two pieces and a tapered tip give the smallest sprays their silhouette.
      // Keep every fork and perch, including the ones on the skipped section.
      if(depth||i>1){
        points.push(to);radii.push(!depth&&i===k?0:R*(1-end*.71));
      }
      // Carry the first section's bark offsets all the way to the tip.
      if(i===(depth?1:2))grain=[rnd(0,9),rnd(0,9)];else skip(2);
      if(log){
        if(steer){
          lichenBends.set(from,steer(from));
          lichenBends.set(to,steer(to));
        }
        // The first bend in a fine spray is straightened in the mesh.
        // Keep the old perch for the birds and the true joint for moss.
        if(!depth&&i===2){
          let joint=lerp(points[0],to,.5);
          if(steer)joint=steer(joint);
          lichenBends.set(log.at(-1)[1],joint);
          lichenBends.set(from,joint);
        }
        log.push([from,to,R*(1-end*.71)]);
      }
      if(depth>0&&i>=2&&(i===k||rnd()<.68)){
        let angle=atan2(v[2],v[0])+(i%2?1:-1)*rnd(.77,1.846)*Math.sign(bend);
        let dir1=norm(at(v,dir(angle,rnd(-.64,.75)),rnd(.764,1.673)));
        branch(b,dir1,L*rnd(.408,.717),R*(1-end*.477)*.572,depth-1);
      }
      a=b;
    }
    sweep(steer?points.map(steer):points,radii,depth>2?7:depth<2?3:4,c,grain);
    if(depth>0)branch(a,v,L*rnd(.42,.68),R*.319,depth-1);
  }
  const trunk=[trunkFoot(x,z,r*1.63)],radii=[r*1.63];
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
      // Turn the whole fork from its root, including hanging lichen.
      if(turns&&turns[i]){
        const c=cos(turns[i]),s=sin(turns[i]);
        steer=q=>{
          const [u,v,w]=sub(q,b);
          return add(b,[u*c+w*s,v,w*c-u*s]);
        };
      }
      branch(b,d,H*rnd(.218,.416)*(1-.614*t),r*(1-.832*t)*.594,lod?2:3);
      steer=null;
    }
  }
  barkColumn(trunk,radii,lod?8:16,c);
  if(!lod){
    skip(8*3); // eight old straight roots
    aside(floor(abs(x*517+z*911)),()=>{
      rootFlare(x,z,r*1.12,c);
      if(H>12.5)brackets(x,z,h=>lerp(trunk[0],trunk[1],h*9/H),h=>mix(radii[0],radii[1],h*9/H));
    });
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
  // The west tree skirts the porch wall. Across the house the low
  // twigs miss the gutter and the higher limb passes behind the stack.
  deadwood(-4.69,3.428,11.69,.411,.15,0,false,{2:.59});
  deadwood(5.46,-2.19,12.93,.33,-.138,0,false,{2:-.1,4:-.92});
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
    face(...end,norm(at(axis,along,-pitch/.046)),mul(col,.79),END_GRAIN,.092,.11,-.048,-.063);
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
  const axis=sub(b,a),up=[sin(roll),cos(roll),0];
  const p=at(a,axis,(start?-.129:.002)/axis[2]);
  const q=at(b,axis,(end?.132:-.002)/axis[2]);
  const length=hypot(...sub(q,p)),s=rnd(0,8),t=rnd(0,8);
  // Split rails sag between posts. The top corners have worn away
  // unevenly, showing paler timber along one arris or the other.
  function section(f){
    const bow=sin(PI*f),phase=s+f*7.2;
    const mid=at(lerp(p,q,f),Y,-(.019+.014*cos(t))*bow);
    const rake=f===0&&start?.48*sin(s):f===1&&end?.5*cos(t):0;
    const top=h*.5-.011*bow*abs(sin(phase));
    const worn=.014+.009*sin(phase),heel=.012+.007*cos(t+f*8);
    const point=(x,y,tone)=>{
      const v=at(at(at(mid,up,y),X,x),axis,rake*y/axis[2]);
      return [v,x,y,mul(col,tone*(.86+.2*bow))];
    };
    return [point(-.038,-h*.5,.71),point(.038,-h*.5,.71),
      point(.038,top-worn,1.18),point(.038-worn,top,1.58),
      point(-.038+heel,top,1.29),point(-.038,top-heel,1.1)];
  }
  wornBoard(length,s,t,p[2]>16?[.5,1]:[.32+.1*sin(s),.68+.1*sin(t),1],section);
}
function railBolt(u,d){
  const p=x=>at(u,X,-d*x);
  aside(seed,()=>{
    tube(p(.025),p(.043),.032,.029,mul(rust,.68),IRON,6,true);
    tube(p(.041),p(.056),.021,.014,steel,IRON,5,true);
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
// Stepping stones let into the garden walk, set to a stride and sunk by the years.
function steppingStones(surface){
  batch=solid;
  let left=.1;
  for(let i=1;i<gardenWalk.length;i++){
    const [ax,az]=gardenWalk[i-1],[bx,bz]=gardenWalk[i],L=hypot(bx-ax,bz-az);
    for(;left<L;left+=rnd(.47,.58)){
      const t=left/L,off=rnd(-.09,.09),x=mix(ax,bx,t)-off*(bz-az)/L,z=mix(az,bz,t)+off*(bx-ax)/L;
      if(rnd()<.08)continue;
      flagstone(surface,x,z,rnd(.15,.2),rnd(.19,.27),atan2(bz-az,bx-ax)+rnd(-.3,.3),rnd(.018,.034),
        mul(tint(pick([0x767064,0x6a675f,0x7d7466])),rnd(.55,.85)),MOSS);
    }
    left-=L;
  }
}
// Beard lichen on the bare limbs over the verges. None hangs over the trail itself or
// across the moon, where it would cut the view of the cabin.
function hangLichen(){
  batch=plants;
  for(const log of Object.values(perches))for(const [a,b,r] of log){
    const roll=rnd(),d=sub(b,a),L=hypot(...d);
    if(roll>.13||r>.085||L<.1||abs(d[1])>L*.72||a[1]<2.4||a[1]>9.5)continue;
    const f=rnd(.2,.8),p=at(lerp(a,b,f),Y,-r*.4),drop=rnd(.3,.72),turn=rnd(0,TAU),c=mul(tint(0x6c7466),rnd(.34,.6));
    const path=fromPath(p[0],p[2]);
    if(moonlit(p)||path<1.7||path>6.5)continue;
    const hook=at(lerp(lichenBends.get(a)||a,lichenBends.get(b)||b,f),Y,-r*.18);
    for(let i=0;i<(drop>.36?2:1);i++){
      const u=dir(turn+i*1.4),tip=at(at(hook,Y,-drop*(1-.3*i)),u,rnd(-.05,.05));
      const width=mul(u,drop*rnd(.24,.36)),n=norm(at(dir(turn+i*1.4+PI/2),Y,.5));
      if(i||drop<.45||path>5.2){card(hook,tip,width,c,FIR,n,.8);continue}
      // The longer strands bow out and taper as they fall.
      const mid=at(lerp(hook,tip,.48),width,.27*sin(turn)),half=mul(width,.5),end=mul(width,.31);
      face(sub(hook,half),add(hook,half),add(mid,half),sub(mid,half),n,c,FIR,1,.48);
      face(sub(mid,half),add(mid,half),add(tip,end),sub(tip,end),n,c,FIR,1,.52,0,.48);
    }
  }
  lichenBends.clear();
  batch=solid;
}
// What the storm and the trees have left on the trail: roots that cross it from the banks,
// loose stones, whole boughs blown down, and leaves washed to the rims of the puddles.
function trailLitter(surface){
  batch=solid;
  const bark=mul(tint(0x514336),.86);
  // [thickness, then x, z ...]. Each root rides over the mud and dives through it by turns.
  for(const [thick,...way] of [[.062,-1.2,8.2,0,8.42,.95,8.16,1.75,7.9,2.55,7.8,3.5,7.52,4.7,7.62],
    [.041,.62,8.3,1.35,8.42,1.9,8.24,2.35,8.34],[.03,1.75,7.9,2.2,7.55,2.85,7.42,3.3,7.05],
    [.068,6.7,9.3,5.6,10.35,4.65,10.95,3.7,10.92,2.75,11.32,1.75,11.4,.7,11.95],
    [.044,4.65,10.95,4.1,11.35,3.3,11.62,2.7,12.02],[.031,2.75,11.32,2.3,10.95,1.75,10.88,1.3,10.5],
    [.05,1,13.35,2.1,13.15,3.05,13.5,4.1,13.4,5.1,13.78,6.3,13.6],[.034,3.05,13.5,3.5,13.95,4.2,14.1,4.7,14.45]]){
    const n=way.length/2,steps=(n-1)*3,points=[],radii=[],wave=rnd(0,TAU),bow=rnd(.6,.95);
    for(let i=0;i<=steps;i++){
      const t=i/steps,k=min(n-2,floor(i/3)),f=i/3-k,q=(j,o)=>way[2*clamp(j,0,n-1)+o];
      // Through every given point on a smooth curve.
      const curve=o=>{
        const a=q(k-1,o),b=q(k,o),c=q(k+1,o),d=q(k+2,o);
        return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
      };
      const x=curve(0),z=curve(1),r=i===steps?0:thick*(1-.55*t)*rnd(.88,1.12);
      points.push([x,surface(x,z)+r*(.12+bow*sin(wave+t*n*2.3)),z]);radii.push(r);
    }
    sweep(points,radii,7,mul(bark,rnd(.8,1.15)));
  }
  // Cobbles worked loose at the edges of the drive.
  for(let i=0;i<64;i++){
    const z=rnd(3.7,14.9),x=trail(z)+pick([-1,1])*pow(rnd(),.6)*1.5,r=rnd(.028,.086);
    const h=surface(x,z);
    if(h<-.03||abs(x)<1.1&&z<4.2)continue;
    boulder([x,h+r*.12,z],[r*1.3,r*.8,r],mul(tint(pick([0x675c51,0x5c5a55,0x70665a])),rnd(.5,1)),ROCK,7,3);
  }
  // Leaves come to rest where the water stands. Each drift starts at a point on a rim and
  // strings out along it, a few of its leaves still afloat.
  for(let i=0,drifts=0;i<1500&&drifts<34;i++){
    const z=rnd(3.9,14.6),x=trail(z)+rnd(-1.7,1.7),h=surface(x,z);
    if(h<.001||h>.014)continue;
    drifts++;
    // The rim runs across the slope of the ground.
    const slope=atan2(surface(x,z+.06)-surface(x,z-.06),surface(x+.06,z)-surface(x-.06,z)),u=dir(slope+PI/2),w=dir(slope);
    const L=rnd(.12,.42),count=8+floor(L*rnd(22,52));
    for(let j=0;j<count;j++){
      const a=rnd(-1,1),p=at(at([x,0,z],u,L*a),w,rnd(-.075,.05)*(1.25-abs(a))),y=surface(p[0],p[2]);
      if(y<-.05||y>.045)continue;
      const lift=rnd(.0005,.003);
      fallenLeaf(p[0],p[2],rnd(.024,.046),dir(rnd(0,TAU)),(q,o)=>max(0,surface(q,o))+lift,rnd(1.15,1.75));
    }
  }
  // Boughs torn off by the wind, needles still on them.
  for(const [x,z,a,L] of [[-.32,6.95,.7,1.15],[3.75,8.05,2.3,.95],[1.05,10.75,-.5,1.25],[5.35,12.35,2.75,1.3],[3.15,5.35,1.95,.9],[2.35,14.05,.25,1]]){
    const u=dir(a),side=dir(a+PI/2),bend=rnd(-.24,.24),points=[],col=mul(tint(0x3f4938),rnd(.75,1.1));
    for(let i=0;i<=5;i++){
      const t=i/5,q=at(at([x,0,z],u,L*t),side,L*bend*t*t);
      q[1]=surface(q[0],q[2])+.022+.05*sin(PI*t);points.push(q);
    }
    sweep(points,[.021,.019,.016,.012,.008,0],5,mul(bark,.8));
    batch=plants;
    for(let i=0;i<7;i++){
      const t=i===6?.72:.2+.11*i,s=i===6?0:i%2?1:-1,p=lerp(points[floor(t*5)],points[floor(t*5)+1],t*5%1);
      const d=norm(add(mul(u,1),mul(side,s*rnd(.6,1.2)))),l=L*(s?rnd(.26,.44)*(1.25-t*.6):.42),q=at(p,d,l);
      q[1]=surface(q[0],q[2])+.03;
      const w=mul(norm(at(cross(d,Y),Y,rnd(-.2,.2))),l*.8);
      card(at(p,Y,.012),q,w,mul(col,rnd(.8,1.2)),FIR,Y,.8);
    }
    batch=solid;
  }
}
// Small banks of shingle where the trail spills into standing water.
// The long axes of the drifts follow the contour of the mud. Leave the
// deep centre clear to reflect the lantern.
function washedGravel(surface){
  const gravel=[0x84776a,0x696467,0x9a8768,0x986a50,0x5f5e5a,0xa69887,0xbab4ac];
  for(const [x,z] of [[-.45,3.76],[1.01,4.2],[.53,4.76],[-.19,5.33],[.65,5.77],[1.68,6.11],
    [1.286,6.57],[2.37,7.12],[2,7.57],[2.29,8.76],[2.2,9.49],[2.83,9.87],[3.8,10.26]]){
    const up=norm([surface(x+.05,z)-surface(x-.05,z),0,surface(x,z+.05)-surface(x,z-.05)]);
    const along=cross(up,Y),span=rnd(.17,.49);
    for(let k=0;k<12;k++){
      const f=rnd(-1,1),o=at(at([x,0,z],along,span*f),up,rnd(-.077,.104)*(1.25-abs(f)));
      const r=rnd(.014,.039)*(1.19-.53*abs(f));
      o[1]=surface(o[0],o[2]);
      if(o[1]<-.19*r)continue;
      const n=4+k%2,a=rnd(0,TAU),h=r*rnd(.37,.67),c=mul(tint(pick(gravel)),rnd(.72,1.26));
      const peak=at(at(o,dir(a),.11*r),Y,h),edge=[],top=[];
      for(let i=0;i<n;i++){
        const d=dir(a+TAU*(i+rnd(-.17,.17))/n),p=at(o,d,r*rnd(.73,1.31));
        p[1]=surface(p[0],p[2]);
        edge.push(at(p,Y,-.21*r));
        top.push(at(lerp(o,p,rnd(.48,.73)),Y,h*rnd(.59,.94)));
      }
      const facet=(a,b,d,shade)=>{
        const m=norm(cross(sub(b,a),sub(d,a))),col=mul(c,shade);
        for(const p of [a,b,d])V(p,m,p[0],p[2],col,ROCK);
      };
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        facet(peak,top[j],top[i],1);
        facet(top[i],top[j],edge[j],.81);
        facet(top[i],edge[j],edge[i],.68);
      }
    }
  }
}
// A curled beech leaf. Its stem and two tips tuck into the rendered soil,
// while the crease catches a fine glint of light on the way up the trail.
function fallenLeaf(x,z,r,d,surface,light=1){
  r=min(r,.022+.42*r);
  const col=mul(pick([tint(0x885528),tint(0x8b642e),tint(0x4b301d),tint(0x5d472c)]),rnd(.62,1.114)*light);
  const side=cross(Y,d),curl=light>1&&r>.032;
  function contact(u,v,h){
    const p=at(at([x,0,z],d,u*r),side,v*r);
    p[1]=surface(p[0],p[2])+(curl?.0015:.003)+r*h;
    return p;
  }
  const a=contact(0,0,0),b=contact(1.68,0,.045),mid=contact(.81,0,.23);
  for(const k of [-1,1]){
    const tip=contact(.81,.48*k,0),n=norm(mul(cross(sub(b,a),sub(tip,mid)),k));
    if(curl){
      // Round out the wet leaves caught against the steps and waterline.
      // Turn one shoulder up into the light and darken the soaked stem.
      const roll=d[2]*k,lo=contact(.34,.31*k,.06),hi=contact(1.29,.36*k,.14+.1*roll);
      const rim=[[a,0,0,.5],[lo,.2,.71,.86],[tip,.5,1,1.12],[hi,.78,.8,1.15],[b,1,0,.78]];
      for(let j=1;j<rim.length;j++){
        V(mid,n,.5,.6,col,LEAF);
        for(const [p,u,v,c] of k>0?[rim[j],rim[j-1]]:[rim[j-1],rim[j]])V(p,n,u,v,mul(col,c),LEAF);
      }
      continue;
    }
    V(a,n,0,0,mul(col,.51),LEAF);V(mid,n,.5,.6,col,LEAF);V(tip,n,.5,1,col,LEAF);
    V(mid,n,.5,.6,col,LEAF);V(b,n,1,0,mul(col,.73),LEAF);V(tip,n,.5,1,col,LEAF);
  }
}
// A paving stone bedded in the soil: worn hollow on top, its shoulder rounded by feet and
// rain, the sides running down into the ground all the way round.
function flagstone(surface,x,z,w,d,angle,rise,col,mat=ROCK){
  const along=dir(angle),across=dir(angle+PI/2),n=5+floor(rnd(0,3)),h=surface(x,z),turn=rnd(0,TAU);
  const tip=[rnd(-.05,.05),rnd(-.05,.05)],edge=Array.from({length:n},(_,i)=>{
    const a=turn+(i+rnd(-.22,.22))*TAU/n,r=pow(pow(abs(cos(a)),5)+pow(abs(sin(a)),5),-.2)*rnd(.84,1.06);
    return [r*cos(a)*w,r*sin(a)*d];
  });
  const ring=(k,lift,up)=>edge.map(([u,v])=>{
    const q=at(at([x,0,z],along,u*k),across,v*k),out=norm(at(mul(along,u/w),across,v/d));
    q[1]=lift===null?surface(q[0],q[2])-.03:mix(h,surface(q[0],q[2]),.55)+lift+u*tip[0]+v*tip[1];
    return [q,norm(at(out,Y,up))];
  });
  const rings=[[[x,h+rise*.8,z],Y],ring(.92,rise,7),ring(1,rise*.62,1.1),ring(1.03,null,.12)];
  const put=(list,k)=>{for(const [q,m] of list)V(q,m,q[0]+q[1]*.6,q[2]+q[1]*.8,mul(col,k),mat)};
  for(let i=0;i<n;i++){
    const j=(i+1)%n,[c,a,b,e]=rings;
    put([c,a[j],a[i]],1);
    for(const [p,q,k] of [[a,b,.92],[b,e,.62]]){put([p[i],p[j],q[j]],k);put([p[i],q[j],q[i]],k)}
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
      const angle=rnd(-.46,.21);
      const w=rnd(.089,.157),d=rnd(.078,.129),rise=rnd(.009,.031);
      const c=mul(tint(pick([0x675c51,0x645950,0x70665a,0x55524a])),rnd(.5,.96));
      aside(floor(w*1e6)+j,()=>flagstone(surface,x,z,w*1.24,d*1.24,angle,rise+.006,c));
    }
  }
  // Fronds grow into the light from the foot of the steps and fence.
  batch=plants;
  for(const [x,z,size] of [[-1.49,2.87,.62],[1.86,2.6,.57],[-1.73,4.18,.57],[2.09,4.81,.48],
    [-.82,7.65,.76],[3.65,8.31,.58],[4.86,10.91,.7],[1.32,10.4,.64],[5.15,-.95,.44],[4.12,-3.95,.53]]){
    const root=[x,surface(x,z)-.036,z],spin=rnd(0,TAU);
    for(let j=0;j<6;j++){
      const L=size*rnd(.62,1.11),rise=rnd(.8,1.55),col=mul(tint(0x6b7746),rnd(.8,1.35));
      aside(floor(L*1e6),()=>frond(root,spin+j*2.4,L,rise,.72,col,15,true));
    }
  }
  batch=solid;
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
      // Wet and dark at the crown, paler where the rim has dried, and seldom quite level.
      const skin=mul(cap,rnd(.62,1.1));
      aside(floor(r*1e6)+j,()=>{
        const tilt=dir(rnd(0,TAU),0),lean=rnd(.05,.3),wave=rnd(0,TAU);
        turned(p,[[.1*r,-.12*r,mul(gills,.3)],[.55*r,-.07*r,mul(gills,.5)],[.95*r,-.17*r,mul(gills,.72)],[1.01*r,-.09*r,mul(skin,1.45)],
          [.93*r,.13*r,skin],[.68*r,.37*r,mul(skin,.8)],[.34*r,.55*r,mul(skin,.6)],[0,.6*r,mul(skin,.52)]],11,skin,CLOTH,(q,j,a)=>{
          const out=1+(j>1&&j<5?.05*sin(3*a+wave)+.03*sin(5*a):0),x=(q[0]-p[0])*out,z=(q[2]-p[2])*out;
          return [p[0]+x,q[1]+(x*tilt[0]+z*tilt[2])*lean,p[2]+z];
        });
      });
    }
  }
  // The same dark-red petals as the roses on the porch, carried a short
  // way down the drive. Rest each curled edge on the actual soil mesh.
  for(let i=0;i<38;i++){
    const z=rnd(3.298,6.962),x=trail(z)+pick([-1,1])*rnd(.668,1.313);
    if(surface(x,z)<.018||z<3.46&&abs(x)<1.15)continue;
    fallenPetal(x,z,rnd(0,TAU),rnd(.018,.043),(u,v)=>surface(u,v)+.002,mul(claret,rnd(1.3,2.7)));
  }
}
// The hearse left a flattened swath of weeds between its wheels.
// Keep small growth around the axles, with full-height stems farther
// out. Scaling on the spot preserves the scatter elsewhere.
function coachTrack(x,z){
  const d=max(abs(x-8.64)-.81,abs(z-12.34)-1.16);
  return .19+.81*smooth(0,.79,d);
}
// The gardener's walk, from the yard beside the steps, round the dead tree, to the frame.
const gardenWalk=[[3.05,3.35],[3.85,2.85],[4.5,2.05],[4.72,1.1],[4.8,.1],[5.15,-.75],[5.95,-1.3],[6.28,-2.05],[6.2,-2.8],[5.7,-3.45],[5.2,-3.95],[5.1,-4.6]];
function gardenWalkDistance(x,z){
  let d=9;
  if(x>2&&z<4.5)for(let i=1;i<gardenWalk.length;i++)d=min(d,segmentDistance(x,z,...gardenWalk[i-1],...gardenWalk[i]));
  return d;
}
// How tall things grow at a place, from 0 to 1: short along the walk and round the hearse, and
// small on the needles over a tree's roots, so that the foot of each trunk shows.
function growth(x,z){
  let k=coachTrack(x,z)*(.2+.8*smooth(.26,.95,gardenWalkDistance(x,z)));
  for(const [a,b,r] of treeFeet){
    const d=hypot(x-a,z-b);
    if(d<r*5.5)k*=.24+.76*smooth(r*2,r*5.5,d);
  }
  return k;
}
// Hold the surrounding herb cards below the cold-frame lid, where
// only the trained briars come up through the broken lights.
function frameClearance(x,z){
  return .21+.79*smooth(0,.73,max(abs(x-5.23)-1.19,z+5.099));
}
// The larger stones by the trail are cut and weathered; the far and the small stay plain.
function fieldstone(x,y,z,r,h){
  const width=r*rnd(.68,1.209),col=mul(tint(0x626053),rnd(.41,1.1)),near=fromPath(x,z);
  if(r<.17){lump([x,y,z],[r,h,width],col,MOSS,7,4,.198);return skip(9*4-7*3)}
  if(near>9)return lump([x,y,z],[r,h,width],col,MOSS,9,5,.198);
  skip(1+9*4); // the lump it replaces
  aside(floor(r*1e6),()=>boulder([x,y,z],[r*1.05,h*1.08,width*1.05],col,MOSS,...(r>.34&&near<6?[15,8]:[11,6])));
}
// One fern frond. The rib arches over under its own weight, and the leaflets down both sides
// of it are narrow blades that lean toward the tip and hang a little, longest a third of the
// way up and close enough to overlap. By the walks each one is folded along its middle.
function frond(root,a,L,rise,fall,col,pairs,folded){
  const u=dir(a),v=dir(a+PI/2),rib=t=>at(at(root,u,L*t*(.6+.4*t)),Y,L*t*(rise-fall*t));
  const put=(p,n,t,k)=>V(p,n,.5,t*.7,mul(col,k),GRASS);
  const joints=[root,rib(.25),rib(.5),rib(.75),rib(1)],along=[];
  for(let i=0;i<4;i++){
    const t=i/4,q=t+.25,p=joints[i],e=joints[i+1],w=L*.0085*(1.1-t),z=L*.0085*(1.1-q);
    along.push(norm(sub(e,p)));
    const low=.303+.3*t,high=.303+.3*q,l=at(p,v,-w),g=at(e,v,z);
    put(l,Y,t,low);put(at(e,v,-z),Y,q,high);put(g,Y,q,high);
    put(l,Y,t,low);put(g,Y,q,high);put(at(p,v,w),Y,t,low);
  }
  for(let i=0;i<pairs;i++){
    // Seat each pair on the straight section actually drawn. Sampling
    // the curve again left daylight under the blades of the taller ferns.
    const x=(i+.4)/pairs,t=.13+.87*x,j=floor(4*t);
    const p=lerp(joints[j],joints[j+1],4*t-j),r=along[j];
    const span=L*.31*pow(sin(PI*pow(x*.95+.03,.58)),.85),w=L*.43/pairs*(1.15-.6*x);
    for(const s of [-1,1]){
      const reach=span*rnd(.86,1.1),d=norm(at(mul(v,s),r,.3+.55*x)),hang=rnd(.08,.36);
      const tip=at(at(at(p,d,reach),Y,-reach*hang),r,reach*.12);
      const lit=.94+.62*t,n=norm(at(Y,v,s*.42));
      if(!folded){
        const lo=at(p,r,-w*.75),hi=at(p,r,w*.75);
        put(s<0?lo:hi,n,t,.4+.3*t);put(s<0?hi:lo,n,t,.36+.3*t);put(tip,n,t,lit);
        continue;
      }
      const e=at(at(p,d,reach*.4),Y,-reach*hang*.3-w*.3),lo=at(e,r,-w*.8),hi=at(e,r,w*1.15);
      const back=norm(at(n,r,-.55)),fore=norm(at(n,r,.42));
      // Share the root and the tip across the fold. The two outside
      // edges keep their separate normals and catch the moon in turn.
      const foot=.86*(.36+.3*t),end=.96*lit;
      put(p,Y,t,foot);
      if(s<0){put(tip,n,t,end);put(lo,back,t,.62*lit)}
      else{put(lo,back,t,.62*lit);put(tip,n,t,end)}
      put(p,Y,t,foot);
      if(s<0){put(hi,fore,t,.86*lit);put(tip,n,t,end)}
      else{put(tip,n,t,end);put(hi,fore,t,.86*lit)}
    }
  }
}
// A fern beside a walk, one frond in five already turned by the cold.
function fernTuft(base,size,col,folded){
  const turn=rnd(0,TAU),count=5+floor(rnd(0,2.4)),pairs=floor(9.5+size*13);
  for(let j=0;j<count;j++){
    const c=mul(rnd()<.2?lerp(col,tint(0x8a5a2c),.62):col,rnd(.72,1.2)),rise=rnd(.75,1.5);
    frond(base,turn+(j+rnd(-.3,.3))*TAU/count,size*rnd(1.05,1.75),rise,.62*rise,c,pairs,folded);
  }
}
const grassTints=[tint(0x6b6e3d),tint(0x485335),tint(0x948053),tint(0x777047)];
function brush(surface){
  seed=5977;
  // Soil litter and dry beech leaves.
  batch=solid;
  for(let i=0;i<3050;i++){
    let z=rnd(2.28,13.3),x=trail(z)+rnd(-6.58,6.58),r=rnd(.012,.098),d=road(x,z);
    if(rnd()>.18+d*.263||d<1.234&&r>.058)continue;
    let h=ground(x,z,d);if(h<0)continue;
    const n=dir(rnd(0,TAU));
    // The smallest crumbs only move the numbers on.
    if(r<.028)skip(i%4===0?13:2);
    else if(i%4===0)lump([x,surface(x,z)-r*.15,z],[r,r*rnd(.458,.896),r*.751],mul(tint(0x655441),rnd(.45,1.2)),ROCK,5,3,.194);
    else fallenLeaf(x,z,r,n,surface);
  }
  for(let i=0;i<269;i++){
    let z=rnd(-6.16,11.827),x=trail(max(3,z))+pick([-1,1])*rnd(2.127,10);
    if(abs(x)<3.88&&z<2.381||road(x,z)<2.41)continue;
    let r=rnd(.084,.637)*growth(x,z),h=r*rnd(.494,1.114);
    // Keep the same scatter, reducing only the rubble under the
    // sleepers and along the narrow walk from there to the cold frame.
    const apron=max(abs(x-4.22)-.48,abs(z+2.55)-1.15);
    const path=max(abs(x-5.02)-.221,abs(z+4.147)-.502);
    const scale=min(.04+.96*smooth(0,.56,apron),.33+.67*smooth(0,.37,path));
    r*=scale;h*=scale;
    fieldstone(x,surface(x,z)-h*.167,z,r,h);
  }
  // Clumps of bent blades with dark roots.
  batch=plants;
  for(let i=0;i<8100;i++){
    let z=rnd(-5,13.55),x=trail(z)+rnd(-10,10);
    if(z<2.289&&abs(x)<3.72)continue;
    const d=road(x,z);
    if(d<rnd(1.04,2.171)||ground(x,z,d)<.045)continue;
    let size=rnd(.073,.444)*(.975+.51*noise(x*1.49,z*1.53))*growth(x,z);
    if(z<-4.36)size*=frameClearance(x,z);
    let base=[x,surface(x,z)-.028,z],col=mul(pick(grassTints),rnd(.418,1.197));
    // Behind the cabin nothing is grown, for no walk leads there; the numbers still move on.
    const away=fromPath(x,z),behind=x>-6&&x<4&&z<-1.8;
    if(i%7===0&&behind)continue;
    if(i%7===0&&size>.16&&away<3.2)aside(i,()=>fernTuft(base,size,col,away<2.2));
    else if(i%7===0){
      for(let j=0;j<4;j++){
        let a=j*1.578+x,top=at(base,dir(a,1.43),size);
        card(base,top,mul(dir(a+1.57),size*1.5),col,HERB,norm(dir(a,1)),1.13);
      }
    }else for(let j=0;j<7;j++){
      let a=rnd(0,TAU),p=at(base,dir(a),rnd(0,.165));
      p[1]=surface(p[0],p[2])-.018;
      let L=size*rnd(.421,1.231),u=dir(a+1.571),v=norm(dir(a,1.226)),q=at(p,dir(a,rnd(.784,2.317)),L*.604),w=rnd(.004,.024);
      if(L<.07||behind)continue;
      if(away<2.2){
        // Along the walks a blade is slimmer, and bends over toward its tip.
        const k=w*.68,mid=at(lerp(p,q,.54),Y,L*.075),tip=at(at(q,dir(a),L*.13),Y,-L*.06),c=mul(col,.64);
        const l=at(p,u,-k),g=at(p,u,k),h=at(mid,u,-k*.78),j=at(mid,u,k*.78),low=mul(col,.24);
        V(l,v,0,0,low,GRASS);V(g,v,1,0,low,GRASS);V(j,v,1,.55,c,GRASS);
        V(l,v,0,0,low,GRASS);V(j,v,1,.55,c,GRASS);V(h,v,0,.55,c,GRASS);
        V(h,v,0,.55,c,GRASS);V(j,v,1,.55,c,GRASS);V(tip,Y,.5,1,col,GRASS);
        continue;
      }
      V(at(p,u,-w),v,0,0,mul(col,.221),GRASS);V(at(p,u,w),v,1,0,mul(col,.26),GRASS);V(q,Y,.5,1,col,GRASS);
    }
  }
  for(let i=0;i<558;i++){
    let z=rnd(-5.65,13.127),x=trail(z)+pick([-1,1])*rnd(2.177,11);
    if(z<2&&abs(x)<3.92)continue;
    let y=surface(x,z),c=tint(0x515436,rnd(.506,1.62)),r=rnd(.263,.749)*growth(x,z);
    if(z<-4.36)r*=frameClearance(x,z);
    // Short shoots in the shade of the log stack. Taller fans poked
    // through its back and on into the wall behind the hearth.
    if(x>3.8&&x<4.9&&z>-4.5&&z<-.6)
      r=min(r,.2+max(0,abs(x-4.12)-.47,abs(z+2.57)-1.07));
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
    let h=ground(x,z,d);if(h<0)continue;
    const n=dir(rnd(0,TAU));
    if(r<.04)skip(i%4===0?13:2);
    else if(i%4===0)lump([x,surface(x,z)-r*.15,z],[r,r*rnd(.458,.896),r*.751],mul(tint(0x655441),rnd(.45,1.2)),ROCK,5,3,.194);
    else fallenLeaf(x,z,r,n,surface);
  }
  for(let i=0;i<130;i++){
    let z=rnd(13.3,30),x=trail(z)+pick([-1,1])*rnd(2.4,11);
    if(road(x,z)<2.41)continue;
    let r=rnd(.084,.637)*growth(x,z),h=r*rnd(.494,1.114);
    fieldstone(x,surface(x,z)-h*.167,z,r,h);
  }
  batch=plants;
  for(let i=0;i<4200;i++){
    let z=rnd(13.55,30),x=trail(z)+rnd(-10,10);
    const d=road(x,z);
    if(d<rnd(1.04,2.171))continue;
    let h=ground(x,z,d);if(h<.045)continue;
    let size=rnd(.073,.444)*(.975+.51*noise(x*1.49,z*1.53))*growth(x,z);
    let base=[x,h-.028,z],col=mul(pick(grassTints),rnd(.418,1.197));
    for(let j=0;j<7;j++){
      let a=rnd(0,TAU),p=at(base,dir(a),rnd(0,.165));
      p[1]=surface(p[0],p[2])-.018;
      let L=size*rnd(.421,1.231),u=dir(a+1.571),v=norm(dir(a,1.226)),q=at(p,dir(a,rnd(.784,2.317)),L*.604),w=rnd(.004,.024);
      if(L<.07)continue;
      V(at(p,u,-w),v,0,0,mul(col,.221),GRASS);V(at(p,u,w),v,1,0,mul(col,.26),GRASS);V(q,Y,.5,1,col,GRASS);
    }
  }
  for(let i=0;i<300;i++){
    let z=rnd(13.2,30),x=trail(z)+pick([-1,1])*rnd(2.4,11);
    let y=surface(x,z),c=tint(0x515436,rnd(.506,1.62)),r=rnd(.263,.749)*growth(x,z);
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
  // Recess the eight glass panels into the pan and the underside
  // of the hood. The corner bars otherwise stop short of the hood.
  spun([[0,0],[.074,0],[.084,.035],[.075,.062],[.109,.096],
    [.157,.106],[.157,.125],[.114,.136],[0,.136]],metal);
  spun([[.154,.109],[.162,.112],[.162,.12],[.155,.124]],edge,BRASS);
  spun([[0,.437],[.179,.437],[.203,.452],[.203,.477],[.164,.491],
    [.101,.536],[.061,.602],[.041,.607],[.04,.653],[0,.719]],metal);
  spun([[.197,.47],[.205,.476],[.204,.484],[.171,.494]],edge,BRASS);
  for(let i=0;i<8;i++){
    const a=i*PI/4,b=a+PI/4,n=dir(a+PI/8,-.17);
    const A=p(.125,.108,a),B=p(.125,.108,b),C=p(.445,.166,b),D=p(.445,.166,a);
    if(lit){
      // The flame behind each pane: hot in the middle, amber at the leads, soot at the top.
      const glass=mul([1.16,.43,.114],rnd(.55,.94)),mid=at(p(.255,.128,a+PI/8),norm(n),.001),m=norm(n);
      const soot=mul([glass[0],glass[1]*.72,glass[2]*.4],.3),low=mul([glass[0],glass[1]*.8,glass[2]*.55],.62);
      const rim=[[A,low],[B,low],[C,soot],[D,soot]];
      for(let j=0;j<4;j++)for(const [q,c] of [rim[(j+1)%4],rim[j],[mid,mul(glass,1.75)]])V(q,m,q[0]+q[2],q[1],c,GLOW);
    }else face(A,B,C,D,norm(n),tint(0x435050),GLASS,.13,.32);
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
    tube(B(.59,h),B(d<0?1.057:.816,h),.021,.019,steel,IRON,8,true);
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
    // Five rounded sepals, each lapping the next, cupped, and green at the throat.
    const col=mul(tint(ivory?0xd2bd9a:0xa34551),rnd(.6,.95)),throat=mul(lerp(col,tint(0x56612f),.6),.55);
    const rim=sepal(a,.122,.066+.012*(j%2)),middle=sepal(a,.07,.017),lift=.006*(j%3);
    for(const s of [-1,1]){
      const edge=sepal(a+s*.74,.072,.05+(s>0?lift:0)),fold=sepal(a+s*.42,.117,.071+(s>0?lift:0));
      const normal=norm(at(n,norm(sub(edge,head)),-.55)),k=s<0?.8:1;
      for(const q of [head,edge,middle,middle,edge,fold,middle,fold,rim])
        V(q,q===middle?n:normal,0,q===rim||q===fold?1:.45,q===head?throat:mul(col,q===middle?.74*k:k),LEAF);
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
  const intact=(i,j)=>j?i!==1:i!==3&&i!==4;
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
      if(!intact(i,j))continue;
      const c=mul(tint(0x709196),rnd(.41,.77));
      aside(floor(t*20+i*37)+11640,()=>{
        // Old glass, a little out of true in its putty, darker toward the back where it
        // looks into the frame and grimed along the bar that holds the rain.
        const n=norm(add(glassNormal,[rnd(-.05,.05),0,rnd(-.05,.05)])),k=rnd(.5,.9);
        const shade=[mul(c,.26*k),mul(c,.34*k),mul(c,.95*k),mul(c,.72*k)],pts=[panel(a,t),panel(b,t),panel(b,t+.5),panel(a,t+.5)];
        for(const q of [0,2,1,0,3,2])V(pts[q],n,q===1||q===2?.35:0,q>1?.49:0,shade[q],GLASS);
        // Algae creeps in from the corners of each pane.
        for(const [e,h,s,q] of [[a,t,1,1],[b,t,-1,1],[a,t+.47,1,-1],[b,t+.47,-1,-1]]){
          const reach=(b-a)*rnd(.08,.34),climb=rnd(.05,.2)*q,film=mul(tint(0x39422a),rnd(.35,.7));
          const pts=[panel(e,h,.005),panel(e+s*reach,h,.005),panel(e+s*reach*.42,h+climb*.4,.005),panel(e,h+climb,.005)];
          for(const j of s*q>0?[0,2,1,0,3,2]:[0,1,2,0,2,3])V(pts[j],glassNormal,pts[j][0],pts[j][2],film,MOSS);
        }
        const silt=rnd(.03,.065);
        face(panel(a,t+.47-silt,.003),panel(b,t+.47-silt*rnd(.4,1),.003),panel(b,t+.475,.003),panel(a,t+.475,.003),glassNormal,mul(tint(0x4a4230),rnd(.5,.8)),MOSS,.35,.05);
      });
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
  aside(11661,()=>{
    // Catch leaves on the wet glass. Where one pane is missing, use
    // its mate across the centre rail. Keep both tips off the putty.
    const glassHeight=(a,b)=>y+.504-.311*(b-z+.459)/.919;
    for(let i=0;i<17;i++){
      const u=rnd(-.98,.98),t=i%3?rnd(.79,.88):rnd(.08,.9),d=dir(rnd(0,TAU)),r=rnd(.026,.046);
      const bay=3+floor(u/.35),a=(bay-3)*.35;
      const b=intact(bay,floor(t*2))?t:1-t,row=b<.5?0:.5;
      const v=clamp(b,row+.08,row+.38);
      const p=at(panel(clamp(u,a+.064,a+.286),v),d,-.84*r);
      fallenLeaf(p[0],p[2],r,d,glassHeight,1.14);
    }
  });
  // A nested pair of clay pots beside the frame.
  const foot=[x-.61,surface(x-.61,z+.83)-.054,z+.83];
  for(let j=0;j<2;j++)
    turnedStone(at(foot,Y,j*.148),[[.112,0],[.144,.13],[.171,.247],[.188,.254],[.192,.284],[.186,.31],[.17,.316],[.156,.309],
      [.147,.246],[.093,.041],[0,.038]],16,mul(brick,1.36-j*.36),ROCK);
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
  const stone=tint(0x9b8d76),shade=tint(0x5d5447),copper=tint(0x88633a),green=tint(0x36483d,.75);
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
      // The blocks bite into one another. Set every other face back
      // to leave a visible step instead of a strip of coincident stone.
      blockAt(u,(cap+low)/2,0,.449,cap-low,i%2?.35:.379,mul(shade,rnd(.6,1.1)));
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
  // The bright ribs roll back into the casting at both edges.
  for(const [h,r,s] of [[.041,.383,.382],[.132,.315,.306],[.471,.211,.207],[.525,.202,.171]]){
    lathe(bell,[[r-.01,h-.003],[r,h],[s,h+.019],[s-.018,h+.022]],16,agedGold,BRASS);
    skip(2);
  }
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

// A solid of revolution in stone, like lathe but with the grain in metres and the profile's
// corners softened, so wide and narrow rings carry the same texture.
function turnedStone(o,profile,k,col,m=ROCK){
  const slope=j=>{const a=profile[max(0,j-1)],b=profile[min(profile.length-1,j+1)];return norm([b[1]-a[1],a[0]-b[0],0])};
  const girth=max(...profile.map(p=>p[0]))*TAU;
  let v=0;
  for(let j=1;j<profile.length;j++){
    const [r0,y0]=profile[j-1],[r1,y1]=profile[j],w=v+hypot(r1-r0,y1-y0),own=norm([y1-y0,r0-r1,0]);
    const n0=norm(lerp(own,slope(j-1),.45)),n1=norm(lerp(own,slope(j),.45));
    const corner=(i,r,y,n,t)=>{const a=i/k*TAU;V([o[0]+r*cos(a),o[1]+y,o[2]+r*sin(a)],[n[0]*cos(a),n[1],n[0]*sin(a)],girth*i/k,t,col,m)};
    for(let i=0;i<k;i++){
      if(r0){corner(i,r0,y0,n0,v);corner(i+1,r1,y1,n1,w);corner(i+1,r0,y0,n0,v)}
      if(r1){corner(i,r0,y0,n0,v);corner(i,r1,y1,n1,w);corner(i+1,r1,y1,n1,w)}
    }
    v=w;
  }
}
// A tilted armillary dial between the bare tree and the winter garden.
// The meridian faces the end of the walk. Its shadowed blue moon rides
// the polar spindle, surrounded by pierced brass instead of flat discs.
function gardenSphere(surface){
  const x=7.52,z=-3.24,base=[x,surface(x,z)-.155,z];
  const stone=mul(tint(0x958d7e),.72),bronze=tint(0xb27a44),green=tint(0x416a61);
  const point=y=>at(base,Y,y);
  // Spread the foot of the pedestal into the bank. Copper collars
  // separate the rings of pale carved limestone.
  turnedStone(base,[[.556,-.198],[.556,.3],[.538,.327],[.492,.341],[.492,.392],[.44,.412],[.372,.425],
    [.336,.47],[.321,.541],[.27,.552],[.225,.66],[.184,.83],[.158,1.061],[.196,1.1],[.281,1.135],[.298,1.19],[.36,1.2],[.372,1.214],
    [.361,1.276],[.248,1.287],[.18,1.312],[0,1.313]],20,stone,MOSS);
  for(const [y,r] of [[.54,.331],[1.134,.295],[1.27,.377]])
    tube(point(y-.014),point(y+.015),r,r,green,IRON,20,true);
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
        // Shaded round the curve, or one flat facet flares up white under the moon.
        const quad=[[a,depth],[a,-depth],[b,-depth],[a,depth],[b,-depth],[b,depth]];
        if(s<0)quad.reverse();
        for(const [t,k] of quad)V(p(t,d,k),mul(rad(t),s),r*t,k,c,m);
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
  // What is left of the circular footpath shows on the houseward side of the instrument.
  aside(11651,()=>{
    for(let i=0;i<9;i++){
      if(i===2||i===6)continue;
      const a=1.75+i*.36+rnd(-.04,.04),r=rnd(.96,1.04);
      flagstone(surface,x+r*cos(a),z+r*sin(a),rnd(.155,.19),rnd(.145,.17),a,rnd(.016,.045),mul(stone,rnd(.55,.95)),MOSS);
    }
  });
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
  const fold=(i,t)=>{
    const a=i/24;
    return p(-.457-(.032+.021*sin(a*PI*9))*t,.666-t*(.324+.136*sin(a*PI)),.598*(a-.5));
  };
  for(let i=0;i<24;i++){
    const a=fold(i,0),b=fold(i+1,0),d=fold(i,1);
    const normal=norm(cross(sub(d,a),sub(b,a))),fabric=mul(claret,1.44+.51*sin(i*PI*.375));
    for(const [y,z,c,m] of [[0,.9,fabric,BROCADE],[.9,.945,brass,CLOTH],[.945,1,fabric,BROCADE]])
      face(fold(i,y),fold(i+1,y),fold(i+1,z),fold(i,z),normal,c,m,1/24,z-y,i/24,y);
    tube(fold(i,.976),at(d,up,-rnd(.035,.073)),.008,.003,brass,CLOTH,4);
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
  const petal=(x,z)=>at(gilt(x,z),inside,.01);
  for(const d of [-1,1]){
    carvedLeaf(petal(.151*d,-.367),petal(.259*d,-.367),turn(mul(bed,.051)),.02,inside,brass);
    carvedLeaf(petal(0,-.078+.47*d),petal(0,-.078+.627*d),turn(mul(axle,.055)),.02,inside,brass);
  }
  carvedLeaf(petal(0,-.471),petal(0,-.221),turn(mul(axle,.068)),.04,inside,claret,GARNET);
}

// How many solid triangles stand before the outdoors begins, and the sheet of the ground.
let indoorsEnd=0,soil=null;
// Whether a triangle of timber, bark or stone has its back to every place it can be looked at
// from: the walks, the room, and the same places mirrored in the puddles and the looking glass.
// What it belongs to is solid, so its own near side hides it.
function facesAway(){
  const eyes=[];
  for(const y of [-2.6,3])for(const [x,z] of [[-3.4,-10.9],[3.4,-10.9],[6.8,-4.8],[6.8,3.9],[-3.4,1.7],
    ...[4,7,10,13,15.4].flatMap(z=>[[trail(z)-2,z],[trail(z)+2,z]])])eyes.push(x,y,z);
  return (a,b)=>{
    const m=a[b+11];
    if(m!==WOOD&&m!==BARK&&m!==ROCK&&m!==MOSS&&m!==SHINGLE&&m!==SOIL&&m!==END_GRAIN)return false;
    const x=a[b],y=a[b+1],z=a[b+2],ex=a[b+12]-x,ey=a[b+13]-y,ez=a[b+14]-z,fx=a[b+24]-x,fy=a[b+25]-y,fz=a[b+26]-z;
    let nx=ey*fz-ez*fy,ny=ez*fx-ex*fz,nz=ex*fy-ey*fx;
    if(nx*(a[b+3]+a[b+15]+a[b+27])+ny*(a[b+4]+a[b+16]+a[b+28])+nz*(a[b+5]+a[b+17]+a[b+29])<0){nx=-nx;ny=-ny;nz=-nz}
    const d=nx*x+ny*y+nz*z;
    for(let i=0;i<eyes.length;i+=3)if(nx*eyes[i]+ny*eyes[i+1]+nz*eyes[i+2]>d)return false;
    return true;
  };
}
// The undergrowth is scattered in no order, so any view of it would draw nearly all of it. Lay the triangles from the given vertex on down again square by square, and leave
// out what lies wholly in the ground: the undersides of the stones, the feet of posts and roots.
function layBySquares(stream,size,head,from=0){
  const all=stream.merged(),rest=all.subarray(from*12),faces=facesAway();
  const square=q=>floor(q/(3*size))+512,tiles=new Map(),tileAt=new Uint32Array(rest.length/36);
  // Count the surviving words in each square. Tile zero marks discarded triangles.
  const offsets=[0];
  for(let b=0;b<rest.length;b+=36){
    if(faces(rest,b))continue;
    let v=b;
    while(stream===solid&&v<b+36&&rest[v+1]<soil(rest[v],rest[v+2])-.015)v+=12;
    if(v===b+36)continue;
    // What is above the head lies apart from the rest, for the views that look up or down.
    const high=rest[b+1]+rest[b+13]+rest[b+25]>3*head?2**22:0;
    const key=high+zOrder(square(rest[b]+rest[b+12]+rest[b+24]),square(rest[b+2]+rest[b+14]+rest[b+26]));
    let id=tiles.get(key);
    if(!id){id=offsets.length;tiles.set(key,id);offsets.push(0)}
    offsets[id]+=36;tileAt[b/36]=id;
  }
  // Sort just the occupied squares, turn counts into write offsets, then walk
  // the triangles once in their original order. The order within each square
  // stays intact, including all the coincident edges.
  let n=from*12;
  for(const key of [...tiles.keys()].sort((a,b)=>a-b)){
    const id=tiles.get(key),count=offsets[id];offsets[id]=n;n+=count;
  }
  const sorted=new Float32Array(n);
  if(from)sorted.set(all.subarray(0,from*12));
  for(let i=0,b=0;i<tileAt.length;i++,b+=36){
    const id=tileAt[i];if(!id)continue;
    let o=offsets[id];for(let j=0;j<36;j++)sorted[o++]=rest[b+j];
    offsets[id]=o;
  }
  stream.parts=[sorted];stream.count=n/12;
}
function layOutdoors(){
  layBySquares(terrain,4,99);layBySquares(solid,3,4.5,indoorsEnd);layBySquares(plants,4,2.2);layBySquares(woods,8,3);
  soil=null; // It holds every sample of the ground.
}

function forest(){
  indoorsEnd=solid.count;
  const surface=soil=land();
  treeLine();splitRail();brush(surface);
  aside(seed,()=>{rearForest();rearFence();rearBrush(surface)});
  aside(91643,()=>trailRemains(surface));
  aside(60413,()=>trailLitter(surface));
  aside(60414,()=>washedGravel(surface));
  aside(60427,()=>steppingStones(surface));
  aside(60449,hangLichen);
  batch=solid;
  aside(81735,()=>carriageGate(surface));
  aside(72806,orchardLamps);
  aside(16715,()=>coldFrame(surface));
  aside(16902,()=>vergeBlooms(surface));
  aside(32902,()=>funeralCart(surface));
  aside(32903,()=>gardenSphere(surface));
  aside(32904,()=>passingBell(surface));
}
