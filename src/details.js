'use strict';
// Individual folded leaves with a central ridge.
function blade(p,d,long,span,c,sag){
  const v=cross(d,Y),tip=at(at(p,d,long),Y,-sag);
  const mid=at(at(p,d,long*.47),Y,.004-sag*.22);
  const axis=norm(sub(tip,p));
  for(const side of [-1,1]){
    const n=norm(at(cross(v,axis),v,side*.44));
    let a=at(at(lerp(p,mid,.47),v,side*span*.78),Y,-span*.24);
    let b=at(at(mid,v,side*span),Y,-span*.448);
    let dark=mul(c,.63);
    V(p,n,0,0,dark,LEAF);V(a,n,.24,1,c,LEAF);V(mid,n,.51,0,c,LEAF);
    V(a,n,.24,1,c,LEAF);V(b,n,.5,1,c,LEAF);V(mid,n,.51,0,c,LEAF);
    V(b,n,.5,1,c,LEAF);V(tip,n,1,0,c,LEAF);V(mid,n,.51,0,c,LEAF);
  }
}
function trailing(p,length,axis,leaves=true){
  const theta=rnd(0,6.28),c=tint(pick([0x615d31,0x44472b,0x636039,0x5f5234,0x464833]));
  const count=Math.ceil(length/.057),stem=[p];
  for(let j=0;j<count;j++){
    const f=(j+1)/count;
    const to=at(at(p,axis,f*length),dir(theta+f*3.),.069*sin(f*5.33));
    stem.push(to);skip(2); // Keep each leaf at its old node.
    if(leaves&&rnd()<.88){
      let d=dir(theta+j*2.28,rnd(-.4,.46)),l=rnd(.053,.149)*(1.-f*.663);
      let cc=mul(c,rnd(.421,1.421));
      blade(to,d,l,l*rnd(.213,.506),cc,l*.53);
    }
  }
  // The same four corners continue around every bend instead of
  // splitting open as the vine twists under the eaves.
  sweep(stem,stem.map((_,i)=>i===count?0:.0085*(1-.68*i/count)),4,tint(0x39291c),[p[0],theta]);
}
// A shallow copper channel on the porch, falling a little towards the
// downspout. The turns of the straps line up with alternate rafter tails.
function porchGutter(z,patina,copper){
  const width=3.981,steps=8,h=x=>3.342-.0026*x;
  const rim=(x,i)=>[x,h(x)-.068*sin(i*PI/steps),z-.078*cos(i*PI/steps)];
  const stations=[-width,-2.61,-1.45,-.29,.87,2.03,3.19,width];
  for(let j=1;j<stations.length;j++){
    const a=stations[j-1],b=stations[j],tone=rnd(.63,.94);
    const corner=(x,i)=>{
      const t=i/steps,n=norm([-.0026*sin(t*PI),-sin(t*PI),-.87*cos(t*PI)]);
      V(rim(x,i),n,x,.23*t,mul(lerp(patina,copper,smooth(.54,1,t)),tone),IRON);
    };
    for(let i=0;i<steps;i++){
      corner(a,i);corner(b,i);corner(b,i+1);
      corner(a,i);corner(b,i+1);corner(a,i+1);
    }
    const x=j===1?-3.77:a,elbow=[x,h(x)-.068,z+.036];
    beam([x,3.249,2.38],elbow,.018,.033,steel,IRON);
    beam(elbow,at(rim(x,steps),Z,.002),.018,.03,steel,IRON);
  }
  tube(rim(-width,steps),rim(width,steps),.012,.012,mul(copper,1.09),BRASS,6,true);
  for(const s of [-1,1])for(let i=0;i<steps;i++){
    const x=width*s;
    for(const p of [[x,h(x),z],rim(x,s<0?i:i+1),rim(x,s<0?i+1:i)])
      V(p,mul(X,s),p[2],p[1],patina,IRON);
  }
}
function creepers(){
  seed=8852;batch=solid;
  for(let [x,len] of [[-3.58,1.01],[-2.805,.521],[-2.137,.258],[1.793,.38],[3.452,1.103],[2.872,.389]]){
    for(let j=0;j<14;j++){
      let k=rnd(-.364,.364);
      // The stems start under the shakes, between the deck and its lip.
      trailing([x+k,rnd(3.28,3.31),rnd(2.36,2.39)],len*rnd(.303,1.25)*(1.-abs(k)*1.86),[rnd(-.19,.176),-1,rnd(.018,.137)],j%7!==0);
    }
  }
  for(let i=0;i<55;i++){
    let x=pick([-1,1])*rnd(.88,3.762);
    let h=7.27-abs(x)*.867;
    trailing([x,h,.659],rnd(.066,.435),[.16,-1,.134]);
  }
  for(let x of [-3.46,3.46]){
    for(let i=0;i<6;i++){
      let a=Y;
      trailing([x+rnd(-.105,.12),.764,1.964],rnd(.431,2.284),a);
    }
    for(let i=0;i<5;i++)trailing([x,1.714,1.919],rnd(.514,1.486),[-Math.sign(x),-.057,.016]);
  }
  // The downspout, in the same green copper as the gutter.
  skip(12);
  aside(21331,()=>{
    const patina=tint(0x5c8a7a,.95),copper=tint(0x9a6547,1),pipe=mul(lerp(copper,patina,.35),.8);
    const top=[3.608,3.154,2.475],bend=[3.608,2.964,2.475],head=[3.69,2.827,1.871],foot=[3.69,.414,1.871],lip=[3.727,.26,2.124];
    // Roll the elbows back to the wall and out over the ground. The
    // straight drop fits into a short soldered collar at either end.
    const elbow=(a,b,c)=>{
      const p=at(b,norm(sub(a,b)),.108),q=at(b,norm(sub(c,b)),.108);
      return roomSteps(4).map(t=>lerp(lerp(p,b,t),lerp(b,q,t),t));
    };
    roomPipe([top,...elbow(top,bend,head),...elbow(bend,head,foot),at(head,Y,-.138)],.053,pipe,IRON,10);
    roomPipe([at(foot,Y,.138),...elbow(head,foot,lip),lip],.053,mul(pipe,.85),IRON,10);
    skip(6);
    // The long drop is three lengths, each stood in the flared mouth of the one below. Lime
    // and verdigris have run down from every mouth and from the clamps.
    const wept=mul(lerp(copper,patina,.72),.85),bare=mul(copper,.7);
    const rows=[[.051,.54,pipe],[.059,.545,bare],[.059,.555,wept],[.053,.561,pipe],[.053,.62,pipe]];
    for(const [y,mouth] of [[.91,0],[1.29,1],[2.13,1],[2.496,0]]){
      rows.push([.053,y-.2,pipe],[.053,y-.034,wept]);
      if(mouth)rows.push([.0625,y-.02,wept],[.064,y+.035,bare],[.0535,y+.037,mul(pipe,.35)],[.053,y+.1,mul(pipe,.9)]);
      else rows.push([.063,y-.03,bare],[.065,y-.02,bare],[.062,y,mul(copper,.55)],[.065,y+.02,bare],[.063,y+.03,bare],[.053,y+.034,mul(pipe,.6)]);
    }
    rows.push([.053,2.677,pipe],[.059,2.682,wept],[.059,2.699,bare],[.051,2.705,pipe]);
    turned([3.69,0,1.871],rows,10,patina,IRON);
    skip(3*51); // The three former ball joints.
    // Clamps tie back to the corner post.
    for(const y of [.91,2.496]){
      box(3.58,y,1.871,.167,.041,.029,steel,IRON);
      box(3.54,y,1.871,.022,.143,.076,steel,IRON);
    }
    lathe(at(top,Y,-.04),[[.051,0],[.064,.013],[.063,.057],[.092,.102],[.094,.126],[.057,.172]],10,mul(patina,.7));
    const axis=norm(sub(lip,foot)),end=t=>at(lip,axis,t);
    tube(end(-.03),end(.009),.05,.063,mul(wept,.7),IRON,10);
    tube(end(.009),end(.014),.063,.051,bare,IRON,10);
    tube(end(.014),end(-.028),.051,.05,tar,IRON,10);
    tube(end(-.031),end(-.028),.0505,.0505,tint(0x0b0b0a),IRON,10,true);
    porchGutter(top[2],patina,copper);
  });
  aside(21330,()=>{
    // Rain has shaken petals loose from the canes around the posts.
    // Folded edges catch the lantern light against the porch boards.
    for(const side of [-1,1])for(let i=0;i<13;i++){
      const x=side*rnd(2.88,3.57),z=rnd(1.07,2.016),a=rnd(0,TAU);
      const i=Math.round(x/.167+21.5),board=(i-21.5)*.167;
      const y=(u,v)=>deckTop(i,v)+.0007;
      fallenPetal(clamp(x,board-.051,board+.051),z,a,rnd(.012,.024),y,mul(claret,rnd(.54,1.52)));
    }
  });
  aside(21332,stormLeaves);
}
// Each fallen rose petal rests along its crease. The two lobes curl
// back separately, their edges paler than the soaked base.
function fallenPetal(x,z,a,r,height,col){
  const u=dir(a),v=dir(a+PI/2);
  const p=(s,t,h)=>{
    const q=at(at([x,0,z],u,r*s),v,r*t);
    q[1]=height(q[0],q[2])+r*h;
    return q;
  };
  const heel=p(-.91,0,0),tip=p(.82,0,.084),c=mul(col,.64);
  for(const d of [-1,1]){
    const edge=[heel,p(-.11,d*.64,.19),p(.53,d*.71,.32),p(.92,d*.36,.24)];
    const n=norm(at(Y,v,-.32*d));
    for(let i=0;i<3;i++){
      const [a,b]=d>0?[edge[i],edge[i+1]]:[edge[i+1],edge[i]];
      for(const q of [tip,a,b])V(q,n,q[0],q[2],q===heel?c:col,CLOTH);
    }
  }
}
// The beech leaves at the puddle rims reappear against the stair
// rails and the boot scraper. Keep each group on one board.
function stormLeaves(){
  const drift=(x,z,count,surface)=>{
    for(let i=0;i<count;i++){
      const d=dir(rnd(0,TAU)),r=rnd(.034,.039);
      const a=x+rnd(-.025,.025)-.81*r*d[0],b=z+rnd(-.022,.022)-.81*r*d[2];
      fallenLeaf(a,b,r,d,(u,v)=>surface(v)+i*.0017,rnd(1.15,1.67));
    }
  };
  for(const [step,x,count] of [[0,-.734,3],[0,.792,1],[1,-.424,1],[2,.735,2],[3,-.69,2]])
    drift(x,3.165-.34*step,count,()=>.1665+.16*step);
  for(const [i,z,count] of [[17,.38,2],[28,.319,3],[27,.439,2],[25,1.677,1],[16,1.739,2]])
    drift((i-21.5)*.167,z,count,v=>deckTop(i,v));
}
function understory(){
  batch=plants;seed=10557;
  // Thin blades growing between the gravel and the broad-leafed plants.
  for(let i=0;i<530;i++){
    let z=rnd(2.56,11.67),x=trail(z)+pick([-1,1])*rnd(1.12,3.477);
    let h=ground(x,z);if(h<.018)continue;
    const y=soil(x,z)-.033;
    let a=rnd(0,TAU),r=rnd(.066,.391),col=mul(pick([tint(0x5b6030),tint(0x70603b),tint(0x53572d)]),rnd(.66,1.3));
    for(let j=0;j<13;j++){
      let v=a+j*2.39,p=[x,y,z],d=dir(v,rnd(.85,2.94)),w=dir(v+1.57),n=norm(dir(v,.62));
      let end=at(p,d,r*rnd(.377,.852)),mid=at(lerp(p,end,.514),Y,r*.272);
      let b=at(p,w,.006),e=at(mid,w,.0069),k=at(mid,w,-.0069);
      let base=mul(col,.183);
      V(p,n,0,0,base,GRASS);V(b,n,1,0,base,GRASS);V(e,n,1,.48,col,GRASS);
      V(p,n,0,0,base,GRASS);V(k,n,0,.48,col,GRASS);V(e,n,1,.48,col,GRASS);
      V(k,n,0,.48,col,GRASS);V(e,n,1,.48,col,GRASS);V(end,Y,.5,1,col,GRASS);
    }
  }
  batch=solid;
  for(let i=0;i<103;i++){
    let z=rnd(2.812,11.84),x=trail(z)+pick([-1,1])*rnd(.86,3.329);
    // Both ends of each snapped twig touch the rendered soil. A fresh
    // noise sample here could leave the whole branch hanging in the air.
    let a=rnd(0,6.283),d=dir(a),l=rnd(.052,.336),p=[x,soil(x,z),z];
    let mid=at(p,d,l),tip=at(mid,dir(a+.288),l*.75);
    mid[1]=soil(mid[0],mid[2])+.04*l;tip[1]=soil(tip[0],tip[2]);
    tube(p,mid,l*.043,l*.028,dark,BARK,4);
    tube(mid,tip,l*.03,0,dark,BARK,4);
    tube(mid,at(mid,dir(a-1.131,.468),l*.673),l*.022,0,dark,BARK,4);
  }
  // Dead saplings between the high canopy and the low brush.
  // None grows across a walk at the height of the face: such a branch is broken off at the fork.
  const inWay=q=>q[1]-ground(q[0],q[2])<2.2&&walkZones.some(inside=>inside(q[0],q[2]));
  function twig(p,angle,L,r,depth,gone=false){
    let phi=angle+rnd(-.41,.41);
    let b=at(p,dir(phi,rnd(.34,1.957)),L);
    gone||=inWay(b);
    // The terminal sprays taper right to a point. Each tip needs only
    // four triangles and keeps the branch seeds in exactly the same order.
    if(gone)skip(2);else tube(p,b,r,depth?r*.516:0,dark,BARK,depth>2?4:3);
    if(depth>0){
      twig(b,phi,L*rnd(.563,.84),r*.56,depth-1,gone);
      for(let d of [-1,1])twig(lerp(p,b,rnd(.467,.941)),phi+d*rnd(.53,1.766),L*rnd(.378,.853),r*.43,depth-1,gone);
    }
  }
  for(let i=0;i<45;i++){
    let x=pick([-1,1])*rnd(4.16,11.47),z=rnd(-9.41,5.964);
    // In the narrow walkable strip at the side of the house these are
    // coppiced low. Full-size branches would grow across the player's face.
    // Move stems beyond the brick base and keep the new growth out
    // of the glass. Preserve the draws for the rest of the copse.
    if(x>3.76&&x<6.82&&z>-6.84&&z<-4.27)z=-7.12+(z+5.76)*.23;
    const cut=1-.74*(1-smooth(6.87,7.6,x))*smooth(-7.95,-6.67,z)*(1-smooth(3.94,4.86,z));
    for(let k=0;k<4;k++)twig([x,ground(x,z),z],rnd(0,TAU),cut*rnd(.257,.959),
      rnd(.02,.043)*sqrt(cut),3);
  }
  // The last of the outdoors to be built.
  layOutdoors();
}

// Phase 4: the things that keep watch outside.
// Small cairns along the trail, [x, z, radius]. Walking treats each as a post.
const cairnSpots=[[-1.45,3.65,.2],[-1.15,6.94,.17],[4.95,10.38,.19]];
// Split fieldstone with broad, nearly level beds. The squeezed seams
// stay dark. Lichen has caught on the exposed shoulders of the stones.
function cairnStone(o,w,h,d,col){
  const turn=rnd(0,6),top=at(o,Y,.91*h),base=at(o,Y,-.93*h);
  const green=tint(0x757951),rim=mul(col,.49),cap=mul(col,1.24);
  let last;
  for(const [r,y,shade] of [[.69,-.91,.48],[1,-.3,.86],[.95,.44,1.16],[.67,.86,1.07]]){
    const row=[];
    for(let i=0;i<9;i++){
      const a=turn+i*TAU/9,k=r*rnd(.88,1.1);
      const p=add(o,[w*k*cos(a),h*(y+.073*sin(3*a+y)),d*k*sin(a)]);
      const moss=y>0?.44*smooth(.24,.8,noise(p[0]*23,p[2]*22)):0;
      row.push([p,lerp(mul(col,shade),green,moss)]);
    }
    const facet=(a,b,c)=>{
      const n=norm(cross(sub(b[0],a[0]),sub(c[0],a[0])));
      for(const [p,paint] of [a,b,c])V(p,n,p[0]+p[1]*.3,p[2]+p[1]*.75,paint,ROCK);
    };
    for(let i=0;i<9;i++){
      const j=(i+1)%9;
      if(last){
        facet(last[i],row[i],row[j]);facet(last[i],row[j],last[j]);
      }else facet([base,rim],row[i],row[j]);
      if(y>.8)facet([top,cap],row[j],row[i]);
    }
    last=row;
  }
}
function cairns(){
  batch=solid;
  cairnSpots.forEach(([x,z],k)=>{
    let y=ground(x,z)-.02,w=.19-k*.012;
    const stones=4+k%2;
    for(let i=0;i<stones;i++){
      const h=w*rnd(.38,.52),col=mul(pick([tint(0x6a6660),tint(0x5b5852),tint(0x74706a)]),rnd(.55,.9));
      const c=[x+rnd(-.012,.012),y+h*.92,z+rnd(-.012,.012)];
      cairnStone(c,w,h,w*rnd(.8,.95),col);
      y+=h*1.75;w*=rnd(.7,.8);
    }
    if(k===1){
      // A thin stake wedged among the stones, with notches cut into it.
      const base=[x+.05,ground(x,z)-.05,z-.03],top=[x+.08,ground(x,z)+.82,z-.05];
      beam(base,top,.028,.024,mul(tint(0x4f4034),.7));
      for(let i=0;i<4;i++){
        const p=lerp(base,top,.62+i*.07);
        box(p[0]+.012,p[1],p[2],.012,.012,.03,mul(tint(0x2b231d),.8));
      }
      aside(49826,()=>{
        // A split backing holds the brass sign between two pins,
        // rather than balancing the whole span on the narrow stake.
        const p=(u,v,d)=>add(top,[u,v-.105,d]);
        beam(p(-.177,0,.009),p(.177,0,.009),.049,.023,dark);
        for(const d of [-1,1]){
          const x=.159*d;
          tube(p(x,0,.016),p(x,0,.038),.013,.009,rust,IRON,6,true);
        }
        tube(p(0,0,.014),p(0,0,.026),.035,.027,steel,IRON,8);
      });
    }
  });
}

// Five dark birds on the bare hardwoods by the trail, as two streams: facing the trail,
// and turned toward the cabin door. Each sits on the branch nearest its spot.
const birdSpots=[
  ['-4.69,3.428',[-2.93,7.3,2.645]],['-4.69,3.428',[-4.775,8.835,3.945]],
  ['-1.934,8.05',[-1.5,5.955,10.085]],['-1.934,8.05',[-.385,6.475,11.015]],['-1.934,8.05',[-4.71,6.43,6.875]]
];
const birdLooks={trail:[1.2,4,15],door:[0,2.2,.2]};
const birdCenters=[];
for(const name of ['birds','birdsTurned']){
  actors[name]=new Actor();actors[name].castShadow=false;
}
actors.birdsTurned.drawInMain=actors.birdsTurned.drawInMirror=actors.birdsTurned.drawInRoomMirror=false;
function perchOn(tree,q){
  let best=null,dist=9;
  for(const [a,b,r] of perches[tree]||[]){
    const d=sub(b,a),t=clamp(dot(sub(q,a),d)/dot(d,d)),c=at(a,d,t),e=hypot(...sub(c,q));
    if(e<dist){dist=e;best={foot:add(c,[0,r+.012,0]),branch:norm(d),radius:r}}
  }
  return best||{foot:q,branch:X,radius:.026};
}
function bird({foot,branch,radius},look,col){
  // Local frame: f ahead (level), s to the side.
  const f=norm([look[0]-foot[0],0,look[2]-foot[2]]),s=cross(Y,f);
  const p=(x,y,z)=>add(foot,add(add(mul(s,x),mul(Y,y)),mul(f,z)));
  const body=p(0,.085,0);
  // Ease the contour from the tail coverts to the throat and crown.
  // Each section gives distance along the bird, bottom, top, half-width.
  function sweep(rows,k){
    const point=([z,low,high,r],i)=>{
      const a=TAU*i/k;
      return p(r*cos(a),mix(low,high,.5+.5*sin(a)),z);
    };
    for(let j=1;j<rows.length;j++)for(let i=0;i<k;i++){
      const a=rows[j-1],b=rows[j],q=point(a,i),r=point(a,i+1),t=point(b,i+1),w=point(b,i);
      const n=norm(cross(sub(t,q),sub(w,r)));
      if(a[3]&&b[3])face(q,r,t,w,n,col,SHADOW_FIG);
      else for(const pt of a[3]?[q,r,t]:[q,t,w])V(pt,n,0,0,col,SHADOW_FIG);
    }
  }
  sweep([[-.136,.073,.073,0],[-.091,.056,.115,.037],[-.035,.037,.149,.055],
    [.03,.033,.172,.06],[.068,.048,.208,.051],[.094,.07,.218,.047],
    [.116,.109,.212,.038],[.131,.153,.199,.026],[.138,.177,.177,0]],10);
  sweep([[.112,.176,.176,0],[.125,.151,.193,.022],[.171,.154,.176,.012],[.194,.146,.146,0]],6);
  for(const d of [-1,1]){
    // Folded flight feathers with staggered ends, and a fanned tail.
    for(let i=0;i<4;i++){
      const a=p(.041*d,.109+i*.01,.068),b=p(.067*d,.077+i*.014,-.018);
      const c=p((.048-i*.004)*d,.053+i*.004,-.116-i*.014),e=p(.046*d,.108+i*.011,-.025);
      const normal=mul(s,d);
      // Both halves fold along the shaft from shoulder to wing tip.
      for(const b2 of [b,e]){
        const edge=cross(sub(b2,a),sub(c,a));
        for(const pt of dot(edge,normal)>0?[a,b2,c]:[a,c,b2])V(pt,normal,0,0,col,SHADOW_FIG);
      }
    }
    // Keep the grip on the actual branch as the body turns. On a
    // sloping twig one straight foot used to miss the perch entirely.
    const along=dot(s,branch)<0?-1:1;
    const leg=at(foot,branch,.022*d*along);
    tube(p(.025*d,.058,-.012),leg,.009,.005,col,SHADOW_FIG,5);
    const side=norm(cross(Y,branch));
    for(const toe of [-1,1]){
      const bend=at(at(leg,side,.64*radius*toe),Y,-.009);
      const tip=at(at(leg,side,.58*radius*toe),Y,-.012-.62*radius);
      tube(leg,bend,.006,.004,col,SHADOW_FIG,4);
      tube(bend,tip,.004,.001,col,SHADOW_FIG,4);
    }
  }
  for(let j=-2;j<=2;j++){
    const a=.012*j,b=.018*j;
    const t=.014*abs(j);
    face(p(a-.011,.075,-.096),p(a+.011,.075,-.096),
      p(b+.012,.029+t,-.249+t),p(b-.012,.029+t,-.249+t),norm(at(Y,f,-.31)),col,SHADOW_FIG);
  }
  return body;
}
function birds(){
  const col=tint(0x0b0a0a);
  birdSpots.forEach(([tree,q],i)=>{
    const perch=perchOn(tree,q);
    for(const [name,look] of [['birds',birdLooks.trail],['birdsTurned',birdLooks.door]]){
      batch=actors[name].stream;
      let center;
      aside(40411+i*17,()=>{center=bird(perch,look,col)});
      if(name==='birds')birdCenters.push(center);
    }
  });
  batch=solid;
}

// The shape in the treeline across the left fence: thickened mist in a tall, narrow form,
// drawn as a translucent layer after the glass.
const presenceAt=[-13.4,0,7.4];
actors.fogPresence=new Actor();
actors.fogPresence.castShadow=false;actors.fogPresence.translucent=true;
actors.fogPresence.drawInMain=actors.fogPresence.drawInMirror=actors.fogPresence.drawInRoomMirror=false;
function fogPresence(){
  batch=actors.fogPresence.stream;
  presenceAt[1]=ground(presenceAt[0],presenceAt[2]);
  const col=tint(0x101418);
  // It stands facing the trail, a little taller and narrower than a person.
  const f=norm([-presenceAt[0]+1,0,-presenceAt[2]+6]),s=cross(Y,f);
  for(const head of [false,true])watcherForm(head,(p,n)=>{
    const q=add(presenceAt,add(add(mul(s,p[0]*.85),mul(Y,p[1]*1.24)),mul(f,p[2])));
    const N=norm(add(add(mul(s,n[0]/.85),mul(Y,n[1]/1.24)),mul(f,n[2])));
    V(q,N,p[0],p[1],col,SHADOW_FIG);
  },false);
  skip(9*(1+14*8)); // Preserve the five curls of mist around the feet.
  // A trailing hem of mist at its feet.
  for(let i=0;i<5;i++){
    const a=rnd(0,TAU),d=rnd(.1,.35);
    lump(add(presenceAt,[cos(a)*d,rnd(.05,.25),sin(a)*d]),[rnd(.25,.4),rnd(.1,.2),rnd(.25,.4)],col,SHADOW_FIG,10,6,.15);
  }
  batch=solid;
}
const presenceSamples=()=>[0,.4,.8,1.2,1.6,2,2.3].map(y=>add(presenceAt,[0,y,0]));

// Far behind the ridge: a narrow ruined spire, taller than the pines, that only the
// puddles show.
const spireAt=[1.2,0,-36];
actors.reflectionSpire=new Actor();
actors.reflectionSpire.castShadow=false;
actors.reflectionSpire.drawInMain=actors.reflectionSpire.drawInMirror=actors.reflectionSpire.drawInRoomMirror=false;
function reflectionSpire(){
  batch=actors.reflectionSpire.stream;
  spireAt[1]=ground(spireAt[0],spireAt[2]);
  const col=tint(0x15171a),o=spireAt;
  const profile=[[1.69,-.8],[1.69,1.4]];
  for(let i=0;i<=14;i++){
    const t=i/14;
    profile.push([(1.35-1.0*t)*rnd(.9,1.1),2+t*31]);
  }
  lathe(o,profile,7,col,SHADOW_FIG);
  // Project the ledges past the taper. The old squared blocks were
  // narrower than the shaft, so entirely hidden in the reflection.
  for(let i=0;i<5;i++){
    const y=6+i*5.5+rnd(-.8,.8),r=1.71-(y-2)/31;
    lathe(at(o,Y,y),[[r-.55,-.35],[r,-.05],[r,.18],[r-.55,.18]],7,col,SHADOW_FIG);
    skip(2);
  }
  // Broken arch at the top: two leaning prongs and a fallen span.
  const top=add(o,[0,33,0]);
  tube(add(top,[-.25,0,0]),add(top,[-.75,7,.1]),.3,.12,col,SHADOW_FIG,6);
  tube(add(top,[.25,0,0]),add(top,[.62,5.2,-.1]),.3,.16,col,SHADOW_FIG,6);
  tube(add(top,[-.62,6.2,.08]),add(top,[-.05,6.9,.04]),.12,.09,col,SHADOW_FIG,5);
  batch=solid;
}

// The seam in the side clearing as a thing that stands there: a narrow column of air,
// 0.18 m across and 2.6 m tall, that the veil shader draws as a faint cold hairline in thin,
// inward-curling mist. The finishing pass still bends the picture behind it. It shows only
// while the director has the seam open, and never in a reflection.
const seamRiftAt=[5.6,1.35,-4.8];
actors.seamRift=new Actor();
Object.assign(actors.seamRift,{castShadow:false,translucent:true,drawInMain:false,drawInMirror:false,drawInRoomMirror:false});
function seamRift(){
  batch=actors.seamRift.stream;
  const [x,y,z]=seamRiftAt;
  tube([x,max(y-1.3,ground(x,z)+.02),z],[x,y+1.3,z],.09,.09,[1,1,1],SEAM_RIFT,12);
  batch=solid;
}
