'use strict';
// Phase 2 of PLAN-FAR-SIDE.md: the Spire and the Stone Ring. The ruined spire glimpsed from
// the front, in the puddles and through the warped glass, stands here for real at
// farSites.spire: an octagonal tower of cut stone on a stepped podium, its needle broken off
// and two prongs of it leaning apart at the top. A spiral stair climbs inside it to a
// gallery with a parapet, a cold lamp and a cracked bell. Round it stands a ring of standing
// stones inside a low bank, two of them fallen and one snapped, with a recumbent stone
// toward the moon. Everything registers through far.js, is built from the area's own seed
// and draws no random number at load.

// Where the spire stands and its measures. The heights fill in as it is made: the ground
// under its middle (before the podium's footing is dug), the podium's top (the floor
// inside), the gallery and the broken crown.
// The stair has steps of 0.2 m, sixteen to a turn, and climbs from just past the door with
// the angle rising (degrees round the middle: 0 toward +x, 90 toward +z and the ruin).
const farSpire={
  x:farSites.spire[0],z:farSites.spire[2],ground:0,floor:0,gallery:0,crown:0,
  steps:117,rise:.2,perTurn:16,start:112.5
};
const spireTone={
  stone:tint(0x5f5c56),core:tint(0x272523),podium:tint(0x58554f),ring:tint(0x6a665e),
  lichen:tint(0x737966),iron:tint(0x252321),bronze:tint(0x2f3329),wood:tint(0x2b231d),
  rope:tint(0x4b4237),mortar:tint(0x4d4841),ice:tint(0xc6d8e6,.85),glass:tint(0xc4dcff,1.7),flame:tint(0x9cc4ff,1.5)
};
const SPIRE_T=Math.tan(PI/8);

// ---- Measuring round the spire. Face k of the octagon faces 45·k degrees; s runs along a
// face toward higher angles, and a is the apothem (the distance of a face from the middle).
function spireN(k){const t=k*PI/4;return [cos(t),0,sin(t)]}
function spireU(k){const t=k*PI/4;return [-sin(t),0,cos(t)]}
function spireFace(k,a,s,y){const t=k*PI/4,c=cos(t),n=sin(t);return [farSpire.x+a*c-s*n,y,farSpire.z+a*n+s*c]}
function spirePolar(r,deg,y){const t=deg*PI/180;return [farSpire.x+r*cos(t),y,farSpire.z+r*sin(t)]}
function spireApothem(x,z){
  const dx=x-farSpire.x,dz=z-farSpire.z;
  let m=-Infinity;
  for(let k=0;k<8;k++){const t=k*PI/4;m=max(m,dx*cos(t)+dz*sin(t))}
  return m;
}
function spireDeg(x,z){return (atan2(z-farSpire.z,x-farSpire.x)*180/PI+360)%360}
// How far out along the ray at deg the octagon of apothem a lies.
function spireReach(a,deg){const f=((deg%45)+45)%45;return a/cos(min(f,45-f)*PI/180)}
// Where (x, z) lies against face k: [s along it, apothem].
function spireOnFace(k,x,z){
  const dx=x-farSpire.x,dz=z-farSpire.z,n=spireN(k),u=spireU(k);
  return [dx*u[0]+dz*u[2],dx*n[0]+dz*n[2]];
}

// ---- Drawing helpers. A quad whose normal is turned toward a point (or away from it), a
// triangle, a prism hanging from a flat top, a slab laid on a surface and a block between
// two points. Surface coordinates run in metres.
function spireQuad(a,b,c,d,col,m,toward,away=false){
  let n=norm(cross(sub(b,a),sub(d,a)));
  if(toward&&(dot(n,sub(toward,a))<0)!==away)n=mul(n,-1);
  face(a,b,c,d,n,col,m,hypot(...sub(b,a)),hypot(...sub(d,a)),rnd(0,8),rnd(0,8));
}
function spireTri(a,b,c,n,col,m){
  // Keep both texture axes on the face. A constant height collapsed the
  // slate relief on every horizontal paving stone to a single stripe.
  const flat=abs(n[1])>.7;
  for(const p of [a,b,c])V(p,n,flat?p[0]:p[0]*n[2]-p[2]*n[0],flat?p[2]:p[1],col,m);
}
function spirePrism(top,depth,col,m=SLATE,soffit=false){
  const mid=mul(top.reduce((s,p)=>add(s,p),[0,0,0]),1/top.length),bot=top.map(p=>[p[0],p[1]-depth,p[2]]);
  for(let i=1;i<top.length-1;i++){
    // Where the inner edge is clipped to an octagon corner, two points
    // can coincide. Keep the surviving triangle with its own true normal.
    let n=cross(sub(top[i],top[0]),sub(top[i+1],top[0]));
    if(hypot(...n)<1e-9)continue;
    n=norm(n);
    if(n[1]<0)n=mul(n,-1);
    spireTri(top[0],top[i],top[i+1],n,col,m);
    if(soffit)spireTri(bot[0],bot[i+1],bot[i],mul(n,-1),mul(col,.68),m);
  }
  for(let i=0;i<top.length;i++){
    const j=(i+1)%top.length;
    if(hypot(...sub(top[j],top[i]))>1e-4)spireQuad(top[i],top[j],bot[j],bot[i],mul(col,.84),m,mid,true);
  }
}
function spireSlab(c,n,t,col,m=SLATE){
  const f=c.map(p=>at(p,n,t)),mid=mul(c.reduce((s,p)=>add(s,p),[0,0,0]),.25);
  face(f[0],f[1],f[2],f[3],n,col,m,hypot(...sub(f[1],f[0])),hypot(...sub(f[3],f[0])),rnd(0,8),rnd(0,8));
  for(let i=0;i<4;i++){const j=(i+1)%4;spireQuad(c[i],c[j],f[j],f[i],mul(col,.82),m,mid,true)}
}
function spireStone(a,b,w,h,side,col,m=SLATE){
  const axis=norm(sub(b,a));
  let across=cross(axis,side);
  if(hypot(...across)<1e-3)across=cross(axis,abs(axis[1])<.9?Y:X);
  across=norm(across);
  block(lerp(a,b,.5),sub(b,a),mul(across,w),mul(norm(cross(across,axis)),h),col,m);
}
// The parts of [s0, s1] left once the intervals in cuts are taken out.
function spireKeep(s0,s1,cuts){
  let parts=[[s0,s1]];
  for(const [a,b] of cuts)parts=parts.flatMap(([p,q])=>[[p,min(q,a)],[max(p,b),q]]).filter(([p,q])=>q-p>1e-3);
  return parts;
}
// Weathering: damp near the foot and streaks running down from the ledges.
function spireStain(col,p){
  const F=farSpire.floor,streak=smooth(.5,.78,farNoise((p[0]+p[2])*1.9,p[1]*.3));
  return mul(col,(.68+.32*smooth(F,F+2.6,p[1]))*(1-.3*streak));
}

// ---- The ground: the podium's knoll, whiter frost inside the ring, a low bank with a
// ditch inside it broken where the tracks pass, and a worn path round the podium.
function spireShape(field){
  const {x,z}=farSpire,g=farSpire.ground=field.height(x,z);
  field.flatten(x,z,7,g,5);
  field.paint(x,z,16.5,'snow',.6);
  field.paint(x,z,9,'stone',.45);
  for(let d=0;d<360;d+=4){
    const a=d*PI/180,bx=x+17.8*cos(a),bz=z+17.8*sin(a),cx=x+15.6*cos(a),cz=z+15.6*sin(a);
    if(farTrackDistance(bx,bz)>3.4)field.raise(bx,bz,2.8,.2+.14*farNoise(bx*.31,bz*.31));
    if(farTrackDistance(cx,cz)>3)field.raise(cx,cz,1.6,-.13);
  }
  const ring=[];
  for(let d=0;d<=360;d+=10)ring.push([x+7.5*cos(d*PI/180),z+7.5*sin(d*PI/180)]);
  field.path(ring,1.2);
  // The track from the ruin runs on to the podium's steps below the door; the others are
  // led in to the ring path from where they start.
  const end=farPaths.spire[farPaths.spire.length-1],foot=[x,z+6.6];
  field.path([end,[(end[0]+foot[0])/2,(end[1]+foot[1])/2],foot],1.5);
  for(const name of ['mere','village','wood']){
    const [sx,sz]=farPaths[name][0],d=spireDeg(sx,sz)*PI/180;
    if(hypot(sx-x,sz-z)>7.8)field.path([[sx,sz],[x+7.5*cos(d),z+7.5*sin(d)]],1.2);
  }
  // Last, under the podium the ground is let down half a metre, so that nothing growing on it
  // shows through the stone: a disc, and a chain of small discs out to the octagon's edge.
  const dip=g-.52,L=5.25*SPIRE_T;
  field.flatten(x,z,5,dip,.01);
  for(let k=0;k<8;k++)for(let i=-7;i<=7;i++){
    const p=spireFace(k,5.25,L*i/7,0);
    field.flatten(p[0],p[2],.45,dip,.01);
  }
}

// ---- Building it all, once the ground is shaped.
function spireBuild(){
  const S=farSpire,g=S.ground,F=S.floor=g+.9,G=S.gallery=F+S.steps*S.rise;
  S.crown=g+33;
  const ops=spireOpenings(F,G);
  spirePodium(F);
  spireTower(F,G,ops);
  aside(farSeed('spire/flyers'),()=>spireFlyers(F));
  aside(farSeed('spire/dressings'),()=>spireDressings(F,G,ops));
  aside(farSeed('spire/clock'),()=>spireDial(F));
  aside(farSeed('spire/arcade'),()=>spireArcade(F));
  aside(farSeed('spire/crescent'),()=>spireLunarPanel(F));
  spireStair(F,G,ops);
  aside(farSeed('spire/missal'),()=>spireStairTrim(F,ops));
  aside(farSeed('spire/binding'),()=>spireMissal(F));
  spireGallery(F,G);
  aside(farSeed('spire/armillary'),()=>spireArmillary(G));
  spireCrown(F,G);
  spireRing();
  spireFallen(F,G);
  spireLamps(F,G,ops);
  spireBounds(F,G);
}

// The openings in the walls: the door toward the ruin, slits along the stair where they
// clear the ledges outside, two lamp niches, the way out to the gallery and the three
// lancets of the lantern. Pointed ones have a springing height ys; the rest are square.
function spireOpenings(F,G){
  const S=farSpire,ops=[];
  ops.push({k:2,s:0,w:1.1,y0:F,ys:F+1.7,arch:true,door:true});
  ops.push({k:6,s:0,w:1,y0:G,ys:G+1.85,arch:true,door:true});
  for(const k of [0,2,4])ops.push({k,s:0,w:.62,y0:G+.95,ys:G+2.35,arch:true,grille:true});
  // A slit every ten steps, at the joint between two steps that falls on a face's middle.
  for(let j=6;j<S.steps-10;j+=10){
    const deg=S.start+22.5*(j+1),k=Math.round(deg/45)%8,tread=F+S.rise*(j+1);
    let y0=tread+.8;
    for(const band of [F+8.4,F+15.2])if(y0<band+.62&&y0+.95>band-.1)y0=band+.75;
    if(y0+.95>F+21.3)continue;
    ops.push({k,s:0,w:.16,wi:.56,y0,y1:y0+.95,y0i:y0-.24,y1i:y0+1.1,slit:true});
  }
  for(const j of [40,80]){
    const deg=S.start+22.5*(j+1),k=Math.round(deg/45)%8,y=F+S.rise*(j+1)+1.5;
    ops.push({k,s:0,w:.44,y0:y,y1:y+.62,niche:true,lamp:true});
  }
  for(const o of ops)o.top=o.arch?o.ys+.866*o.w:o.y1;
  return ops;
}

// ---- The podium: three tiers of kerb stones, an octagon each, and flagstones on top
// from the tower's foot to the kerb, and on the floor inside.
function spirePodium(F){
  const T=spireTone,cut=(a,s)=>clamp(s,-a*SPIRE_T,a*SPIRE_T);
  // Mortar bed under the open joints, including the mitred corners.
  // Narrow seams should never show a slice of the ground far below.
  const centre=[farSpire.x,F-.074,farSpire.z];
  for(let k=0;k<8;k++){
    const end=s=>spireFace(k,4.95,4.95*SPIRE_T*s,F-.074);
    spireTri(centre,end(-1),end(1),Y,T.core,SLATE);
  }
  for(const [a,top] of [[5.8,F-.6],[5.4,F-.3],[5,F]])for(let k=0;k<8;k++){
    const L=a*SPIRE_T,inner=a-.9;
    for(let s=-L;s<L-.01;){
      let l=rnd(.8,1.5);
      if(L-(s+l)<.45)l=L-s;
      const s1=min(L,s+l),heave=rnd()<.14?rnd(-.05,.03):0,tilt=heave?rnd(-.03,.03):0;
      const depth=top-(F-1.65),tone=mul(T.podium,rnd(.62,1.08));
      const corners=[spireFace(k,a,cut(a,s+.007),top+heave),spireFace(k,a,cut(a,s1-.007),top+heave+tilt),
        spireFace(k,inner,cut(inner,s1-.007),top+heave+tilt),spireFace(k,inner,cut(inner,s+.007),top+heave)];
      spirePrism(corners,depth,tone);
      aside(seed,()=>spireKerb(corners,tone,spireN(k)));
      s=s1;
    }
  }
  spirePave(F,2.6,4.1,T.podium);
  spirePave(F,.18,1.5,mul(T.podium,.8));
}
// Round the projecting lip of each tread. The worn edge follows the
// actual tilt of the block, even at the frost-heaved corners. A dark
// hollow under the drip picks out the steps against the snow.
function spireKerb([a,b],tone,out){
  const length=hypot(...sub(b,a));
  const point=(t,d,y)=>at(at(lerp(a,b,t),out,d),Y,y);
  const bevel=[[-.006,-.001],[.029,-.024],[.032,-.055],[-.008,-.073]];
  const rows=bevel.map(([d,y])=>{
    const pull=(.01+d*.44)/length;
    return [point(pull,d,y),point(1-pull,d,y)];
  });
  for(let i=1;i<rows.length;i++){
    const [p,q]=rows[i-1],[r,s]=rows[i];
    spireQuad(p,q,s,r,mul(tone,i===1?1.28:i===2?.97:.52),SLATE,at(p,out,1));
  }
  for(const side of [0,1]){
    const edge=rows.map(row=>row[side]);
    spireQuad(...edge,mul(tone,.78),SLATE,side?a:b,true);
  }
}
// Flagstones in rings between apothems a0 and a1, cut to the octagon's corners.
function spirePave(y,a0,a1,tone){
  const cut=(a,s)=>clamp(s,-a*SPIRE_T,a*SPIRE_T);
  for(let k=0;k<8;k++)for(let r=a0;r<a1-.05;){
    let w=rnd(.5,.85);
    if(a1-(r+w)<.3)w=a1-r;
    const r1=r+w,L=r1*SPIRE_T;
    for(let s=-L;s<L-.01;){
      let l=rnd(.45,1.05);
      if(L-(s+l)<.3)l=L-s;
      const s1=s+l,sink=rnd()<.1?rnd(-.05,-.015):rnd(-.012,0),lift=rnd()<.08?rnd(.01,.04):0;
      const c=[spireFace(k,r+.007,cut(r+.007,s+.007),y+sink),spireFace(k,r+.007,cut(r+.007,s1-.007),y+sink+lift),
        spireFace(k,r1-.007,cut(r1-.007,s1-.007),y+sink+lift),spireFace(k,r1-.007,cut(r1-.007,s+.007),y+sink)];
      if(hypot(...sub(c[1],c[0]))+hypot(...sub(c[2],c[3]))>.06)spirePrism(c,.12,mul(tone,rnd(.65,1.1)));
      s=s1;
    }
    r=r1;
  }
}

// ---- The tower: the plinth, three stages of ashlar with string courses between, the
// corbels under the gallery, the lantern above it and the walls of the shaft inside. Each
// wall is a dark core with the openings cut through, faced with blocks proud of it.
function spireTower(F,G,ops){
  const T=spireTone;
  const outer=[[F+.75,F+8.4,2.36],[F+8.72,F+15.2,2.26],[F+15.52,G-.25,2.16],[G,G+3.85,1.95]];
  for(const [y0,y1,a] of outer)for(let k=0;k<8;k++){
    const here=ops.filter(o=>o.k===k&&!o.niche&&o.top>y0&&o.y0<y1);
    spireCore(k,a,1,y0,y1,here.map(o=>[o.s-o.w/2,o.s+o.w/2,o.y0,o.top]),T.core);
    spireAshlar(k,a,1,y0,y1,here,T.stone);
  }
  // The shaft inside, from the floor to the vault, faced the same way.
  for(let k=0;k<8;k++){
    const here=ops.filter(o=>o.k===k);
    spireCore(k,1.5,-1,F,G+2.95,here.map(o=>{
      const w=o.wi||o.w;
      return [o.s-w/2,o.s+w/2,o.y0i??o.y0,o.slit?o.y1i:o.top];
    }),T.mortar);
    spireAshlar(k,1.5,-1,F,G+2.95,here,mul(T.stone,.92));
  }
  for(const o of ops)spireOpening(o,F,G);
  spirePlinth(F);
  spireBand(F+8.4,2.36,2.26,[1,2,3]);
  spireBand(F+15.2,2.26,2.16,[2,3]);
  for(const k of [1,2,3])spireIcicles(k,2.5,G-.27,8,1.1);
  for(const deg of [67.5,112.5,247.5,292.5])spireButtress(deg,F);
  // The vault over the lantern: a shallow octagonal cone of stone with a rib at each
  // corner, closed by a boss round the top of the newel.
  const c=[farSpire.x,G+3.65,farSpire.z],R=1.5/cos(PI/8);
  for(let k=0;k<8;k++){
    const a=spirePolar(R,k*45-22.5,G+2.95),b=spirePolar(R,k*45+22.5,G+2.95);
    spireTri(a,b,c,norm(add(mul(spireN(k),-.6),[0,-1,0])),mul(T.stone,.7),SLATE);
    tube(a,c,.07,.06,mul(T.stone,.9),SLATE,5);
  }
  lump(at(c,Y,-.06),[.26,.14,.26],mul(T.stone,.8),SLATE,8,4,.06);
}
// One flat band of wall on face k at apothem a, facing out (side 1) or in (side -1), with
// rectangular holes [s0, s1, y0, y1] through it.
function spireCore(k,a,side,y0,y1,holes,col){
  const L=a*SPIRE_T,n=mul(spireN(k),side),cuts=[-L,L];
  for(const [s0,s1,h0,h1] of holes)if(h1>y0&&h0<y1)cuts.push(clamp(s0,-L,L),clamp(s1,-L,L));
  cuts.sort((p,q)=>p-q);
  for(let i=1;i<cuts.length;i++){
    const sa=cuts[i-1],sb=cuts[i],mid=(sa+sb)/2;
    if(sb-sa<1e-4)continue;
    let spans=[[y0,y1]];
    for(const [s0,s1,h0,h1] of holes)if(mid>s0&&mid<s1)
      spans=spans.flatMap(([p,q])=>[[p,min(q,h0)],[max(p,h1),q]]).filter(([p,q])=>q-p>1e-4);
    for(const [p,q] of spans)
      face(spireFace(k,a,sa,p),spireFace(k,a,sb,p),spireFace(k,a,sb,q),spireFace(k,a,sa,q),n,col,SLATE,sb-sa,q-p,rnd(0,8),rnd(0,8));
  }
}
// Where the blocks of one course must stop short of an opening, or null.
function spireClear(o,side,c0,c1){
  if(o.niche&&side>0)return null;
  if(o.arch){
    if(c1<o.y0)return null;
    const R=o.w+(side>0?.3:.04),dy=max(c0,o.ys)-o.ys;
    if(dy>=R)return null;
    const half=side>0&&c1<=o.ys?o.w/2+.3:sqrt(R*R-dy*dy)-o.w/2;
    return half>0?[o.s-half,o.s+half]:null;
  }
  const w=side>0?o.w:(o.wi||o.w),y0=side>0?o.y0:(o.y0i??o.y0),y1=side>0?o.y1:(o.y1i??o.y1);
  if(c1<y0-.15||c0>y1+.17)return null;
  return [o.s-w/2-.03,o.s+w/2+.03];
}
// One dressed stone, w by H about origin on a wall with u along it and n out of it, standing d
// proud. A battered face with four sloping returns to the mortar; the core behind closes the
// back. rime whitens its upper shoulder at the foot of the tower. top is false where the upper
// bed is over everyone's head and never seen.
function spireBlock(origin,u,n,w,H,d,col,{spall=false,rime=false,top=true}={}){
  const s0=rnd(0,8),t0=rnd(0,8),out=dot(cross(u,Y),n)>0;
  const bevel=min(w*.2,spall?.029:.009+.01*farHash(floor(s0*97),floor(t0*59)));
  const ring=(off,e)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>
    at(at(at(origin,n,off),u,x*(w*.5-e)),Y,y*(H*.5-e)));
  const back=ring(-.003,0),front=ring(d,bevel);
  // The edge of a weathered block recedes unevenly. Vary its
  // corners in the face plane, keeping the mortar returns closed.
  const wear=spall?.055:bevel*.62;
  for(let i=0;i<4;i++){
    const r=farHash(floor((s0+i)*127),floor(t0*93));
    const dx=(i===1||i===2?-1:1)*min(w*.117,r*r*wear);
    const dy=(i<2?1:-1)*min(H*.11,(1-r)**3*wear);
    front[i]=at(at(front[i],u,dx),Y,dy);
  }
  // Darken damp bottom joints. Hoarfrost lights an occasional
  // shoulder at the base, most noticeably along the outer courses.
  const rim=rime?lerp(col,spireTone.ice,.047*max(0,t0-6.5)**2):col;
  const shade=[mul(col,.71),mul(col,.83),rim,lerp(col,rim,.54)];
  for(const i of out?[0,1,2,0,2,3]:[0,2,1,0,3,2]){
    const off=sub(front[i],origin);
    V(front[i],n,s0+dot(off,u)+w*.5,t0+off[1]+H*.5,shade[i],SLATE);
  }
  const sides=[mul(Y,-1),u,Y,mul(u,-1)];
  for(let i=0;i<4;i++){
    if(i===2&&!top)continue;
    const j=(i+1)%4,normal=norm(add(mul(sides[i],d+.003),mul(n,bevel)));
    face(front[i],front[j],back[j],back[i],normal,mul(col,i===2?1.08:.78),SLATE,i%2?H:w,d,s0,t0);
  }
}
// Courses of blocks over a band of wall, each block a little proud of the core, cut round
// the openings. Now and then one is spalled flat and darker.
function spireAshlar(k,a,side,y0,y1,ops,tone){
  const proud=side>0?.045:.028,L=a*SPIRE_T+side*(proud*SPIRE_T+.004);
  const n=mul(spireN(k),side),u=spireU(k),eye=farSpire.floor+(y0>=farSpire.gallery?farSpire.gallery-farSpire.floor:0)+1.75;
  const lay=(p,q,c0,c1)=>{
    const spall=rnd()<.05,d=spall?.018:proud+rnd(-.008,.012),at0=spireFace(k,a+side*(d-.07),(p+q)/2,(c0+c1)/2);
    const col=spireStain(mul(tone,rnd(.72,1.12)*(spall?.78:1)),at0);
    spireBlock(at(at0,n,.07-d),u,n,q-p-.01,c1-c0-.01,d,col,{spall,rime:side>0,top:side<0||c1<eye});
  };
  for(let y=y0;y1-y>.06;){
    let h=rnd(.28,.37);
    if(y1-(y+h)<.14)h=y1-y;
    const c0=y,c1=y+h,cuts=ops.map(o=>spireClear(o,side,c0,c1)).filter(Boolean);
    for(let s=-L,first=true;s<L-.01;first=false){
      let l=first?rnd(.22,.8):rnd(.42,.95);
      if(L-(s+l)<.22)l=L-s;
      const s1=min(L,s+l);
      for(const [p,q] of spireKeep(s,s1,cuts))if(q-p>.07)lay(p,q,c0,c1);
      s=s1;
    }
    // Inside, the lintel and the sill of a slit are cut to the course they lie in.
    if(side<0)aside(farSeed('spire/lintel'+k+'/'+y.toFixed(1)),()=>{
      for(const o of ops)if(o.slit&&spireClear(o,side,c0,c1)){
        const half=o.wi/2+.03;
        for(const [b0,b1] of [[max(c0,o.y1i),c1],[c0,min(c1,o.y0i)]])if(b1-b0>.05)lay(o.s-half,o.s+half,b0,b1);
      }
    });
    y=c1;
  }
}
// Centre the dial in the narrow bay between the splayed buttresses.
// Their inner cheeks are closer together at the wall than at the bezel.
const spireClock={height:5.34,depth:2.65,radius:.56};
function spireDial(F){
  const {height,depth,radius}=spireClock;
  const T=spireTone,p=spireFace(2,depth,0,F+height),brass=tint(0xb89155),stone=tint(0x827e77);
  const Q=(x,y,z)=>add(p,[x,y,z]);
  const on=(r,a,z)=>Q(r*sin(a),r*cos(a),z);
  tube(Q(0,0,-.31),Q(0,0,-.01),.48,.532,T.core,SLATE,24,true);
  // Only the round part of the cabin's clock painting.
  const ivory=tint(0xe1d6bb);
  for(let j=0;j<36;j++){
    const a=j*TAU/36,b=(j+1)*TAU/36;
    V(p,Z,.75,.25,ivory,PAPER);
    for(const f of [b,a])V(on(.459,f,0),Z,.75+.226*sin(f),.25-.226*cos(f),ivory,PAPER);
    if(j%3)continue;
    const a0=a+.009,a1=a+PI/6-.009;
    const arc=[on(.458,a0,-.025),on(.458,a1,-.025),on(radius,a1,-.025),on(radius,a0,-.025)];
    spireSlab(arc,Z,rnd(.05,.062),mul(stone,rnd(.65,1.1)));
    const pin=on(.493,(a0+a1)*.5,.021);
    tube(pin,at(pin,Z,.042),.028,.012,brass,BRASS,6,true);
  }
  for(const [r,z] of [[.447,.017],[.537,.034]]){
    const points=Array.from({length:37},(_,j)=>on(r,j*TAU/36,z));
    wire(points,.013,brass,BRASS,5);
  }
  for(const [a,L,z] of [[-1.05,.28,.028],[1.08,.394,.049]]){
    beam(on(-.092,a,z),on(L,a,z),.015,.025,T.iron,IRON,Z);
    const c=on(L*.76,a,z);
    const fin=at(c,[cos(a),sin(-a),0],.034);
    spireSlab([on(L*.51,a,z),fin,on(L,a,z),at(c,sub(c,fin),1)],Z,.008,T.iron,IRON);
  }
  tube(p,Q(0,0,.079),.048,.036,brass,BRASS,10,true);
  // Fracture in the porcelain, forked where it hits the hour ring.
  for(const line of [[[.19,-.72],[.14,-.54],[.02,-.39],[.048,-.29],[-.15,-.18]],
    [[.14,-.54],[.21,-.47],[.37,-.45],[.56,-.49]]])
    wire(line.map(([x,y])=>Q(x*.59,y*.59,.004)),.005,T.core,IRON,3);
  // A hood with a broken trefoil at its peak.
  for(const side of [-1,1]){
    const points=Array.from({length:12},(_,i)=>Q(side*.601*(1-(i/11)**2),i*.082,-.062));
    farMoulding(points,.036,stone,SLATE,6);
    tube(points.at(-1),Q(side*.14,.98,-.062),.047,.027,T.stone,SLATE,6,true);
    tube(points[0],at(points[0],Y,-.16),.051,.013,stone,SLATE,7);
    spireStandard(F,side);
  }
  lathe(Q(0,.869,-.062),[[.075,0],[.056,.094],[.08,.126],[.022,.216],[0,.33]],6,T.stone,SLATE);
  // A projecting hood needs a return to the masonry. Carry its point
  // through the lower corbel, leaving open air above the lamp.
  aside(farSeed('spire/dial-trim'),()=>{
    for(const side of [-1,1]){
      const a=Q(side*.597,0,-.062);
      spireStone(a,Q(side*.517,0,-.31),.071,.076,Y,stone);
      const joint=Q(side*.271,-.551,-.104);
      wire([Q(side*.38,-.349,-.104),joint,Q(0,-.746,-.104)],.035,stone,SLATE,6);
      tube(at(joint,Z,-.041),at(joint,Z,.041),.045,.046,brass,BRASS,8,true);
    }
    spireStone(Q(0,.895,-.062),Q(0,.895,-.31),.103,.091,Y,stone);
    spireStone(Q(0,-.714,-.104),Q(0,-.714,-.31),.11,.088,Y,stone);
    lathe(Q(0,-.939,-.104),[[0,0],[.061,.112],[.046,.156],[.086,.187],[.07,.236]],8,brass,BRASS);
  });
  spireSanctuaryLamp(F);
}
function spireSanctuaryLamp(F){
  // A sanctuary lamp in a bronze cradle, cantilevered over the arch.
  const T=spireTone,brass=tint(0xb89155),wick=spireFace(2,3.155,0,F+3.33);
  beam(spireFace(2,2.355,0,F+3.22),at(wick,Y,-.11),.062,.086,T.iron,IRON);
  for(const s of [-1,1]){
    beam(spireFace(2,2.355,-s*.44,F+3.5),at(wick,Y,-.1),.041,.04,T.iron,IRON);
    const foot=spireFace(2,2.385,-s*.44,F+3.5);
    tube(foot,at(foot,Z,.08),.094,.068,brass,BRASS,6,true);
  }
  lathe(at(wick,Y,-.21),[[0,0],[.065,.04],[.048,.094],[.096,.11],[.149,.18],[.139,.208],[0,.202]],8,brass,BRASS);
  // The six ribs pass through both lips. The warm glass darkens to
  // honey where it disappears into the cup and the vented hood.
  const globe=[tint(0xc0541c),tint(0xffce82,2.1),tint(0xffb45c,1.54),tint(0xa84513)];
  weatheredTurn(wick,[[.056,-.016],[.089,.058],[.079,.13],[.039,.21]],12,j=>globe[j],LAMP);
  lathe(wick,[[.038,.201],[.119,.204],[.082,.244],[.047,.257],[.036,.324],[0,.343]],12,T.iron,IRON);
  for(let i=0;i<6;i++)tube(at(at(wick,Y,-.014),dir(i*PI/3),.123),at(at(wick,Y,.217),dir(i*PI/3),.103),.009,.009,T.iron,IRON,4);
  lathe(wick,[[.113,.202],[.121,.206],[.109,.216]],12,brass,BRASS);
  lathe(wick,[[.043,.291],[.058,.304],[.036,.327],[.022,.357],[0,.396]],8,brass,BRASS);
  farLight(at(wick,Y,.09),[3.3,1.48,.57],5.7);
}

// Torn funeral standards drape over the two northern buttresses. Model
// the heavy folds in stone-relative coordinates, including the sloped cap.
function spireStandard(F,side){
  const a=PI/2+side*PI/8,n=dir(a),u=dir(a+PI/2),brass=tint(0xa07a42);
  const base=[farSpire.x,F,farSpire.z],P=(x,y,r)=>at(at(at(base,n,r),u,x),Y,y);
  const bar=5.93,reach=2.36/cos(PI/8)-.37*SPIRE_T-.03;
  tube(P(-.56,bar,3.555),P(.56,bar,3.555),.034,.034,spireTone.iron,IRON,7,true);
  for(const s of [-1,1]){
    tube(P(s*.27,bar,3.32),P(s*.27,bar,3.555),.031,.032,brass,BRASS,5);
    tube(P(s*.54,bar,3.555),P(s*.68,bar,3.555),.067,.002,brass,BRASS,6,true);
  }
  const cloth=tint(0x74132b),N=12,rows=[bar,5.7,4.7,3.72,3.51,3.29,3.1,2.66,2.22];
  let prev;
  const ends=Array.from({length:N+1},(_,i)=>side>0?rnd(1.14,1.5)+.63*sin(i*PI/N):rnd(.86,1.34)+.46*sin(i*PI/N));
  for(let j=0;j<=rows.length;j++){
    const row=ends.map((end,i)=>{
      const y=rows[j]??end,t=i/N,x=(t-.5)*.64+.026*sin(2*y)*side;
      const r=reach+1.05+.45*smooth(3.53,3.12,y);
      return P(x,y,j===0?3.555:r+.113+.046*sin(t*TAU*3+.5*y)+.062*exp(-((y-3.42)**2)*19));
    });
    if(prev)for(let i=0;i<N;i++){
      // Weave the remaining gold thread into the cloth itself. Follow
      // each fold through the corners where the two bands cross.
      const vertical=(i===1||i===10)&&j!==7;
      const horizontal=j===1||j===8&&i!==4&&i!==9;
      const xs=vertical?[0,i===1?.21:.79,1]:[0,1],ys=horizontal?[0,.075,1]:[0,1];
      const col=mul(cloth,.8+.23*sin(i*1.7+j*.39));
      const point=(x,y)=>lerp(lerp(prev[i],prev[i+1],x),lerp(row[i],row[i+1],x),y);
      for(let h=1;h<ys.length;h++)for(let k=1;k<xs.length;k++){
        const x=xs[k-1],xx=xs[k],y=ys[h-1],yy=ys[h];
        const a=point(x,y),b=point(xx,y),c=point(xx,yy),e=point(x,yy);
        const n=norm(cross(sub(b,a),sub(e,a)));
        const gold=(horizontal&&h===1)||(vertical&&k===(i===1?1:2));
        for(const [p,t] of [[a,x],[c,xx],[e,x],[a,x],[b,xx],[c,xx]])
          V(p,n,(i+t)/N,(bar+F-p[1])/(bar-mix(ends[i],ends[i+1],t)),gold?brass:col,gold?BRASS:BROCADE);
      }
    }
    prev=row;
  }
}

// Three blind windows between the arrow slits. The dark glass sits on
// the exterior of the shaft. Nothing breaks through into the stair.
function spireArcade(F){
  const T=spireTone,trim=tint(0x867d70),brass=tint(0x957143),glass=tint(0x416079);
  for(const k of [0,2,4]){
    // The west wall has a real slit at 15.95–16.90. Shorten that
    // bay between the lintel above it and the gallery's corbels.
    const sill=k===4?16.842:15.52,scale=k===4?.788:1;
    const n=spireN(k),u=spireU(k),P=(x,y,h=.1)=>spireFace(k,2.16+h,x,F+sill+y*scale);
    const line=(pts,r,col)=>farMoulding(pts.map(([x,y,h])=>P(x,y,h)),r,col);
    // Let each course into the masonry. Sharing one back plane left
    // the sill and the thin panel intersecting in the joints.
    const bar=(x,y,w,h,d,col)=>{
      const front=d+.04,back=-d*.1;
      block(P(x,y,(front+back)/2),mul(u,w),mul(Y,h*scale),mul(n,front-back),col,SLATE);
    };
    bar(0,.5,1.64,.19,.28,T.stone);
    bar(0,.64,1.55,.084,.22,trim);
    bar(0,2.39,1.36,3.44,.042,T.core);
    spireTri(P(-.68,4.11,.082),P(0,5.31,.082),P(.68,4.11,.082),n,T.core,SLATE);
    for(const side of [-1,1]){
      const x=side*.305,outer=side*.721;
      // Leaded panes split into narrow lozenges. Several are dark or lost.
      for(let j=0;j<4;j++){
        const y=.72+j*.69,C=P(x,y+.338),edges=[P(x-.236,y+.338),P(x,y),P(x+.236,y+.338),P(x,y+.677)];
        const pane=mul(glass,rnd(.17,.42)*(side<0&&j===1?.08:1));
        for(let i=0;i<4;i++){
          const a=edges[i],b=edges[(i+1)%4];
          spireTri(a,b,C,n,mul(pane,rnd(.75,1.3)),LAMP);
          const corner=P(i===1||i===2?x+.236:x-.236,i>1?y+.677:y);
          spireTri(a,b,corner,n,mul(pane,.22),LAMP);
        }
        tube(P(x-.255,y,.117),P(x+.255,y,.117),.021,.021,T.iron,IRON,4);
      }
      line([[x-.259,.68],[x-.259,3.49],[x-.17,3.72],[x,3.89],[x+.17,3.72],[x+.259,3.49],[x+.259,.68]],.046,T.stone);
      spireTri(P(x-.228,3.47),P(x+.228,3.47),P(x,3.85),n,mul(glass,.28),LAMP);
      if(side<0)aside(seed,()=>line([[outer,.65,.136],[outer,4.07,.136],[outer*.77,4.68,.136],[0,5.44,.136],
        [-outer*.77,4.68,.136],[-outer,4.07,.136],[-outer,.65,.136]],.101,trim));
      skip(6); // Three lengths per side, now one continuous arch.
      bar(outer,4.03,.285,.143,.246,T.stone);
      bar(outer,.84,.243,.3,.23,T.stone);
    }
    // A six-petalled roundel and a projecting stone finial.
    const atRose=(a,r,h)=>P(r*cos(a),4.34+r*sin(a),h),ring=[];
    for(let j=0;j<=18;j++){
      const a=TAU*j/18;
      ring.push(atRose(a,.361,.145));
      if(j===18)break;
      const r=j%3===1?.331:.233;
      spireTri(P(0,4.34,.119),atRose(a,r,.119),atRose(a+TAU/18,(j+1)%3===1?.331:.233,.119),n,
        j%3===2?tint(0x4b1927):tint(0x90604a,.51),LAMP);
      if(j%3===2)tube(P(0,4.34,.149),atRose(a+PI/18,.36,.149),.028,.014,T.iron,IRON,4);
    }
    wire(ring,.047,trim,SLATE,4);
    tube(P(0,4.34,.065),P(0,4.34,.24),.091,.054,brass,BRASS,8,true);
    lathe(P(0,5.29,.128),[[.115,0],[.144,.17],[.073,.228],[.118,.291],[0,.594]],6,trim,SLATE);
  }
  // Needle pinnacles rise from stepped corbels at the corners of
  // the second string course. Two have lost their tips.
  for(let j=0;j<8;j++){
    const o=spirePolar(2.55,j*45+22.5,F+15.2),broken=j===3||j===7;
    lathe(o,[[.029,-.702],[.156,-.31],[.14,-.18],[.25,-.093],[.25,.185],[.163,.331],
      [.126,1.06],[.175,1.142],[.109,1.22],[0,broken?1.28:2.05+rnd(-.13,.251)]],5,mul(T.stone,rnd(.78,1.23)),SLATE);
  }
}

// A tarnished brass crescent above the narrow front slit. Both
// horns terminate in a single point, avoiding a thin doubled edge.
// The face catches moonlight from the same side as the hood below.
function spireLunarPanel(F){
  const T=spireTone,blue=tint(0x293137),stone=tint(0x736b62),gold=tint(0xb79255);
  const P=(x,y,d=.107)=>spireFace(2,2.26+d,-x,F+13.177+y);
  const rim=(a,r,d)=>P(sin(a)*r,cos(a)*r,d);
  tube(P(0,0,-.037),P(0,0,.095),.779,.726,stone,SLATE,20,true);
  tube(P(0,0,.082),P(0,0,.115),.646,.617,blue,SLATE,22,true);
  const s=16;
  const point=(i,k)=>{
    const f=i*PI/s;
    return P(.183-.609*sin(f)*(k===1?.329:k===2?.877:1),
      .499*cos(f),.114+(k===2?.097:0)*sin(f));
  };
  // A raised fold along the convex edge of the crescent.
  const strip=(a,b,c,col)=>{
    const normal=norm(cross(sub(b,a),sub(c,a)));
    if(normal[2]<0)spireTri(a,c,b,mul(normal,-1),col,BRASS);
    else spireTri(a,b,c,normal,col,BRASS);
  };
  for(const [a,b,shade] of [[0,2,tint(0xf4cf91)],[2,1,gold]]){
    for(let j=0;j<s;j++){
      const p=point(j,a),q=point(j,b),r=point(j+1,a),t=point(j+1,b);
      if(j>0)strip(p,q,r,shade);
      if(j<s-1)strip(r,q,t,shade);
    }
  }
  const star=(x,y,w,h,d,col)=>{
    const p=P(x,y,d+.037);
    const tips=[[0,h],[w*.24,h*.18],[w,0],[w*.24,-h*.18],
      [0,-h],[-w*.24,-h*.18],[-w,0],[-w*.24,h*.18]];
    const edge=([u,v])=>P(x+u,y+v,d);
    for(let i=0;i<8;i++)strip(p,edge(tips[i]),edge(tips[(i+1)%8]),col);
  };
  star(.277,.044,.163,.266,.114,tint(0xdac197));
  for(const side of [-1,1]){
    const x=.681*side;
    farMoulding([P(x,-1.316,.029),P(x,.553,.029),P(.464*side,.825,.029),P(0,1.367,.029)],
      .061,stone,SLATE,5);
    tube(P(x,-1.254,.032),P(x,-1.618,.032),.089,0,T.stone,SLATE,6,true);
    star(0,side*1.312,.144,.306,.073,gold);
    // Moulded sill and tall ends flanking the open slit.
    const fx=.251*side;
    const a=P(fx,-1.89,.046),b=P(fx,-2.984,.046);
    tube(a,b,.041,.047,stone,SLATE,6);
    wire([a,P(.326*side,-1.816,.038),P(0,-1.543,.038)],.039,stone,SLATE,5);
  }
  for(let j=0;j<8;j++){
    const f=j*PI/4;
    tube(rim(f,.681,.081),rim(f,.681,.126),.033,.027,gold,BRASS,5,true);
  }
}

// The plinth round the tower's foot: big stones with a sloped weathering on top, cut for
// the door.
function spirePlinth(F){
  const T=spireTone,cut=(a,s)=>clamp(s,-a*SPIRE_T,a*SPIRE_T);
  for(let k=0;k<8;k++){
    const L=2.64*SPIRE_T,parts=k===2?spireKeep(-L,L,[[-.55,.55]]):[[-L,L]];
    for(const [p,q] of parts){
      for(let s=p;s<q-.01;){
        let l=rnd(.7,1.2);
        if(q-(s+l)<.3)l=q-s;
        const s1=min(q,s+l);
        spirePrism([spireFace(k,2.64,cut(2.64,s+.006),F+.55),spireFace(k,2.64,cut(2.64,s1-.006),F+.55),
          spireFace(k,2.3,cut(2.3,s1-.006),F+.55),spireFace(k,2.3,cut(2.3,s+.006),F+.55)],.65,
          spireStain(mul(T.stone,rnd(.6,.95)),spireFace(k,2.6,s,F)));
        s=s1;
      }
      const a=spireFace(k,2.64,cut(2.64,p),F+.55),b=spireFace(k,2.64,cut(2.64,q),F+.55);
      const c=spireFace(k,2.36,cut(2.36,q),F+.76),d=spireFace(k,2.36,cut(2.36,p),F+.76);
      spireQuad(a,b,c,d,mul(T.stone,.8),SLATE,at(spireFace(k,2.5,0,F+.6),[0,1,0],1));
    }
  }
  // The plinth's cheeks in the doorway.
  for(const s of [-.55,.55])spireQuad(spireFace(2,2.36,s,F),spireFace(2,2.64,s,F),spireFace(2,2.64,s,F+.55),spireFace(2,2.36,s,F+.76),
    mul(T.stone,.7),SLATE,spireFace(2,2.5,0,F+.3));
}
// A string course between stages: a drip under it, a face and a sloped top, in three
// stones to a face. Icicles hang from it on the faces listed.
function spireBand(y,a0,a1,icy){
  const T=spireTone,a=a0+.16,cut=(r,s)=>clamp(s,-r*SPIRE_T,r*SPIRE_T);
  for(let k=0;k<8;k++){
    const L=a*SPIRE_T;
    for(let i=0;i<3;i++){
      const p=-L+2*L*i/3+.006,q=-L+2*L*(i+1)/3-.006,col=mul(T.stone,rnd(.75,1.05)),out=at(spireFace(k,a+1,0,y),Y,.4);
      const lo=[spireFace(k,a0,cut(a0,p),y),spireFace(k,a0,cut(a0,q),y),spireFace(k,a,cut(a,q),y),spireFace(k,a,cut(a,p),y)];
      spireQuad(...lo,mul(col,.6),SLATE,at(spireFace(k,a,0,y),Y,-1));
      spireQuad(spireFace(k,a,cut(a,p),y),spireFace(k,a,cut(a,q),y),spireFace(k,a,cut(a,q),y+.16),spireFace(k,a,cut(a,p),y+.16),col,SLATE,out);
      spireQuad(spireFace(k,a,cut(a,p),y+.16),spireFace(k,a,cut(a,q),y+.16),spireFace(k,a1,cut(a1,q),y+.32),spireFace(k,a1,cut(a1,p),y+.32),col,SLATE,out);
    }
    if(icy.includes(k))spireIcicles(k,a-.03,y-.01,6,.5);
  }
}
// Thin icicles under a ledge on face k.
function spireIcicles(k,a,y,count,longest){
  const L=a*SPIRE_T*.9;
  for(let i=0;i<count;i++){
    const s=rnd(-L,L),len=rnd(.08,longest)*rnd(.4,1),top=spireFace(k,a,s,y+.027);
    tube(top,at(top,[rnd(-.01,.01),-1,rnd(-.01,.01)],len),rnd(.012,.026),.002,spireTone.ice,ICE,5);
  }
}
// A buttress at the vertex deg: three stages stepping back with sloped weatherings, its
// top broken off at a different height on each.
function spireButtress(deg,F){
  const T=spireTone,d=dir(deg*PI/180),t=dir(deg*PI/180+PI/2),r0=2.36/cos(PI/8)-.37*SPIRE_T-.03;
  const top=F+rnd(7.6,10.8),stages=[[F,F+3.1,1.5,.76],[F+3.5,F+6.3,1.05,.7],[F+6.7,top,.65,.64]];
  const base=[farSpire.x,0,farSpire.z];
  aside(farSeed('spire/buttress'+deg),()=>{
    // Square lower shoes, mouldings, and thin ribs on the exposed
    // cheeks. The two front faces remain clear behind the standards.
    const p=(s,y,x)=>at(at(at(base,d,r0+s),Y,F+y),t,x);
    const edge=tint(0x746c5f),gold=tint(0x886748);
    for(const [y,w,h,len] of [[.18,.897,.396,1.55],[.414,.942,.072,1.581],[.516,.84,.132,1.54],
      [2.94,.848,.095,1.553],[3.047,.906,.092,1.598],[6.216,.784,.157,1.104]]){
      block(p(len/2,y,0),mul(d,len),mul(Y,h),mul(t,w),spireStain(edge,p(len,y,0)),SLATE);
    }
    for(const side of [-1,1]){
      const point=(s,y,h=.394)=>p(s,y,side*h),a=point(.974,1.32),b=point(.974,2.17);
      face(point(.596,.65),point(1.352,.65),point(1.352,2.17),point(.596,2.17),mul(t,side),mul(T.stone,.46),SLATE,.756,1.52);
      spireTri(point(.596,2.17),point(.974,2.724),point(1.352,2.17),mul(t,side),mul(T.stone,.46),SLATE);
      // Sweep the moulding over its point and fold each half of
      // the diamond in one length. Both turns show from the doorway.
      const half=s=>[point(.974+s*.413,.57),point(.974+s*.413,2.17),point(.974+s*.31,2.415)];
      const arch=[...half(-1),point(.974,2.755),...half(1).reverse()];
      farMoulding(arch,.06,edge);
      for(const way of [-1,1]){
        const s=.974+way*.413;
        tube(point(s,2.074),point(s,2.195),.092,.082,T.stone,SLATE,5,true);
        farMoulding([a,point(.974+way*.201,1.74,.427),b],.026,gold,BRASS,4);
      }
      tube(point(.974,1.74,.361),point(.974,1.74,.48),.107,.056,gold,BRASS,6,true);
      aside(seed,()=>{
        // A small garnet sits inside the old hexagonal setting.
        const seat=h=>point(.974,1.74,h);
        tube(seat(.476),seat(.49),.049,.044,agedGold,BRASS,6,true);
        tube(seat(.488),seat(.504),.039,.024,tint(0x9c2437),GARNET,6,true);
        for(const q of [a,b])tube(at(q,t,-side*.025),at(q,t,side*.045),.047,.024,gold,BRASS,6,true);
      });
      for(let i=0;i<6;i++){
        const s=rnd(.7,1.45),root=point(s,3.013,.428);
        tube(root,at(root,Y,-rnd(.067,.316)),rnd(.012,.024),0,T.ice,ICE,4);
      }
    }
    if(deg>180){
      const rib=(x,y)=>p(1.526,y,x);
      for(const side of [-1,1])farMoulding([rib(side*.251,.546),rib(side*.251,2.205),rib(0,2.66)],.061,edge,SLATE,5);
      tube(p(1.47,2.076,0),p(1.63,2.076,0),.166,.112,edge,SLATE,8,true);
    }
  });
  stages.forEach(([y0,y1,out,w],i)=>{
    // Recessed bedding fills the joints all the way to the back of
    // the buttress. Stop below the uneven edge of the last course.
    let head=y0;
    for(let y=y0;y<y1-.05;){
      let h=rnd(.3,.38);
      if(y1-(y+h)<.15)h=y1-y;
      // The topmost course is broken: one block left and that one short.
      const last=y+h>=y1-1e-3&&i===2,len=last?out*rnd(.35,.8):out;
      if(!last)head=y+h;
      const split=len>1.1?[0,rnd(.4,.6)*len,len]:[0,len];
      for(let j=1;j<split.length;j++){
        const c=at(at(base,d,r0+(split[j-1]+split[j])/2),Y,y+h/2);
        block(c,mul(d,split[j]-split[j-1]-.012),mul(Y,h-.012),mul(t,w),spireStain(mul(T.stone,rnd(.7,1.05)),c),SLATE);
      }
      y+=h;
    }
    aside(seed,()=>{
      const p=at(at(base,d,r0+out/2),Y,(y0+head)/2);
      block(p,mul(d,out-.036),mul(Y,head-y0+.006),mul(t,w-.036),mul(T.mortar,.63),SLATE);
    });
    if(i<2){
      // The weathering up to the next stage, frosted on its slope.
      const [ny0,,nout,nw]=stages[i+1];
      const p=(r,y,s)=>at(at(at(base,d,r0+r),Y,y),t,s);
      const a=p(out,y1,-w/2),b=p(out,y1,w/2),c=p(nout,ny0,nw/2),e=p(nout,ny0,-nw/2);
      spireQuad(a,b,c,e,mul(T.stone,.85),SLATE,at(a,add(d,Y),1));
      spireQuad(p(0,y1,-w/2),a,e,p(0,ny0,-nw/2),mul(T.stone,.7),SLATE,at(a,t,-1));
      spireQuad(p(0,y1,w/2),b,c,p(0,ny0,nw/2),mul(T.stone,.7),SLATE,at(b,t,1));
    }
  });
}
// The dressed work on the shaft: a banded roll up every corner of the two upper stages, a table
// of small arches under each string course, tall blind lancets on the faces between the
// windows, and gabled openings and spikes round the foot of the crown.
function spireDressings(F,G,ops){
  const T=spireTone,trim=tint(0x7d766a);
  for(let k=0;k<8;k++){
    const deg=k*45+22.5;
    for(const [a,y0,y1] of [[2.26,F+8.72,F+15.24],[2.16,F+15.5,F+21.8]]){
      const r=a/cos(PI/8)+.035,p=y=>spirePolar(r,deg,y),n=2;
      for(let i=0;i<n;i++)tube(p(mix(y0,y1,i/n)),p(mix(y0,y1,(i+1)/n)),.078,.078,mul(T.stone,rnd(.85,1.2)),SLATE,6);
      for(let i=1;i<=n;i++){const y=mix(y0+.05,y1-.09,i/n);lathe(p(y),[[.08,-.07],[.12,0],[.08,.05]],6,trim,SLATE)}
    }
    // The arch tables. A bay gives way where a slit's lintel needs the room.
    for(const [a,y] of [[2.36,F+8.4],[2.26,F+15.2]]){
      const L=a*SPIRE_T-.1,count=4,step=2*L/count,n=spireN(k);
      const P=(x,h,d=.05)=>spireFace(k,a+d,x,y+h),clear=x=>!ops.some(o=>o.k===k&&!o.niche&&abs(x-o.s)<.34&&o.top+.24>y-.42&&o.y0<y);
      for(let i=0;i<=count;i++){
        const x=-L+i*step;
        if(clear(x))spireStone(P(x,-.42,.0),P(x,-.2,.075),.09,.1,n,mul(trim,rnd(.8,1.1)));
        if(i===count||!clear(x+step/2))continue;
        for(const s of [-1,1])wire([P(x+step*(.5-s*.5),-.2),P(x+step*(.5-s*.36),-.08),P(x+step*.5,-.015)],.04,mul(trim,rnd(.85,1.1)),SLATE,3);
      }
    }
    if(k%2){
      const y0={1:F+17.75,3:F+15.95}[k]??F+16.2,h=2.55,o=spireFace(k,2.16+.052,0,y0),u=spireU(k),n=spireN(k);
      for(const s of [-1,1])spireBlind(at(o,u,s*.29),u,n,.4,0,h,trim,{r:.05});
      block(at(at(o,Y,-.09),n,.05),mul(u,1.3),mul(Y,.13),mul(n,.2),trim,SLATE);
      if(k!==3)spireGable(at(at(o,Y,h+.34),n,.05),u,n,1.18,.86,.07,trim,{bud:0});
    }
    // Round the foot of the crown: a gabled light on every other face, a spike on each corner.
    const c0=G+4.13;
    if(k%2===0){
      const o=spireFace(k,1.87,0,c0),u=spireU(k),n=spireN(k);
      spirePrism([[-.36,0],[.36,0],[.36,-.62],[-.36,-.62]].map(([x,d])=>at(at(at(o,u,x),n,d),Y,.78)),.82,mul(T.stone,.95));
      spireBlind(at(o,n,.002),u,n,.34,.06,.5,trim,{r:.04,caps:false});
      spireGable(at(at(o,Y,.76),n,.016),u,n,.8,1.05,.636,trim);
    }
    const q=spirePolar(1.98/cos(PI/8),deg,c0-.05),low=k===3||k===4;
    lathe(q,low?[[.13,0],[.13,.24],[.16,.29],[.09,.52],[0,.55]]:
      [[.13,0],[.13,.24],[.165,.32],[.1,.42],[.1,.72],[.145,.8],[.03,1.42],[0,1.6]],6,mul(trim,rnd(.85,1.1)),SLATE);
  }
}
// ---- Dressed work, each piece in a frame of its own: o on the wall, u along it, n out of it.
// A facet wound to agree with its normal.
function spireFacet(a,b,c,n,col,m=SLATE){
  if(dot(cross(sub(b,a),sub(c,a)),n)<0)spireTri(a,c,b,n,col,m);else spireTri(a,b,c,n,col,m);
}
// A square pier with its arrises cut off, as [half its width, height] from the foot up. Every
// ledge, set-off and moulding is one more pair in the list.
function spirePier(o,u,n,profile,col,cut=.3){
  const ring=([r,y])=>{
    const c=r*(1-cut);
    return [[r,-c],[r,c],[c,r],[-c,r],[-r,c],[-r,-c],[-c,-r],[c,-r]].map(([a,b])=>at(at(at(o,n,a),u,b),Y,y));
  };
  let last=ring(profile[0]);
  for(let j=1;j<profile.length;j++){
    const next=ring(profile[j]),mid=at(o,Y,(profile[j-1][1]+profile[j][1])/2),c=typeof col==='function'?col(j):col;
    // A flat ledge has no side to face away from, so aim those from below or above.
    const flat=abs(profile[j][1]-profile[j-1][1])<1e-4,up=profile[j][0]<profile[j-1][0]?-9:9;
    for(let i=0;i<8;i++){const e=(i+1)%8;spireQuad(last[i],last[e],next[e],next[i],c,SLATE,flat?at(mid,Y,up):mid,true)}
    last=next;
  }
}
// The same pier laid in courses, with a raked joint over each.
function spireCourses(o,u,n,w0,w1,y0,y1,shade,course=.43){
  const k=max(1,Math.round((y1-y0)/course)),out=[[w0,y0]],w=y=>mix(w0,w1,(y-y0)/(y1-y0)),tone=[0];
  for(let i=1;i<=k;i++){
    const y=i<k?mix(y0,y1,(i+rnd(-.14,.14))/k):y1,r=w(y)+rnd(-.007,.007);
    out.push([r,y-.03],[r-.024,y]);
    const c=mul(shade(y),rnd(.74,1.24));tone.push(c,mul(c,.42));
  }
  spirePier(o,u,n,out,j=>tone[j]);
}
// A gable: a steep front with a pierced lozenge, raking copings and a bud on its point.
function spireGable(o,u,n,w,h,deep,col,{bud=.1,leaves=2}={}){
  const P=(x,y,d=0)=>at(at(at(o,u,x),Y,y),n,d),mid=P(0,h*.3,-deep/2);
  // Sink the dark lozenge below a bevel cut into the front of the
  // coping. The return is visible from the gallery at a grazing angle.
  const lower=P(0,h*.12),upper=P(0,h*.6),tip=P(0,h),foot=P(0,0),stone=mul(col,.8);
  const recess=[P(0,h*.16,-.029),P(-w*.102,h*.34,-.029),P(0,h*.55,-.029),P(w*.102,h*.34,-.029)];
  for(const s of [-1,1]){
    const corner=P(s*w/2,0),side=P(s*w*.13,h*.34),inner=recess[2+s];
    spireFacet(foot,corner,lower,n,stone);
    spireFacet(lower,corner,side,n,stone);
    spireFacet(corner,tip,side,n,stone);
    spireFacet(side,tip,upper,n,stone);
    for(const [a,b,c] of [[lower,recess[0],.96],[upper,recess[2],.57]]){
      const normal=norm(cross(sub(side,a),sub(b,a)));
      const m=dot(normal,n)>0?normal:mul(normal,-1);
      spireFacet(a,b,side,m,mul(col,c));
      spireFacet(side,b,inner,m,mul(col,c));
    }
    spireFacet(recess[0],inner,recess[2],n,mul(spireTone.core,.5));
    spireQuad(P(s*w/2,0),P(0,h),P(0,h,-deep),P(s*w/2,0,-deep),mul(col,.95),SLATE,mid,true);
    const a=P(s*w*.55,-h*.05,.012),b=P(0,h+w*.03,.012);
    plumbBeam(a,b,w*.13,w*.2,col,SLATE);
    for(let i=0;i<leaves;i++)spireCrocket(lerp(a,b,(i+.9)/(leaves+.7)),norm(add(mul(u,s),mul(Y,.35))),w*.13,col);
  }
  if(bud)lathe(P(0,h+w*.03,.01),[[bud*.3,0],[bud*.8,bud],[bud*.35,bud*1.7],[0,bud*2.7]],5,col,SLATE);
}
// A stone leaf curling out from an edge.
function spireCrocket(p,out,s,col){
  const q=at(at(p,out,s),Y,s*.12);
  tube(at(p,out,-s*.3),q,s*.26,s*.36,col,SLATE,4);tube(q,at(at(q,out,s*.12),Y,s*.72),s*.36,0,col,SLATE,3);
}
// A blind lancet: a dark field between slender shafts, with a pointed head. The field stands
// clear of the proudest stones of the wall behind it.
function spireBlind(o,u,n,w,y0,ys,col,{r=.045,caps=true}={}){
  const P=(x,y,d=0)=>at(at(at(o,u,x),Y,y),n,d),F=(x,y)=>P(x,y,.012),h=w*.95,dark=mul(spireTone.core,.62),q=w/2;
  face(F(q,y0),F(-q,y0),F(-q,ys),F(q,ys),n,dark,SLATE,w,ys-y0);
  spireFacet(F(-q,ys),F(-q*.62,ys+h*.62),F(q*.62,ys+h*.62),n,dark);
  spireFacet(F(-q,ys),F(q*.62,ys+h*.62),F(q,ys),n,dark);
  spireFacet(F(-q*.62,ys+h*.62),F(0,ys+h),F(q*.62,ys+h*.62),n,dark);
  for(const s of [-1,1]){
    wire([P(s*q,y0,.01),P(s*q,ys,.01),P(s*q*.62,ys+h*.62,.012),P(-s*r*.3,ys+h+r*.4,.012)],r,col,SLATE,caps?5:4);
    if(caps)for(const [y,k] of [[ys,1.55],[y0+r*1.2,1.75]])tube(P(s*q,y-r*1.1,.01),P(s*q,y+r*1.1,.01),r*k*.8,r*k,col,SLATE,5,true);
  }
}

// The flying buttresses stand on the podium's other four corners, and leave the way round the
// tower open under them. Each is a square pier that steps back as it climbs, with blind
// lancets low down, a gable at the set-off and a spirelet for weight on top, and throws two
// arches at the tower, each carrying a raking strut with a pierced web between the two. The
// one by the breach in the gallery has lost its head and its upper span.
function spireFlyers(F){
  const T=spireTone,trim=tint(0x857d6f),brass=tint(0xab7843),R0=4.53;
  for(const deg of [22.5,157.5,202.5,337.5]){
    const a=deg*PI/180,out=dir(a),along=dir(a+PI/2),back=mul(out,-1),broken=deg===202.5;
    const P=(r,y,x=0)=>at(spirePolar(r,deg,F+y),along,x),o=P(R0,0);
    const shade=y=>spireStain(T.stone,P(R0+.3,y));
    const pier=(profile,k=1)=>spirePier(o,along,out,profile,j=>mul(shade(profile[j][1]),k));
    const shoulder=broken?7.45:11.8;
    pier([[.46,-.13],[.46,.2],[.425,.25],[.425,.4],[.39,.44],[.385,.5],[.35,.55]],1.05);
    spireCourses(o,along,out,.35,.335,.55,2.92,shade);
    pier([[.335,2.9],[.41,2.97],[.415,3.06],[.31,3.36]],1.15);
    spireCourses(o,along,out,.31,.3,3.36,5.62,shade);
    pier([[.3,5.6],[.375,5.67],[.38,5.75],[.27,6.05]],1.15);
    if(!broken){
      spireCourses(o,along,out,.27,.262,6.05,8.62,shade);
      pier([[.262,8.6],[.325,8.66],[.33,8.73],[.25,8.93]],1.15);
      spireCourses(o,along,out,.25,.24,8.93,11.62,shade);
      pier([[.24,11.6],[.33,11.7],[.34,11.8],[.22,11.92]],1.15);
    }else spireCourses(o,along,out,.27,.262,6.05,shoulder,shade);
    // Shafts in the cut arrises of the second stage, on little moulded feet.
    for(const i of [-1,1])for(const j of [-1,1]){
      const q=y=>at(P(R0+i*.272,y),along,j*.272);
      tube(q(3.3),q(5.63),.043,.04,trim,SLATE,5);
      for(const y of [3.4,5.54])tube(q(y),q(y+.08),.063,.055,trim,SLATE,5,true);
    }
    const face0=(n,u,d,y)=>[at(P(R0,y),n,d),u,n];
    for(const [n,u] of [[out,along],[along,back],[mul(along,-1),out]])
      spireBlind(...face0(n,u,.352,0),.31,.72,2.15,trim);
    // The brass lozenge that hangs in the outer one.
    const Q=(s,y,d=.385)=>P(R0+d,y,s);
    for(const side of [-1,1])farMoulding([Q(0,2.02),Q(side*.1,1.72),Q(0,1.36)],.02,brass,BRASS,4);
    tube(Q(0,2.01),Q(0,2.448),.013,.014,T.iron,IRON,4);
    aside(seed,()=>tube(Q(0,1.996),Q(0,2.047),.039,.022,brass,BRASS,6,true));
    tube(Q(0,1.38),Q(0,1.27),.036,0,brass,BRASS,6);
    // A gable on corbels shades the third stage.
    for(const [n,u] of [[out,along],[along,back],[mul(along,-1),out]]){
      const g=face0(n,u,.335,5.76);
      spireGable(...g,.52,.72,.12,trim,{bud:.075,leaves:n===out?2:1});
      for(const s of [-1,1])tube(at(at(g[0],u,s*.2),Y,-.14),at(at(g[0],u,s*.2),Y,.01),.03,.06,trim,SLATE,5);
    }
    farPillar(o[0],o[2],.435,F-.3,F+shoulder);

    // An arch springs out of the pier at 'height' and leans on the tower 'rise' above it. from
    // cuts away the part near the pier, where one has fallen.
    const flyer=(height,rise,lift,from=0)=>{
      const N=8,w=.19;
      const curve=(t,v)=>{
        const dr=-1.98,dy=rise*2.65*(1-t)**1.65,l=hypot(dr,dy);
        return [4.28+dr*t+dy/l*v,height+rise*(1-(1-t)**2.65)-dr/l*v];
      };
      const section=[[-w,.07],[-w+.07,0],[w-.07,0],[w,.07],[w,.3],[-w,.3]];
      for(let i=Math.ceil(from*N);i<N;i++){
        const c=mul(shade(height),rnd(.85,1.25)),j0=rnd(-.006,.006);
        const ring=t=>section.map(([x,v])=>{const [r,y]=curve(t,v+(v<.2?j0:-j0));return P(r,y,x*(1+j0))});
        const p=ring(i/N),q=ring((i+1)/N),mid=mul(add(lerp(p[0],p[3],.5),lerp(q[4],q[5],.5)),.5);
        for(let e=0;e<6;e++)spireQuad(p[e],p[(e+1)%6],q[(e+1)%6],q[e],e===1?mul(c,.7):c,SLATE,mid,true);
        if(i===Math.ceil(from*N)&&from){
          const m=mul(p.reduce((s,v)=>add(s,v)),1/6),tip=at(m,sub(m,mid),.5);
          for(let e=0;e<6;e++){const f=norm(cross(sub(p[(e+1)%6],p[e]),sub(tip,p[e])));spireFacet(p[e],p[(e+1)%6],tip,dot(f,sub(p[e],m))<0?mul(f,-1):f,mul(c,1.2))}
        }
      }
      // The strut: a ridged coping, white with frost along its upper slopes.
      const A=[4.27,height+lift],B=[2.36,height+rise+.68],slope=norm([B[0]-A[0],B[1]-A[1]]),up=[-slope[1],slope[0]];
      if(up[1]<0){up[0]*=-1;up[1]*=-1}
      const roof=[[-.17,-.12],[.17,-.12],[.17,-.03],[.215,-.02],[.215,.035],[0,.15],[-.215,.035],[-.215,-.02],[-.17,-.03]];
      const S=(t,[x,v])=>P(mix(A[0],B[0],t)+up[0]*v,mix(A[1],B[1],t)+up[1]*v,x),K=4;
      for(let i=from?2:0;i<K;i++){
        const c=mul(trim,rnd(.82,1.1)),p=roof.map(q=>S(i/K+.002,q)),q=roof.map(q=>S((i+1)/K-.002,q)),mid=lerp(S(i/K,[0,-.04]),S((i+1)/K,[0,-.04]),.5);
        for(let e=0;e<9;e++)spireQuad(p[e],p[(e+1)%9],q[(e+1)%9],q[e],c,SLATE,mid,true);
        if(from&&i===2){
          // Fan from inside the break. The projecting lip makes this
          // profile concave on both sides.
          const centre=S(i/K+.002,[0,0]),normal=norm(sub(p[0],q[0]));
          for(let e=0;e<9;e++)spireFacet(centre,p[e],p[(e+1)%9],normal,mul(c,1.25));
        }
        if(i||from)spireCrocket(S(i/K+.04,[0,.12]),norm(sub(P(3,0),P(2,0))),.1,trim);
      }
      block(P(2.5,height+rise-.02),mul(along,.5),mul(Y,.16),mul(out,.44),mul(trim,.95),SLATE);
      block(P(2.5,height+rise-.17),mul(along,.4),mul(Y,.16),mul(out,.32),mul(trim,.8),SLATE);
      if(!from){
        // The web between them near the pier: a ring with three cusps, and a stay above it.
        const at0=(r,y,x=0)=>P(r,y,x),[er,ey]=curve(.3,.3),sy=mix(A[1],B[1],(A[0]-er)/(A[0]-B[0]));
        const cy=(ey+sy)/2+.02,cr=er+.06,k=min(.24,(sy-ey)*.42);
        const ring=Array.from({length:11},(_,i)=>at0(cr+k*cos(i*TAU/10),cy+k*sin(i*TAU/10)));
        wire(ring,.044,trim,SLATE,4);
        for(let i=0;i<3;i++){const f=PI/2+i*TAU/3;tube(at0(cr+k*cos(f),cy+k*sin(f)),at0(cr+k*.36*cos(f),cy+k*.36*sin(f)),.04,.012,trim,SLATE,4)}
        const st=(r,y0,y1)=>tube(at0(r,y0),at0(r,y1),.036,.036,trim,SLATE,5);
        const [nr,ny]=curve(.42,.28);st(nr,ny,mix(A[1],B[1],(A[0]-nr)/(A[0]-B[0])));
      }
      for(let i=0;i<5;i++){
        const [r,y]=curve(mix(max(from,.35),.97,rnd()),.0),q=P(r,y+.02,rnd(-w,w)*.7);
        tube(at(q,Y,.027),at(q,Y,-rnd(.1,.4)),rnd(.013,.024),0,T.ice,ICE,3);
      }
    };
    flyer(5.1,2.5,1.9);
    if(!broken)flyer(9.26,3.418,2.3);
    else{
      flyer(9.26,3.418,2.3,.7);
      // What is left of the pier's head: a stepped break, rime on it, and a dowel.
      for(const [x,z,h,w] of [[-.12,.1,.34,.25],[.13,.07,.17,.24],[.02,-.13,.09,.3]]){
        const c=at(at(P(R0,shoulder+h/2-.03),along,x),out,z),t=rnd(-.12,.12);
        block(c,mul(along,w),mul(norm([t*along[0],1,t*along[2]]),h),mul(out,w*.95),mul(shade(shoulder),rnd(.9,1.3)),SLATE);
      }
      farMoulding([P(R0,shoulder+.074,.06),P(R0+.03,shoulder+.48,.07),P(R0+.12,shoulder+.58,.05)],.014,T.iron,IRON,4);
      continue;
    }
    // The spirelet: a square drum with a gable on every side, and crockets up its corners.
    const top=P(R0,shoulder+.1),h0=.95,h1=2.75;
    spirePier(top,along,out,[[.22,0],[.215,h0]],mul(trim,.9),.2);
    for(const [n,u] of [[out,along],[along,back],[back,mul(along,-1)],[mul(along,-1),out]]){
      const g=at(at(top,n,.222),Y,.02);
      spireGable(at(g,Y,.72),u,n,.42,.6,.1,trim,{bud:.05,leaves:0});
      spireBlind(g,u,n,.18,.06,.46,trim,{r:.028,caps:false});
    }
    spirePier(top,along,out,[[.235,h0-.12],[.205,h0+.1],[.03,h1]],trim,.45);
    for(let i=0;i<4;i++){
      const d=dir(a+PI/4+i*PI/2);
      for(let j=0;j<4;j++){const t=(j+.8)/4.6;spireCrocket(at(at(top,Y,mix(h0,h1,t)),d,mix(.235,.03,t)),d,mix(.105,.06,t),trim)}
    }
    lathe(at(top,Y,h1-.03),[[.035,0],[.085,.05],[.045,.12],[.11,.2],[.03,.29],[0,.36]],6,trim,SLATE);
    lathe(at(top,Y,h1+.28),[[0,-.014],[.05,0],[.07,.07],[.028,.13],[0,.42]],6,brass,BRASS);
  }
}

// Narrow bronze inlays rise along the stair. They follow the nosing
// of individual treads so they still read correctly from above.
function spireStairTrim(F,ops){
  const S=farSpire,T=spireTone,brass=tint(0x9e7d4f);
  for(let j=0;j<=S.steps;j+=S.perTurn){
    const p=[S.x,F+S.rise*j,S.z];
    lathe(p,[[.194,.009],[.228,.036],[.228,.074],[.206,.093],[.197,.176]],10,T.stone,SLATE);
    lathe(p,[[.226,.048],[.231,.058],[.226,.067]],10,brass,BRASS);
  }
  for(let j=0;j<S.steps;j++){
    const a=S.start+22.5*j,top=F+S.rise*(j+1);
    const P=(r,d)=>spirePolar(r,a+d,top+.004);
    const mat=j%4===0?brass:mul(brass,.62);
    // Turn the edges down into the tread. A flat sheet left a bright
    // slit under the metal when viewed at eye level on the way up.
    const inlay=(...rim)=>aside(seed,()=>spirePrism(rim,.006,mat,BRASS));
    inlay(P(.778,.74),P(.778,2.12),P(1.25,2.12),P(1.25,.74));
    if(j%4)continue;
    // A lozenge, cut into the wider end of every fourth tread.
    const tip=j%16===0?.123:.084;
    inlay(P(1.18-tip,8),P(1.18,12),P(1.18+tip,8),P(1.18,4));
  }
  // Enclose the exposed slits of the stair in light bronze casements.
  // Set them back into the splay to leave the handrail clear.
  for(const o of ops.filter(o=>o.slit)){
    const P=(x,y)=>spireFace(o.k,1.555,x,o.y0+y);
    const tinting=o.y0>F+10?mul(brass,.8):brass;
    for(const side of [-1,1]){
      const x=side*.191;
      wire([P(x,-.244),P(x,.644),P(0,.981)],.015,T.iron,IRON,5);
      tube(P(x,.589),P(x,.691),.032,.032,tinting,BRASS,5,true);
      tube(P(0,.981),P(x,1.123),.011,.011,T.iron,IRON,4);
      // Let the casement into the stone on both sides of the splay.
      for(const h of [-.116,.642])tube(P(x,h),P(side*.282,h),.013,.015,T.iron,IRON,4);
    }
    tube(P(0,.989),P(0,.851),.044,0,tinting,BRASS,6,true);
  }
}
// The book has been opened to the same place often enough for the
// ribbon to crease over the edge of the bench. The garnet repeats the
// lozenge on every fourth tread.
function spireMissal(F){
  const centre=spireFace(1,1.275,-.093,F+.46),u=spireU(1),n=spireN(1);
  const P=(x,y,z)=>at(at(at(centre,u,x),n,z),Y,y);
  const bar=(x,y,z,w,h,d,c,m)=>block(P(x,y,z),mul(u,w),mul(Y,h),mul(n,d),c,m);
  const leather=tint(0x61232a),paper=tint(0xb9a174),gold=tint(0xc69a56),brass=tint(0x90683d);
  // Folded sections, a little uneven at the fore edge. The rounded
  // back and the cords under the leather bind them between two boards.
  for(const y of [.007,.078])bar(0,y,0,.341,.014,.235,leather,CLOTH);
  tube(P(-.151,.0425,-.118),P(-.151,.0425,.118),.041,.041,mul(leather,.73),CLOTH,12,true);
  for(let j=-2;j<=2;j++){
    const z=j*.048;
    tube(P(-.151,.0425,z-.005),P(-.151,.0425,z+.005),.043,.043,leather,CLOTH,12,true);
  }
  for(let j=0;j<8;j++)bar(0,.017+j*.00725,0,rnd(.315,.322),.0076,rnd(.218,.224),mul(paper,rnd(.73,1.19)),CLOTH);

  for(const s of [-1,1]){
    // The two clasps curve up over the board. Keep the pins proud
    // of the catches and the four corner plates.
    const z=s*.06;
    bar(.171,.046,z,.015,.079,.026,brass,BRASS);
    bar(.147,.086,z,.064,.006,.024,gold,BRASS);
    tube(P(.166,.089,z-.015),P(.166,.089,z+.015),.004,.004,brass,BRASS,7,true);
    tube(P(.135,.088,z),P(.135,.093,z),.006,.004,brass,BRASS,7,true);
    bar(s*.109,.086,0,.01,.007,.196,brass,BRASS);
    bar(0,.086,s*.093,.213,.006,.009,gold,BRASS);
    for(const t of [-1,1]){
      const A=P(s*.158,.09,t*.107),B=P(s*.128,.09,t*.107),C=P(s*.158,.09,t*.078);
      spirePrism([A,B,C],.006,brass,BRASS);
      tube(P(s*.15,.088,t*.099),P(s*.15,.094,t*.099),.004,.003,gold,BRASS,6,true);
      carvedLeaf(P(s*.092,.0848,t*.082),P(s*.047,.0848,t*.038),mul(u,.009),.004,Y,gold);
    }
    farMoulding([P(0,.087,-.075),P(.043*s,.087,0),P(0,.087,.075)],.004,gold,BRASS,5);
  }
  carvedLeaf(P(0,.0848,-.052),P(0,.0848,.061),mul(u,.025),.009,Y,gold);
  const A=P(0,.092,-.024),B=P(0,.092,.031),mid=lerp(A,B,.42);
  spirePrism([A,at(mid,u,.014),B,at(mid,u,-.014)],.008,brass,BRASS);
  carvedLeaf(A,B,mul(u,.014),.009,Y,tint(0xe94049),GARNET);

  // A narrow selvedge woven into each side. Turn the free end so
  // that its hem shows from the doorway below the reading surface.
  const fold=[[.049,.036,-.104,0],[.055,.017,-.124,0],[.051,.002,-.155,0],
    [.049,.001,-.202,0],[.048,.0007,-.207,0],[.047,-.003,-.21,.07],
    [.046,-.009,-.213,.116],[.044,-.059,-.222,.25],
    [.043,-.126,-.227,.53],[.058,-.184,-.239,.2],[.065,-.212,-.245,-.14]];
  const edge=(i,v)=>{
    const [x,y,z,a]=fold[i];
    return P(x+v*cos(a),y,z+v*sin(a));
  };
  for(let i=1;i<fold.length;i++)for(const [l,r,c] of [[-.012,-.01,gold],[-.01,.01,tint(0xb82138)],[.01,.012,gold]]){
    const a=edge(i-1,l),b=edge(i-1,r),q=edge(i,r),d=edge(i,l);
    const up=norm(cross(sub(d,a),sub(b,a)));
    face(a,b,q,d,up,c,CLOTH,r-l,hypot(...sub(d,a)));
  }
  for(const [x,z,h] of [[.385,.062,.139],[.449,-.027,.084],[.321,-.048,.051]])
    taper(...P(x,0,z),h);
}

// The reveals, heads and dressings of one opening.
function spireOpening(o,F,G){
  const T=spireTone,{k,s,w}=o,u=spireU(k),n=spireN(k);
  const ao=o.y0>=G-.01?1.95:o.y0>F+15.5?2.16:o.y0>F+8.7?2.26:2.36,ai=1.5;
  const P=(a,x,y)=>spireFace(k,a,x,y),mid=P((ao+ai)/2,s,(o.y0+o.top)/2);
  if(o.niche){
    // A shallow recess with a stone shelf for the lamp.
    const back=1.5+.3,x0=s-w/2,x1=s+w/2;
    spireQuad(P(ai,x0,o.y0),P(back,x0,o.y0),P(back,x0,o.y1),P(ai,x0,o.y1),mul(T.core,1.4),SLATE,mid);
    spireQuad(P(ai,x1,o.y0),P(back,x1,o.y0),P(back,x1,o.y1),P(ai,x1,o.y1),mul(T.core,1.4),SLATE,mid);
    spireQuad(P(back,x0,o.y0),P(back,x1,o.y0),P(back,x1,o.y1),P(back,x0,o.y1),mul(T.core,1.2),SLATE,P(0,s,o.y0));
    spireQuad(P(ai,x0,o.y1),P(back,x0,o.y1),P(back,x1,o.y1),P(ai,x1,o.y1),mul(T.core,1.1),SLATE,mid);
    block(P(ai+.1,s,o.y0-.03),mul(u,w+.1),mul(Y,.07),mul(n,.36),mul(T.stone,.8),SLATE);
    return;
  }
  if(o.slit){
    // Splayed: narrow outside, wide within, the sill sloping down into the shaft.
    const oc=[P(ao,s-w/2,o.y0),P(ao,s+w/2,o.y0),P(ao,s+w/2,o.y1),P(ao,s-w/2,o.y1)];
    const wi=o.wi/2,ic=[P(ai,s-wi,o.y0i),P(ai,s+wi,o.y0i),P(ai,s+wi,o.y1i),P(ai,s-wi,o.y1i)];
    const col=mul(T.stone,.62);
    for(let i=0;i<4;i++){const j=(i+1)%4;spireQuad(oc[i],oc[j],ic[j],ic[i],col,SLATE,mid)}
    block(P(ao+.05,s,o.y1+.1),mul(u,.6),mul(Y,.2),mul(n,.16),mul(T.stone,.95),SLATE);
    block(P(ao+.06,s,o.y0-.07),mul(u,.48),mul(Y,.13),mul(n,.2),mul(T.stone,.9),SLATE);
    return;
  }
  // Pointed: straight jambs to the springing, then two arcs meeting at the apex, filled
  // above in both faces of the wall, with voussoirs and a hood mould outside.
  const x0=s-w/2,x1=s+w/2,col=mul(T.stone,.66);
  spireQuad(P(ai,x0,o.y0),P(ao,x0,o.y0),P(ao,x0,o.ys),P(ai,x0,o.ys),col,SLATE,mid);
  spireQuad(P(ai,x1,o.y0),P(ao,x1,o.y0),P(ao,x1,o.ys),P(ai,x1,o.ys),col,SLATE,mid);
  if(!o.door)spireQuad(P(ai,x0,o.y0),P(ao,x0,o.y0),P(ao,x1,o.y0),P(ai,x1,o.y0),mul(col,1.2),SLATE,mid);
  const steps=9,arcs=[[x1,PI,2*PI/3],[x0,0,PI/3]];
  for(const [cx,f0,f1] of arcs){
    const pts=[];
    for(let i=0;i<=steps;i++){const f=mix(f0,f1,i/steps);pts.push([cx+w*cos(f),o.ys+w*sin(f),f])}
    const corner=[cx===x1?x0:x1,o.top];
    for(const a of [ao,ai]){
      const nn=mul(n,a===ao?1:-1);
      for(let i=0;i<steps;i++)spireTri(P(a,...corner),P(a,pts[i][0],pts[i][1]),P(a,pts[i+1][0],pts[i+1][1]),nn,T.core,SLATE);
    }
    for(let i=0;i<steps;i++){
      const [px,py]=pts[i],[qx,qy]=pts[i+1];
      spireQuad(P(ai,px,py),P(ao,px,py),P(ao,qx,qy),P(ai,qx,qy),col,SLATE,P((ao+ai)/2,cx,o.ys));
    }
    // Lay actual wedge stones. Each concentric arc has its own angle at the
    // apex, so the ribs meet there rather than overshooting in an X.
    const side=cx===x1?-1:1;
    const arc=(r,t,d)=>{
      const f=t*Math.acos(w/(2*r));
      return P(ao+d,cx+side*r*cos(f),o.ys+r*sin(f));
    };
    const count=o.door?5:3;
    for(let i=0;i<count;i++){
      const a=(i+.022)/count,b=(i+.978)/count,d=.078+(i%2)*.009;
      const p=[arc(w,a,d),arc(w,b,d),arc(w+.26,b,d),arc(w+.26,a,d)];
      const stone=mul(T.stone,rnd(.8,1.08)),s0=rnd(0,8),t0=rnd(0,8),width=hypot(...sub(p[1],p[0]));
      face(...p,n,stone,SLATE,width,.26,s0,t0);
      // On the way in, each stone carries one scale of the gilded
      // archivolt. Fit the relief to the four actual corners so it
      // ends at the mortar joints and catches the sanctuary light.
      if(o.door&&o.y0<G){
        const on=(x,y,lift)=>at(lerp(lerp(p[0],p[1],x),lerp(p[3],p[2],x),y),n,lift);
        const brass=tint(0xb58a50),dark=tint(0x645036),boss=on(.5,.46,.028);
        const rim=[on(.08,.46,-.002),on(.5,.24,-.002),on(.92,.46,-.002),on(.5,.68,-.002)];
        for(let j=0;j<4;j++){
          const a=rim[j],b=rim[(j+1)%4],tilt=norm(cross(sub(a,boss),sub(b,boss)));
          spireFacet(a,b,boss,dot(tilt,n)<0?mul(tilt,-1):tilt,j<2?dark:brass,BRASS);
        }
        const line=[on(.01,.079,.003),on(.99,.079,.003),on(.99,.138,.003),on(.01,.138,.003)];
        face(...line,n,brass,BRASS,width,.015);
        for(let j=0;j<4;j++){
          const a=line[j],b=line[(j+1)%4],across=norm(cross(sub(b,a),n));
          face(a,b,at(b,n,-.006),at(a,n,-.006),mul(across,side),dark,BRASS,hypot(...sub(b,a)),.006);
        }
      }
      for(let j=0;j<4;j++){
        const A=p[j],B=p[(j+1)%4],across=norm(cross(sub(B,A),n));
        face(A,B,at(B,n,-d),at(A,n,-d),mul(across,side),mul(stone,.78),SLATE,hypot(...sub(B,A)),d,s0,t0);
      }
    }
    // The hood mould over it.
    const hood=[];
    for(let i=0;i<=6;i++)hood.push(arc(w+.3,i/6,.09));
    farMoulding(hood,.045,mul(T.stone,.9));
    if(o.door)block(at(hood[0],Y,-.08),mul(u,.12),mul(Y,.16),mul(n,.12),mul(T.stone,.8),SLATE);
  }
  // Inside, a plain ring of wedge stones and long jamb stones close the ragged ends of the
  // courses against the opening.
  aside(farSeed('spire/rear arch'+k+'/'+(o.y0>F+1)),()=>{
    const back=mul(n,-1),P=(d,x,y)=>spireFace(k,ai-d,x,y),wide=o.door?.17:.09,count=o.door?5:3;
    for(const side of [-1,1]){
      const cx=s-side*w/2,arc=(r,t,d)=>{const f=t*Math.acos(w/(2*r));return P(d,cx+side*r*cos(f),o.ys+r*sin(f))};
      for(let i=0;i<count;i++){
        const a=(i+.02)/count,b=(i+.98)/count,d=rnd(.05,.06),p=[arc(w,a,d),arc(w,b,d),arc(w+wide,b,d),arc(w+wide,a,d)],c=mul(T.stone,rnd(.72,1));
        const mid=lerp(p[0],p[2],.5),width=hypot(...sub(p[1],p[0])),s0=rnd(0,8);
        face(...p,back,c,SLATE,width,wide,s0,0);
        for(let j=0;j<4;j++)spireQuad(p[j],p[(j+1)%4],at(p[(j+1)%4],n,d+.003),at(p[j],n,d+.003),mul(c,.78),SLATE,at(mid,n,d/2),true);
      }
      const low=o.y0+(o.door&&o.y0<G?.02:0),rows=o.door?5:4;
      for(let i=0;i<rows;i++){
        const y0=mix(low,o.ys,i/rows),y1=mix(low,o.ys,(i+1)/rows);
        spireBlock(P(0,s+side*(w/2+wide/2),(y0+y1)/2),u,back,wide-.004,y1-y0-.006,rnd(.042,.048),mul(T.stone,rnd(.72,1)));
      }
    }
  });
  // Jamb stones outside, alternately long and short, and a keystone.
  // Both doors get them: the ground door's start above the plinth, the gallery door's at
  // the landing.
  if(o.door)for(let y=o.y0<G?F+.76:o.y0,i=0;y<o.ys-.05;i++){
    const h=min(o.ys-y,rnd(.3,.4)),wide=i%2?.34:.28;
    for(const side of [-1,1])block(P(ao+.06-.07,s+side*(w/2+wide/2),y+h/2),mul(u,wide-.012),mul(Y,h-.012),mul(n,.14),mul(T.stone,rnd(.8,1.05)),SLATE);
    y+=h;
  }
  block(P(ao+.08-.07,s,o.top+.16),mul(u,.2),mul(Y,.32),mul(n,.14),mul(T.stone,.95),SLATE);
  if(o.door&&o.y0<G){
    // The threshold, worn hollow, and the pintles the door hung on, one strap still on.
    block(P(2.05,s,F+.01),mul(u,w+.1),mul(Y,.04),mul(n,1.194),mul(T.stone,.75),SLATE);
    skip(6);
  }
  if(o.door)aside(farSeed('spire/reveal'+k),()=>spirePassage(o,ao,ai,F));
  if(o.door&&o.y0>=G)aside(farSeed('spire/threshold'),()=>{
    // Bridge the reveal between the end of the landing and the outside slab.
    block(P(1.71,s,G-.1),mul(u,w+.06),mul(Y,.218),mul(n,.47),mul(T.stone,.82),SLATE);
  });
  if(o.grille){
    for(const dx of [-.11,.11])tube(P(1.72,s+dx,o.y0),P(1.72,s+dx,o.top-.075),.014,.014,T.iron,IRON,5);
    aside(farSeed('spire/lancet'+k),()=>{
      // Forged tracery above two long diamonds in the moonlit lancets.
      const point=(x,y)=>P(1.72,s+x,o.ys+y),brass=tint(0x947044);
      for(const side of [-1,1]){
        // The cutters leave the full arch width down to the sill.
        // Fill that chase with dressed jambs instead of a stripe of core.
        const lip=side*(w/2+.057);
        for(let j=0;j<5;j++){
          const a=mix(o.y0,o.ys,j/5),b=mix(o.y0,o.ys,(j+1)/5);
          block(P(ao+.018,s+side*(w/2+.15),(a+b)/2),mul(u,.292),mul(Y,b-a-.009),
            mul(n,.097),mul(T.stone,j%2?.82:.97),SLATE);
        }
        tube(P(ao+.067,s+lip,o.y0),P(ao+.067,s+lip,o.ys),.042,.042,T.stone,SLATE,7);
        for(const h of [o.y0+.037,o.ys-.04]){
          block(P(ao+.049,s+side*(w/2+.127),h),mul(u,.263),mul(Y,.078),mul(n,.147),T.stone,SLATE);
        }
        const x=side*.11;
        for(const h of [-1.03,-.33])wire([point(0,h-.35),point(x,h),point(0,h+.35)],.01,T.iron,IRON,4);
        wire([point(x,-.14),point(side*.22,0),point(x,.15),point(0,.22)],.013,T.iron,IRON,4);
        for(const h of [-1.03,-.33,.15])tube(at(point(x,h),n,-.024),at(point(x,h),n,.024),.032,.032,brass,BRASS,6,true);
      }
      tube(point(-.31,-.68),point(.31,-.68),.018,.018,T.iron,IRON,5);
      tube(point(0,.22),point(0,.54),.013,.013,T.iron,IRON,4);
    });
  }
  if(!o.door)block(P(ao+.07,s,o.y0-.055),mul(u,w+.16),mul(Y,.12),mul(n,.2),mul(T.stone,.9),SLATE);
}

// Return the ashlar through the thickness of each pointed doorway.
// Each bed meets the arch above, with the dark core left in the joints.
function spirePassage(o,ao,ai,F){
  const {k,w,ys,y0}=o,T=spireTone,u=spireU(k),n=spireN(k),P=(a,x,y)=>spireFace(k,a,x,y);
  const bronze=tint(0x947042),rows=6;
  for(const sign of [-1,1]){
    const x=sign*w/2;
    for(let j=0;j<rows;j++){
      const low=mix(y0,ys,j/rows),high=mix(y0,ys,(j+1)/rows);
      const cut=mix(ai,ao,j%2?.38:.62);
      for(const [a,b] of [[ai,cut],[cut,ao]]){
        const width=rnd(.029,.039);
        block(P((a+b)/2,x,(low+high)/2),mul(n,b-a-.009),mul(Y,high-low-.011),mul(u,width),
          mul(T.stone,rnd(.73,1)),SLATE);
      }
    }
    // The springing stones sit on a projecting impost, followed by
    // shallow vault blocks on the same two centres as the outer arch.
    block(P((ai+ao)/2,x,ys-.057),mul(n,ao-ai+.06),mul(Y,.099),mul(u,.096),T.stone,SLATE);
    const arc=(a,f)=>P(a,sign*((w-.018)*cos(f)-w/2),ys+(w-.018)*sin(f));
    const angle=Math.acos(.5*w/(w-.018))/9;
    for(let i=0;i<9;i++){
      const a=(i+.026)*angle,b=(i+.974)*angle;
      // Run each block 4 mm past both faces of the wall. Ending in the planes of the
      // core, its ends flickered against the dark fill above the arch.
      const p=[arc(ai-.004,a),arc(ao+.004,a),arc(ao+.004,b),arc(ai-.004,b)];
      const back=norm([sign*u[0]*cos((a+b)*.5),sin((a+b)*.5),sign*u[2]*cos((a+b)*.5)]);
      spireSlab(p.map(q=>at(q,back,.028)),mul(back,-1),.028,mul(T.stone,rnd(.68,.91)));
    }
  }
  if(y0!==F)return;
  // The remaining door strap hangs from a rolled eye in the upper
  // pintle. Keep the entire forging within a hand's breadth of the jamb.
  const H=(h,a=0,d=.039)=>P(2.159+a,-w/2+d,F+h);
  for(const h of [.35,1.45]){
    block(H(h,0,.018),mul(Y,.181),mul(n,.123),mul(u,.027),T.iron,IRON);
    tube(H(h,0,.021),H(h,0,.093),.029,.024,T.iron,IRON,7,true);
    for(const s of [-1,1])tube(H(h+s*.062,0,.029),H(h+s*.062,0,.042),.012,.008,bronze,BRASS,6,true);
    tube(H(h-.046,0,.083),H(h+.063,0,.083),.017,.016,bronze,BRASS,7,true);
  }
  tube(H(1.408,-.047,.083),H(1.408,.047,.083),.029,.029,T.iron,IRON,7,true);
  const p=H(1.405,0,.083),q=H(.973,-.054,.053);
  beam(p,q,.018,.059,T.iron,IRON,u);
  for(const t of [.144,.54,.894]){
    const r=lerp(p,q,t);
    tube(r,at(r,u,.017),.014,.01,bronze,BRASS,6,true);
  }
  tube(q,at(q,Y,-.093),.039,.004,T.iron,IRON,4,true);
}

// ---- The stair: monolithic steps from the newel to the wall, the lowest eleven solid to
// the floor, the rest with a soffit stepped below; a drum of newel to each step, an iron
// handrail on brackets along the wall, and the landing at the top.
function spireStair(F,G,ops){
  const S=farSpire,T=spireTone,st=S.start,P=spirePolar;
  for(let j=0;j<S.steps;j++){
    const a0=st+22.5*j,a1=a0+22.5,top=F+S.rise*(j+1),bot=j<=10?F:top-.3;
    const r0=spireReach(1.52,a0),r1=spireReach(1.52,a1),col=mul(T.stone,rnd(.66,1));
    const t0=a0*PI/180,t1=a1*PI/180,front=[sin(t0),0,-cos(t0)],back=[-sin(t1),0,cos(t1)];
    face(P(.16,a0,top),P(r0,a0,top),P(r1,a1,top),P(.16,a1,top),Y,col,SLATE,1.4,.5,rnd(0,8),rnd(0,8));
    face(P(.16,a0,bot),P(r0,a0,bot),P(r0,a0,top),P(.16,a0,top),front,mul(col,.8),SLATE,1.4,top-bot,rnd(0,8),rnd(0,8));
    face(P(.16,a1,bot),P(r1,a1,bot),P(r1,a1,top),P(.16,a1,top),back,mul(col,.7),SLATE,1.4,top-bot,rnd(0,8),rnd(0,8));
    if(j>10)face(P(.16,a0,bot),P(r0,a0,bot),P(r1,a1,bot),P(.16,a1,bot),[0,-1,0],mul(col,.6),SLATE,1.4,.5,rnd(0,8),rnd(0,8));
    // A rounded nosing along the front edge.
    tube(at(P(.24,a0,top-.04),front,.02),at(P(r0-.04,a0,top-.04),front,.02),.04,.04,mul(col,1.05),SLATE,6);
    skip(3);
    if(j>10||j<10)continue;
    // The lowest steps are solid. Their end closes the back of the lobby, so it is laid in
    // courses like the walls round it.
    aside(farSeed('spire/stub wall'),()=>{
      const u=mul(dir(t1),-1);
      for(let y=F,k=0;y<top-.02;k++){
        const h=k===6?top-y:rnd(.29,.35);
        for(let s=.17;s<r1-.03;){
          let l=s<.2?k%2?.3:.62:rnd(.42,.7);
          if(r1-(s+l)<.24)l=r1-s;
          spireBlock(P(s+l/2,a1,y+h/2),u,back,l-.01,h-.01,rnd(.024,.044),spireStain(mul(T.stone,rnd(.74,1.12)),P(s+l/2,a1,y+h/2)));
          s+=l;
        }
        y+=h;
      }
    });
  }
  skip(24);
  // The newel, a drum of stone to every second step, each worn round at its joint.
  aside(farSeed('spire/newel'),()=>{
    // Return the top of each drum to the smaller radius at the bottom
    // of its neighbour. Even high above the last step the joint is closed.
    const h=S.rise*2,count=Math.ceil((G+3.6-F)/h),K=12,rings=[[.187,0,-.6],[.2,.012,0],[.2,h-.012,0],[.187,h,.6]];
    for(let i=0;i<count;i++){
      const c=mul(T.stone,rnd(.7,1.02)),s=rnd(0,8),t=rnd(0,8);
      for(let j=1;j<rings.length;j++)for(let k=0;k<K;k++){
        const q=(b,a)=>{
          const [r,y,tilt]=rings[b],f=a*TAU/K;
          const p=[S.x+r*cos(f),F+i*h+y,S.z+r*sin(f)];
          return [p,norm(dir(f,tilt)),s+a*TAU*.2/K,t+y,tilt?mul(c,.4):c,SLATE];
        };
        const p=[q(j-1,k),q(j,k),q(j,k+1),q(j-1,k+1)];
        for(const e of [0,1,2,0,2,3])V(...p[e]);
      }
    }
  });
  // The handrail: a helix on brackets, a scroll at its foot.
  const rail=[],end=st+22.5*S.steps;
  const railAt=deg=>P(1.3,deg,F+S.rise*((deg-st)/22.5)+1.02);
  for(let deg=st+8;deg<=end;deg+=11.25)rail.push(railAt(deg));
  farMoulding(rail,.022,T.iron,IRON,5);
  tube(rail[0],at(rail[0],Y,-.25),.022,.02,T.iron,IRON,5);
  aside(farSeed('spire/rail'),()=>{
    const base=at(rail[0],Y,-.25),across=dir((st+8)*PI/180+PI/2),trim=tint(0xa78452);
    const curl=Array.from({length:13},(_,i)=>{
      const a=i*.43,r=.12-i*.006;
      return at(at(base,across,r*cos(a)-.12),Y,-r*sin(a));
    });
    farMoulding(curl,.019,trim,BRASS,5);
    // A thin brass ferrule at each full turn, catching the light of the niches.
    for(let i=0;i<rail.length-1;i+=32)tube(rail[i],lerp(rail[i],rail[i+1],.22),.032,.032,trim,BRASS,6,true);
  });
  // Bolt to solid masonry. A bracket on a face centre would stand
  // unsupported across every single window on the climb.
  for(let deg=Math.ceil((st+8)/45)*45;deg<=end;deg+=45){
    const k=deg/45%8,y=railAt(deg)[1];
    const slit=ops.some(o=>o.k===k&&o.slit&&y>o.y0i-.16&&y<o.y1i+.16);
    const p=railAt(deg+(slit?16:0)),off=slit?.403:0;
    const base=spireFace(k,1.501,off,p[1]-.063);
    tube(p,base,.016,.02,T.iron,IRON,5);
    aside(farSeed('spire/foot'+deg),()=>{
      const plate=at(base,spireN(k),-.059);
      tube(base,plate,.058,.043,T.iron,IRON,6,true);
      tube(plate,at(plate,spireN(k),-.014),.024,.016,tint(0x956e40),BRASS,5,true);
    });
  }
  // Return the handrail into the masonry just before the gallery.
  aside(farSeed('spire/return'),()=>{
    const tip=rail.at(-1);
    wire([tip,at(tip,Y,-.068),P(1.524,end,tip[1]-.099)],.022,T.iron,IRON,5);
  });
  // The landing at the gallery: one slab from the last step round to the railing.
  const ring=[225,247.5,270,292.5,315].map(d=>P(spireReach(1.52,d),d,G));
  const inner=[P(.16,225,G),P(.16,315,G)],col=mul(T.stone,.85);
  for(let i=1;i<ring.length;i++){
    spireTri(inner[0],ring[i-1],ring[i],Y,col,SLATE);
    const lo=[ring[i-1],ring[i]].map(p=>at(p,Y,-.22));
    spireTri(at(inner[0],Y,-.22),lo[0],lo[1],[0,-1,0],mul(col,.6),SLATE);
  }
  spireTri(inner[0],ring[4],inner[1],Y,col,SLATE);
  spireTri(at(inner[0],Y,-.22),at(ring[4],Y,-.22),at(inner[1],Y,-.22),[0,-1,0],mul(col,.6),SLATE);
  spireQuad(inner[1],ring[4],at(ring[4],Y,-.22),at(inner[1],Y,-.22),mul(col,.8),SLATE,P(1,330,G));
  // The landing's iron railing over the stairwell.
  for(const r of [.42,.86,1.3])tube(P(r,315,G),P(r,315,G+1.02),.02,.02,T.iron,IRON,5);
  for(const y of [G+.5,G+1.02])tube(P(.2,315,y),P(spireReach(1.5,315),315,y),.02,.02,T.iron,IRON,5);
}

// ---- The gallery: corbels under a slab that runs round the lantern, a pierced parapet
// with pinnacles at its corners (some broken, one stretch fallen), the cornice over the
// lantern and the bell inside it.
function spireGallery(F,G){
  const T=spireTone,cut=(a,s)=>clamp(s,-a*SPIRE_T,a*SPIRE_T);
  for(let k=0;k<8;k++){
    // Corbels: three to a face and one under each corner, each three stones stepping out.
    const L=2.16*SPIRE_T,where=[[-L*.6,k*45],[0,k*45],[L*.6,k*45]];
    for(const [s] of where)for(const [y0,y1,out] of [[F+21.75,F+22.1,.3],[F+22.1,F+22.55,.65],[F+22.55,G-.25,1.15]]){
      const c=spireFace(k,2.16+out/2-.06,s,(y0+y1)/2);
      block(c,mul(spireU(k),.3),mul(Y,y1-y0-.012),mul(spireN(k),out+.12),spireStain(mul(T.stone,rnd(.7,1)),c),SLATE);
    }
    const vd=k*45+22.5,vdir=dir(vd*PI/180),vt=dir(vd*PI/180+PI/2),base=[farSpire.x,0,farSpire.z],rv=2.16/cos(PI/8);
    for(const [y0,y1,out] of [[F+21.75,F+22.1,.3],[F+22.1,F+22.55,.7],[F+22.55,G-.25,1.3]])
      block(at(at(base,vdir,rv+out/2-.1),Y,(y0+y1)/2),mul(vdir,out+.2),mul(Y,y1-y0-.004),mul(vt,.34),mul(T.stone,rnd(.7,1)),SLATE);
    // The slab: three stones to a face from the lantern's foot out over the corbels.
    const LS=3.35*SPIRE_T;
    // Bed the flags on the corbels. Keep daylight out of the vertical
    // joints without filling any of the broken parapet bays.
    const bed=(a,side)=>spireFace(k,a,side*a*SPIRE_T,G-.067);
    face(bed(1.9,-1),bed(1.9,1),bed(3.34,1),bed(3.34,-1),Y,T.core,SLATE,2.74,1.44);
    for(let i=0;i<3;i++){
      const p=-LS+2*LS*i/3+.006,q=-LS+2*LS*(i+1)/3-.006;
      spirePrism([spireFace(k,1.9,cut(1.9,p),G),spireFace(k,1.9,cut(1.9,q),G),spireFace(k,3.35,cut(3.35,q),G),spireFace(k,3.35,cut(3.35,p),G)],
        .25,mul(T.stone,rnd(.72,1.02)),SLATE,true);
    }
    if([1,2,3].includes(k))spireIcicles(k,3.3,G-.26,10,1.3);
    // The parapet: a base course, posts with pierced bays between and a coping on top. On
    // the west face a stretch has fallen, leaving stubs of the posts.
    const LP=3.25*SPIRE_T,broken=k===4,gone=s=>broken&&s>-.7&&s<.95;
    spirePrism([spireFace(k,3.15,cut(3.15,-LP*1.03),G+.2),spireFace(k,3.15,cut(3.15,LP*1.03),G+.2),
      spireFace(k,3.35,cut(3.35,LP*1.03),G+.2),spireFace(k,3.35,cut(3.35,-LP*1.03),G+.2)],.2,mul(T.stone,rnd(.75,.95)));
    const posts=6;
    for(let i=0;i<=posts;i++){
      const s=-LP+2*LP*i/posts,edge=i===0||i===posts,wd=edge?.16:.09;
      let h=.65;
      if(gone(s))h=rnd(.08,.28);
      const c=spireFace(k,3.25,cut(3.25,s),G+.2+h/2);
      const col=mul(T.stone,rnd(.75,1));
      // Adjacent faces share one octagonal pier, instead of two
      // intersecting square posts at the same corner.
      if(!edge)block(c,mul(spireU(k),wd),mul(Y,h),mul(spireN(k),.16),col,SLATE);
      else if(i===0)skip(2);
      else tube(at(c,Y,-h/2-.025),at(c,Y,1.02-.2-h/2),.139,.116,col,SLATE,8);
      if(gone(s))aside(farSeed('spire/stub'+i),()=>{
        const p=(a,b,dy)=>at(at(at(c,spireU(k),a*.045),spireN(k),b*.08),Y,h/2+dy);
        const edge=[p(-1,-1,.037),p(1,-1,.013),p(1,1,.045),p(-1,1,.079)],tip=p(-.34,.18,.094);
        for(let j=0;j<4;j++){
          const a=edge[j],b=edge[(j+1)%4],low=q=>at(q,Y,c[1]+h/2-q[1]);
          spireQuad(low(a),low(b),b,a,col,SLATE,c,true);
          spireTri(a,b,tip,norm(cross(sub(b,a),sub(tip,a))),mul(col,1.4),SLATE);
        }
      });
      // A pointed head over each bay.
      if(i<posts&&!gone(s)&&!gone(s+2*LP/posts)){
        const m=s+LP/posts,half=LP/posts-.045,yh=G+.85;
        // Mitre the two stones on the centreline. Two sloping boxes
        // overlap at the point, right at eye level from the last steps.
        for(const sd of [-1,1]){
          const a=spireFace(k,3.25,m+sd*(half+.006),yh-.144),b=spireFace(k,3.25,m,yh-.01);
          block(lerp(a,b,.5),sub(b,a),mul(Y,.088),mul(spireN(k),.14),mul(T.stone,.85),SLATE);
        }
      }else if(i<posts&&!gone(s+LP/posts))skip(4);
    }
    for(let i=0;i<4;i++){
      const p=-LP*1.05+2.1*LP*i/4,q=-LP*1.05+2.1*LP*(i+1)/4;
      if(gone(p)||gone(q))continue;
      spirePrism([spireFace(k,3.1,cut(3.1,p+.005),G+1.03),spireFace(k,3.1,cut(3.1,q-.005),G+1.03),
        spireFace(k,3.42,cut(3.42,q-.005),G+1.0),spireFace(k,3.42,cut(3.42,p+.005),G+1.0)],.18,mul(T.stone,rnd(.78,1.05)));
    }
    // A pinnacle at the corner, two of them broken off.
    const pc=at(at(base,vdir,3.25/cos(PI/8)),Y,G+1.03),stub=[3,6].includes(k);
    block(at(pc,Y,.136),mul(vdir,.3),mul(Y,.332),mul(vt,.3),mul(T.stone,.9),SLATE);
    lathe(pc,[[.122,-.263],[.181,-.205],[.209,-.147],[.209,-.044],[.233,-.014],[.233,.03],[.131,.071]],8,T.stone,SLATE);
    if(stub){
      skip(13); // Sets where the icicles below hang.
      aside(farSeed('spire/pin'+k),()=>spirePinSocket(pc,vdir,vt));
      continue;
    }
    skip(59); // Preserve the sequence of broken bays and hanging ice.
    aside(farSeed('spire/spike'+k),()=>spirePinnacle(pc,vdir,vt,k===7));
  }
  // The cornice over the lantern, with dentils under it.
  for(let k=0;k<8;k++){
    const L=2.0*SPIRE_T;
    spirePrism([spireFace(k,1.8,cut(1.8,-1.8*SPIRE_T),G+4.15),spireFace(k,1.8,cut(1.8,1.8*SPIRE_T),G+4.15),
      spireFace(k,2.2,cut(2.2,2.2*SPIRE_T),G+4.02),spireFace(k,2.2,cut(2.2,-2.2*SPIRE_T),G+4.02)],.3,mul(T.stone,rnd(.75,.95)));
    for(let s=-L+.12;s<L-.05;s+=.27)block(spireFace(k,2.02,s,G+3.78),mul(spireU(k),.11),mul(Y,.12),mul(spireN(k),.16),mul(T.stone,.8),SLATE);
  }
  // The bell: a beam across the top of the stairwell from the newel to the wall, the
  // bell hung from it in an iron strap, its clapper and a frayed rope hanging into the well.
  const P=spirePolar;
  beam(P(.15,340,G+2.6),P(spireReach(1.55,340),340,G+2.6),.16,.2,T.wood,WOOD);
  const hang=P(.95,340,G+2.48);
  spireBell(at(hang,Y,-.55));
  tube(at(hang,Y,-.05),at(hang,Y,.13),.05,.05,T.iron,IRON,6);
  // A forged saddle follows the headstock. Tie its cheeks through
  // the timber and let the crown of the bell into a bronze socket.
  aside(farSeed('spire/headstock'),()=>{
    const u=dir(340*PI/180),v=cross(Y,u),bronze=tint(0x9e7d4f);
    const q=(x,y,z)=>at(at(at(hang,u,x),v,z),Y,y);
    lathe(hang,[[.068,-.019],[.089,-.01],[.084,.009],[.056,.024],[.05,.051]],10,bronze,BRASS);
    for(const s of [-1,1]){
      block(q(0,.121,s*.104),mul(u,.133),mul(Y,.173),mul(v,.018),T.iron,IRON);
      beam(q(0,.046,s*.104),q(0,.026,s*.039),.018,.124,T.iron,IRON);
      for(const y of [.087,.161])tube(q(0,y,s*.1),q(0,y,s*.126),.027,.018,bronze,BRASS,7,true);
    }
    block(q(0,.205,0),mul(u,.134),mul(Y,.018),mul(v,.227),T.iron,IRON);
    // A binding around the rope just below the clapper.
    lathe(at(hang,Y,-.728),[[.013,0],[.024,.008],[.023,.062],[.013,.072]],7,bronze,BRASS);
  });
  tube(at(hang,Y,.016),at(hang,Y,-.54),.023,.018,T.iron,IRON,5);
  lump(at(hang,Y,-.58),[.061,.072,.061],T.iron,IRON,6,3,.05);
  farMoulding([at(hang,Y,-.61),add(hang,[.02,-1.2,.01]),add(hang,[-.03,-1.9,.04]),add(hang,[.01,-2.22,.02])],.014,T.rope,CLOTH,4);
  const end=add(hang,[.01,-2.22,.02]);
  aside(seed,()=>tube(at(end,Y,.026),at(end,Y,-.005),.019,.021,mul(T.rope,.71),CLOTH,7,true));
  for(let i=0;i<5;i++)tube(end,add(end,[rnd(-.06,.06),-rnd(.08,.16),rnd(-.06,.06)]),.004,.001,T.rope,CLOTH,3);
}

// Both the good and broken corners carry the same square plinth.
// Above the ledge a battered octagonal shaft steps into a lead cap.
// Keep the leaning shaft seated inside both collars.
function spirePinnacle(o,u,v,lean){
  const T=spireTone,pale=mul(T.stone,1.24),brass=tint(0x91704c);
  const base=at(o,Y,.322),head=add(at(o,Y,.846),lean?[.1,0,.06]:[0,0,0]);
  for(const [y,h,w,col] of [[.264,.048,.334,T.stone],[.31,.056,.361,pale]]){
    block(at(o,Y,y),mul(u,w),mul(Y,h),mul(v,w),col,SLATE);
  }
  lathe(base,[[.173,0],[.136,.074],[.137,.107],[.105,.137]],8,T.stone,SLATE);
  tube(base,head,.13,.101,T.stone,SLATE,8,false,PI/8);
  lathe(head,[[.096,-.112],[.141,-.065],[.149,-.019],[.186,-.001],[.186,.043],
    [.137,.089],[.104,.128],[.029,.548],[0,.613]],8,T.stone,SLATE);
  for(const axis of [u,v])for(const s of [-1,1]){
    const p=at(at(head,axis,.068*s),Y,.219);
    tube(p,at(at(p,Y,.104),axis,.061*s),.045,.018,pale,SLATE,5,true);
  }
  lathe(at(head,Y,.514),[[.032,0],[.052,.041],[.033,.081],[.062,.129],[.041,.181],[0,.237]],7,brass,BRASS);
}

// Above the gallery these two fractures are at eye level. The shank
// of each old pinnacle ends in a ragged edge round a bent iron fixing.
function spirePinSocket(o,u,v){
  const stone=tint(0x6c6760),cut=tint(0x9b9483),iron=tint(0x634339);
  const p=(x,y,z)=>at(at(at(o,u,x),Y,y),v,z);
  for(const [y,h,w,c] of [[.26,.043,.343,stone],[.319,.073,.366,cut],[.365,.029,.302,stone]]){
    block(p(0,y,0),mul(u,w),mul(Y,h),mul(v,w),c,SLATE);
  }
  const corners=[[-1,-.74],[-.74,-1],[.08,-1],[.74,-1],[1,-.74],[1,.159],
    [1,.74],[.74,1],[-.24,1],[-.74,1],[-1,.74],[-1,-.217]];
  const edge=corners.map(([x,z])=>p(.126*x,rnd(.419,.541)+x*.026,.126*z));
  const centre=p(0,.411,0);
  for(let i=0;i<edge.length;i++){
    const a=edge[i],b=edge[(i+1)%edge.length];
    const side=norm(cross(Y,sub(b,a)));
    const foot=q=>at(q,Y,o[1]+.374-q[1]);
    face(foot(a),foot(b),b,a,side,stone,SLATE,hypot(...sub(a,b)),.12);
    const n=norm(cross(sub(b,centre),sub(a,centre)));
    spireTri(centre,b,a,n,mul(cut,rnd(.68,1.04)),SLATE);
  }
  const pin=p(.012,.542,.021),tip=p(-.068,.593,.022);
  tube(p(.014,.388,.027),pin,.017,.014,iron,IRON,6);
  tube(pin,tip,.014,.012,iron,IRON,6,true);
  for(const s of [-1,1]){
    tube(p(.017,.178,s*.146),p(.017,.178,s*.177),.046,.039,iron,IRON,7,true);
  }
}

// A bronze armillary, fixed to the outer face of the coping across from
// the landing. Looking through its clear centre from the middle of the
// gallery lines it up with the eye in the sky. The sight line comes from
// the same direction as the moon itself, without a second sky or sprite.
function spireArmillary(G){
  const brass=tint(0xc79a5e),iron=tint(0x373334),verdigris=tint(0x5c7262);
  const N=farMoon,U=norm(cross(N,Y)),V=norm(cross(U,N));
  const mid=at(spireFace(6,2.47,0,G+1.6),N,1.37);
  const point=(x,y,d=0)=>at(at(at(mid,U,x),V,y),N,d);
  const radius=.418;
  const ring=(r,tilt,turn,thick,colour,k=28)=>{
    const a=at(mul(U,cos(turn)),V,sin(turn));
    const b=at(mul(cross(a,N),cos(tilt)),N,sin(tilt));
    const path=[];
    for(let i=0;i<=k;i++){
      const t=i*TAU/k;
      path.push(at(at(mid,a,r*cos(t)),b,r*sin(t)));
    }
    wire(path,thick,colour,BRASS,4);
    if(tilt)for(const s of [-1,1]){
      const p=at(mid,a,r*s);
      tube(p,at(mid,a,.442*s),.016,.021,brass,BRASS,6,true);
    }
  };
  // Both oblique rings leave the pupil unobstructed.
  ring(radius,0,0,.021,brass);
  ring(.382,.987,.382,.015,verdigris,24);
  ring(.355,-1.079,-1.189,.013,brass,24);
  for(let j=0;j<24;j++){
    const a=j*PI/12,mark=(r,d)=>point(cos(a)*r,sin(a)*r,d);
    const long=j%3===0;
    tube(mark(radius+.013,0),mark(long?.348:.382,0),long?.014:.009,.004,brass,BRASS,5);
    if(long){
      tube(mark(radius,-.041),mark(radius,.039),.023,.025,iron,IRON,6,true);
      tube(mark(radius,-.039),mark(radius,-.051),.019,.014,[.081,.24,.281],LAMP,6,true);
    }
  }
  // Saddle let into the real slope of the parapet. Its two stays meet
  // the ring below the equator, clear of the walkway and far from the
  // viewing point. Rivets follow the slope rather than floating on it.
  for(const s of [-1,1]){
    const x=mid[0]-farSpire.x+s*.292;
    const q=(a,h=0)=>spireFace(6,a,x,G+1.03-.03*(a-3.1)/.32+h);
    const end=point(s*.292,-.299);
    beam(q(3.106,.018),q(3.747,.018),.066,.123,iron,IRON);
    beam(q(3.348,-.364),q(3.747,.018),.051,.088,iron,IRON);
    beam(q(3.745,.024),end,.059,.067,verdigris,BRASS);
    wire([q(3.424,.036),lerp(q(3.554,.199),end,.137),end],.021,brass,BRASS,5);
    for(const a of [3.161,3.372]){
      tube(q(a,.043),q(a,.082),.035,.024,brass,BRASS,6,true);
    }
  }
}

// A hollow casting, split on the side facing the stair. The seam wanders
// through both skins, exposing metal all the way through the lower lip.
function spireBell(base){
  const bronze=tint(0x746247),edge=tint(0xba9459),inside=tint(0x392f25),K=22;
  // radius, height, angle of the break, half-gap in radians
  const profile=[[.332,0,3.65,.052],[.335,.025,3.66,.048],[.312,.046,3.64,.042],
    [.293,.062,3.62,.04],[.294,.077,3.63,.04],[.248,.137,3.78,.036],
    [.222,.205,3.68,.03],[.206,.255,3.8,.022],[.196,.344,3.77,0],
    [.197,.404,3.77,0],[.209,.41,3.77,0],[.205,.432,3.77,0],
    [.187,.444,3.77,0],[.174,.481,3.77,0],[.102,.535,3.77,0],[.032,.554,3.77,0]];
  const skin=inset=>profile.map(([r,h,a,g])=>Array.from({length:K+1},(_,i)=>{
    const f=a+g+(TAU-2*g)*i/K;
    return at(at(base,Y,h),dir(f),r-inset);
  }));
  const outer=skin(0),inner=skin(.023);
  for(let j=1;j<profile.length;j++){
    const [r,y]=profile[j],[r0,y0]=profile[j-1],band=j===1||j===4||j===11;
    for(let i=0;i<K;i++){
      const wall=(rings,col,sign)=>{
        const a=rings[j-1][i],b=rings[j][i],c=rings[j][i+1],d=rings[j-1][i+1];
        const normal=q=>mul(norm([q[0]-base[0],(r0-r)*(r-(sign<0?.023:0))/(y-y0),q[2]-base[2]]),sign);
        const left=normal(b),right=normal(c);
        for(const p of (sign>0?[a,b,c,a,c,d]:[a,c,b,a,d,c])){
          const start=p===a||p===b;
          V(p,start?left:right,(start?i:i+1)/K*1.45,p[1]-base[1],col,BRASS);
        }
      };
      wall(outer,band?edge:bronze,1);
      wall(inner,inside,-1);
      if(j===1)face(outer[0][i],inner[0][i],inner[0][i+1],outer[0][i+1],mul(Y,-1),edge,BRASS,.09,.023);
    }
    if(profile[j-1][3]>0)for(const i of [0,K]){
      const a=outer[j-1][i],b=outer[j][i],c=inner[j][i],d=inner[j-1][i];
      face(a,b,c,d,mul(norm(cross(sub(b,a),sub(d,a))),i?1:-1),inside,BRASS,.07,.023);
    }
  }
  // A run of cast foliage on the shoulder. Take the roots from the
  // two unbroken rings of the bell, just over the tip of the crack.
  for(let i=0;i<K;i++){
    const heel=lerp(outer[8][i],outer[8][i+1],.5),tip=lerp(outer[9][i],outer[9][i+1],.5);
    const u=norm(sub(outer[8][i+1],outer[8][i])),out=cross(Y,u);
    for(const side of [-1,1])
      carvedLeaf(at(heel,Y,.003),at(at(tip,Y,-.008),u,.021*side),mul(u,.008),.006,out,edge);
    carvedLeaf(at(heel,Y,.012),at(tip,Y,-.001),mul(u,.009),.011,out,bronze);
  }
}

// ---- The crown: the needle over the cornice, broken off below its point, with two of its
// ribs standing on as prongs that lean apart and a piece of the arch between them.
function spireCrown(F,G){
  const T=spireTone,S=farSpire,y0=G+4.15,y1=S.crown,base=1.85,slope=base/11;
  const ap=y=>base*(1-(y-y0)/11);
  const courses=Math.round((y1-y0)/.38);
  for(let c=0;c<courses;c++){
    const h0=y0+(y1-y0)*c/courses,h1=y0+(y1-y0)*(c+1)/courses,last=c>=courses-2;
    for(let k=0;k<8;k++){
      const n=norm(add(spireN(k),mul(Y,slope)));
      let top=h1;
      if(c===courses-1)top=h0+(h1-h0)*rnd(.15,1);
      const a0=ap(h0),a1=ap(top),L0=a0*SPIRE_T,L1=a1*SPIRE_T;
      face(spireFace(k,a0,-L0,h0),spireFace(k,a0,L0,h0),spireFace(k,a1,L1,top),spireFace(k,a1,-L1,top),n,T.core,SLATE,2*L0,top-h0,rnd(0,8),rnd(0,8));
      // Two stones to a face, laid on the slope.
      const mid=rnd(-.3,.3)*L0;
      for(const [p,q] of [[-1,mid/L0],[mid/L0,1]]){
        if(last&&rnd()<(c===courses-1?.45:.18))continue;
        const g=.008,b0=a0+.002,b1=a1+.002,s0=p*L0+g,s1=q*L0-g,t0=p*L1+g,t1=q*L1-g;
        spireSlab([spireFace(k,b0,s0,h0+g),spireFace(k,b0,s1,h0+g),spireFace(k,b1,t1,top-g),spireFace(k,b1,t0,top-g)],n,.05,
          spireStain(mul(T.stone,rnd(.7,1.05)),spireFace(k,a0,0,h0)));
      }
    }
    // Crockets up the ribs.
    if(c%2===1&&!last)for(let k=0;k<8;k++){
      const v=spirePolar(ap(h1)/cos(PI/8)+.06,k*45+22.5,h1),out=dir((k*45+22.5)*PI/180);
      lump(v,[.11,.08,.11],mul(T.stone,.9),SLATE,6,3,.2);
      tube(v,add(v,add(mul(out,.16),[0,.12,0])),.05,.02,mul(T.stone,.85),SLATE,4);
    }
  }
  // Rubble filling the hollow at the break.
  const cap=ap(y1)-.12;
  lathe([S.x,y1-.45,S.z],[[cap,0],[cap*.7,.18],[0,.26]],8,mul(T.core,1.4),SLATE);
  for(let i=0;i<6;i++){const f=rnd(0,TAU),r=rnd(0,cap*.7);lump([S.x+cos(f)*r,y1-.25,S.z+sin(f)*r],[.18,.1,.16],mul(T.stone,.6),SLATE,6,3,.25)}
  // The prongs, from the west and east faces at the break, as in the puddles.
  const prong=(from,tip,bow,count,w0,w1,broken)=>{
    const pts=[];
    for(let i=0;i<=count;i++){
      const t=i/count,p=lerp(from,tip,t);
      pts.push(add(p,mul(bow,sin(PI*t))));
    }
    for(let i=0;i<count;i++){
      const w=mix(w0,w1,i/count),a=lerp(pts[i],pts[i+1],-.014),b=lerp(pts[i],pts[i+1],1.014);
      const shift=[rnd(-.025,.025),0,rnd(-.025,.025)];
      beam(add(a,shift),add(b,shift),w,w*.9,spireStain(mul(T.stone,rnd(.7,1)),a),SLATE);
      if(i%2===1&&i<count-1)lump(add(pts[i],mul(norm(bow),w*.6)),[.09,.07,.09],mul(T.stone,.9),SLATE,6,3,.2);
    }
    if(broken)lump(pts[count],[w1*.6,w1*.4,w1*.6],mul(T.stone,.8),SLATE,6,3,.3);
    return pts;
  };
  const left=prong([S.x-.82,y1-.35,S.z],[S.x-1.45,y1+7,S.z+.1],[-.32,0,0],9,.6,.3,false);
  prong([S.x+.82,y1-.35,S.z],[S.x+1.25,y1+5.2,S.z-.1],[.24,0,0],7,.6,.36,true);
  // The springing of the arch between them, broken a little short of the middle, and an
  // iron rod bent down from it.
  const from=left[8],span=[from,add(from,[.5,.42,-.02]),add(from,[.95,.62,-.04]),add(from,[1.18,.66,-.05])];
  for(let i=1;i<span.length;i++)beam(span[i-1],span[i],.38-.05*i,.35-.05*i,mul(T.stone,rnd(.75,.95)),SLATE);
  wire([span[3],add(span[3],[.15,.1,0]),add(span[3],[.3,-.35,.05]),add(span[3],[.22,-.95,.1])],.02,T.iron,IRON,4);
}

// ---- The ring: standing stones round the spire at about 13.5 m, with gaps where the
// tracks pass, two portal stones toward the ruin, a recumbent toward the moon between two
// tall flankers, two fallen and one snapped.
const spireStones=[
  [81,3.7,.62,.36],[109,3.9,.66,.38],[128,2.6,.5,.33],[147,3,.55,.34,'fallen'],[166,2.3,.48,.32,'lean'],
  [186,2.9,.56,.35],[228,3.2,.58,.36,'snapped'],[247,2.5,.5,.32],[284,3.5,.6,.37],[296,1.45,1.75,.5,'recumbent'],
  [308,3.3,.58,.36],[345,2.7,.52,.34,'lean'],[3,2.2,.47,.3],[21,2.6,.5,.33,'fallen'],[39,2.4,.5,.32],[57,2.8,.55,.35]
];
// Each eye has a low step in the snow for the seven tallow lights.
function spireVotiveStep(x,z,y){
  const T=spireTone;
  const tier=(w,d,drop,thick,bevel,col,m=SLATE)=>{
    const top=[];
    for(const s of [-1,1]){
      top.push([x+s*(w-bevel),y-drop,z+s*d],[x+s*w,y-drop,z+s*(d-bevel)],
               [x+s*w,y-drop,z-s*(d-bevel)],[x+s*(w-bevel),y-drop,z-s*d]);
    }
    spirePrism(top,thick,col,m,true);
  };
  tier(.475,.114,.048,.271,.031,mul(T.core,1.51));
  tier(.487,.122,.036,.016,.033,tint(0x795a3c),BRASS);
  tier(.497,.132,0,.039,.041,tint(0x524c4c));
}
function spireRing(){
  const S=farSpire,T=spireTone;
  spireStones.forEach(([deg,H,W,D,kind],i)=>aside(farSeed('spire stone '+i),()=>{
    const r=13.5+rnd(-.35,.35),t=deg*PI/180,x=S.x+r*cos(t),z=S.z+r*sin(t),g=farGround(x,z);
    const out=[cos(t),0,sin(t)],along=[-sin(t),0,cos(t)];
    if(i<2)aside(6701+i,()=>{
      // The first pair of stones wears the same sign as the burned lintel.
      const h=g+H*.61;
      const front=z+D*1.23;
      // Pin the brass to the body of the stone at all three points.
      // Their front faces sit beyond the angled, irregular rock.
      aside(farSeed('spire/pins'+i),()=>{
        for(const f of [-1,0,1]){
          const s=x+f*W*.68;
          tube([s,h,z],[s,h,front],f?.04:.111,f?.024:.085,T.iron,IRON,6,true);
        }
      });
      votive([x,h,front],W*1.36,[.067,.28,.41]);
      for(const s of [-1,1]){
        const end=[x+s*W*.68,h,front];
        wire([[x+s*.12,h+.53,z],end,[x+s*.12,h-.58,z]],.013,T.bronze);
      }
      const step=g+.205;
      aside(seed,()=>spireVotiveStep(x,front+.105,step));
      for(let j=-3;j<=3;j++){
        const a=x+j*.133,b=front+.04+rnd(0,.13);
        const height=rnd(.1,.27);
        lathe([a,step,b],[[.053,-.002],[.058,.004],[.052,.011],[.049,.012],[.047,.008],[0,.008]],
          9,tint(0x967149),BRASS);
        taper(a,step+.008,b,height,j%2?null:[.5,1.7,3.7]);
      }
      farLight([x,g+.38,front+.12],[.36,.62,1.09],2.35);
    });
    const sh={H,W,D,seed:rnd(0,100),tilt:kind==='recumbent'?rnd(-.03,.03):rnd(-.32,.32),taper:kind==='recumbent'?.04:rnd(.08,.24),
      col:mul(pick([T.ring,T.ring,T.lichen]),rnd(.75,1.05))};
    // The two that wear the eye stand nearest and in the lamplight: more beds, and a
    // darker, wetter face, so that the lamp behind them does not bleach it.
    if(i<2){sh.beds=7;sh.pale=.35;sh.col=mul(sh.col,.72)}
    if(kind!=='recumbent')aside(farSeed('spire/shoulder'+i),()=>{sh.shoulder=pick([-1,1])*rnd(.08,.16)*H*(i<2?.6:1)});
    if(kind==='fallen'){
      // Lying on its face where it fell outward, sunk a little, a hollow where its foot stood.
      const lay=norm(add(out,mul(along,rnd(-.4,.4)))),side=norm(cross(Y,lay)),c=at([x,0,z],lay,H*.4);
      c[1]=farGround(c[0],c[2])+D*.45;
      spireMonolith(sh,at(c,lay,-H/2),lay,side,{});
      lump([x,g-.14,z],[W*.9,.2,D*1.5],mul(T.core,1.6),SOIL,8,3,.2);
      const a=at(c,lay,-H*.48),b=at(c,lay,H*.48);
      farWall(a[0],a[2],b[0],b[2],W*1.9,c[1]-1,c[1]+D);
      spireShards(x,z,W,sh.col);
      return;
    }
    const axis=kind==='lean'?norm(add(Y,mul(out,rnd(.16,.22)))):norm(add(Y,[rnd(-.03,.03),0,rnd(-.03,.03)]));
    if(kind==='snapped'){
      const cut=.42;
      spireMonolith(sh,[x,g,z],axis,along,{to:cut,sink:.5});
      // The upper part lies beside its stump, broken end toward it.
      const lay=norm(add(along,mul(out,.5))),side=norm(cross(Y,lay)),c=at([x,0,z],lay,W+.2+H*(1-cut)/2);
      c[1]=farGround(c[0],c[2])+D*.55;
      spireMonolith(sh,at(c,lay,-H*(1+cut)/2),lay,side,{from:cut});
      farPillar(x,z,W*.9,g-1,g+H*cut);
      const a=at(c,lay,-H*(1-cut)/2),b=at(c,lay,H*(1-cut)/2);
      farWall(a[0],a[2],b[0],b[2],W*1.9,c[1]-1,c[1]+D);
    } else {
      const crown=spireMonolith(sh,[x,g,z],axis,along,{sink:.5,band:[128,166,186,247,284,308,345,39].includes(deg)});
      if(i<2)aside(farSeed('spire/cup and ring'+i),()=>spireCupAndRing(crown.world,x,g+H*.61,sh.col));
      if(kind==='recumbent'){
        const a=at([x,0,z],along,-W*.9),b=at([x,0,z],along,W*.9);
        farWall(a[0],a[2],b[0],b[2],D*2.1,g-1,g+H);
        // Cup marks pecked into its top, and an iron cup with a cold flame in it.
        // Sample the actual ridged top so the cup never hangs above it.
        for(let j=0;j<5;j++){
          const r=crown.rim[floor(rnd(0,crown.rim.length))],p=lerp(crown.mid,r,rnd(.2,.88));
          lump(at(p,Y,-.009),[.07,.02,.07],mul(sh.col,.45),ROCK,7,2,.05);
        }
        const cup=at(lerp(crown.mid,crown.rim[0],.4),Y,-.009);
        const rim=tint(0xb99753);
        lathe(cup,[[0,-.025],[.084,-.025],[.084,.013],[.078,.021],[.053,.026],
          [.09,.08],[.08,.09],[.07,.087],[.063,.063],[0,.063]],16,T.iron,IRON);
        lathe(cup,[[.088,.076],[.094,.079],[.091,.086],[.08,.088]],16,rim,BRASS);
        lathe(cup,[[.084,.006],[.087,.008],[.087,.013],[.079,.018]],16,rim,BRASS);
        lathe(cup,[[.013,.06],[.008,.089],[0,.091]],6,T.wood,CHAR);
        aside(seed,()=>{
          // Two high handles, like the ribs of the broken crown.
          for(const s of [-1,1]){
            const p=(w,y)=>at(at(cup,along,s*w),Y,y);
            farMoulding([p(.067,.054),p(.109,.061),p(.139,.099),p(.113,.132),p(.09,.109),p(.083,.078)],
              .008,rim,BRASS,5);
            tube(p(.113,.122),p(.113,.149),.013,.003,rim,BRASS,6,true);
          }
          candleFlame(at(cup,Y,.082),.137,.033,T.flame,.46,10);
        });
        skip(13); // the previous six-sided flame
        farLight(at(cup,Y,.2),[.5,.8,1.25],3.6);
      } else farPillar(x,z,max(W,D)*.85,g-1,g+H);
    }
    // The candles have thawed most of it from the first pair.
    spireDrift(x,z,W,kind==='recumbent'?D:D*1.15,along,kind==='recumbent'?1.5:i<2?.32:1);
    spireShards(x,z,W,sh.col);
  }));
}
// Rings pecked into the face of a stone round (x, y), older than the brass eye pinned over
// them: two grooves between worn lips, broken where the stone has flaked. They follow the
// stone's own surface, found by looking for it along z.
function spireCupAndRing(world,x,y,col){
  const cols=world[0].length,tris=[];
  for(let i=1;i<world.length;i++)for(let j=0;j<cols;j++){
    const a=world[i-1][j],b=world[i-1][(j+1)%cols],c=world[i][(j+1)%cols],d=world[i][j];
    for(const t of [[a,b,c],[a,c,d]])if(max(t[0][1],t[1][1],t[2][1])>y-.6&&min(t[0][1],t[1][1],t[2][1])<y+.6)tris.push(t);
  }
  const depth=(px,py)=>{
    let z=-Infinity;
    for(const [a,b,c] of tris){
      const w=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
      if(abs(w)<1e-9)continue;
      const u=((px-a[0])*(c[1]-a[1])-(c[0]-a[0])*(py-a[1]))/w,v=((b[0]-a[0])*(py-a[1])-(px-a[0])*(b[1]-a[1]))/w;
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)z=max(z,a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]));
    }
    return z;
  };
  // Lip, groove, lip ... from under the brass out to where the last lip dies into the face.
  const profile=[[.16,.018],[.205,.02],[.226,-.006],[.25,-.006],[.272,.024],[.312,.022],[.334,-.006],[.36,-.006],[.384,.022],[.42,.017],[.455,-.014]];
  const k=30,base=depth(x,y);
  const rows=profile.map(([r,h],j)=>Array.from({length:k},(_,i)=>{
    const a=i/k*TAU,q=r*(1+.035*(farNoise(cos(a)*2+x,sin(a)*2+j*.2)-.5)),px=x+q*cos(a)*.93,py=y+q*sin(a);
    // Weather has taken stretches of the outer lips.
    const gone=j>6?smooth(.5,.66,farNoise(cos(a)*1.7+x*3,sin(a)*1.7)):0,z=depth(px,py);
    return [px,py,(z>base-.2?z:base-.2)+mix(h,-.012,gone)];
  }));
  weatheredSkin(rows,(j,i,q)=>mul(col,(profile[j][1]<0?.32:j<10?1.25:.9)*(.7+.6*farNoise(q[0]*9,q[1]*9))),ROCK,{loop:true});
}
// Frost-split shards and flakes round a stone's foot.
function spireShards(x,z,W,col){
  for(let j=0,n=rnd(5,10);j<n;j++){
    const f=rnd(0,TAU),d=rnd(W*.9,W*2.6),p=[x+cos(f)*d,0,z+sin(f)*d];
    p[1]=farGround(p[0],p[2])+.013;
    if(rnd()<.6)lump(p,[rnd(.06,.2),rnd(.04,.1),rnd(.06,.18)],mul(col,rnd(.7,1)),ROCK,5,3,.28);
    else block(p,mul(dir(rnd(0,TAU),rnd(-.2,.2)),rnd(.12,.3)),[0,rnd(.025,.05),0],mul(dir(rnd(0,TAU)),rnd(.08,.2)),mul(col,rnd(.7,1)),ROCK);
  }
}
// A standing stone, or the part of one from 'from' to 'to' (fractions of its height H). Its
// section is a slab W across and D through, squared off with uneven flat faces. It was split
// along its bedding, so it is built of beds that stand a little proud of one another or have
// flaked back, with chips off the arrises, a crack working down from the head and one
// shoulder gone. A broken end is rough. It runs along axis from origin, with its width along
// 'across'; sink is how far its foot goes into the ground.
function spireMonolith(sh,origin,axis,across,{from=0,to=1,sink=0,band=false}){
  const cols=24,{H,W,D,seed,shoulder=0}=sh,through=norm(cross(across,axis));
  const angle=j=>j/cols*TAU,edge=v=>Math.sign(v)*abs(v)**.4;
  // Where the rows lie: a pair close together at each ledge, and one between ledges.
  const beds=sh.beds||5,fs=[0],bedOf=[0],draw={};
  aside(farSeed('spire/beds'+seed+from),()=>{
    let last=0;
    for(let b=0;b<beds;b++){
      const f=(b+.75+rnd(-.28,.28))/(beds+.3);
      fs.push((last+f)/2,f-.006,f+.006);bedOf.push(b,b,b+1);last=f;
    }
    fs.push((last+1)/2,1);bedOf.push(beds,beds);
    // Chips by row and arris, and the crack's column on one of the broad faces.
    draw.chips=fs.map(()=>[0,1,2,3].map(()=>rnd()<.34?rnd(.05,.17):rnd(0,.03)));
    draw.crack=pick([5,7,17,19]);draw.deep=rnd(.05,.15);
  });
  const rows=fs.length-1;
  // Each column's offset from a plain slab: broad flat faces, then a little roughness.
  const facet=j=>{const p=angle(j);return 1+.13*(farNoise(seed+cos(p)*1.1,seed*.7+sin(p)*1.1)-.5)*2};
  const broken=(j,at)=>at*H+.16*(farNoise(seed*1.3+cos(angle(j))*2.4,sin(angle(j))*2.4)-.5)*2;
  const crest=j=>{
    const p=angle(j),ex=edge(cos(p));
    return H*(.97-.06*(farNoise(seed+cos(p)*1.7,4+sin(p)*1.7)))+sh.tilt*ex*W-.1*max(0,farNoise(seed*2+cos(p)*3,sin(p)*3)-.6)
      -abs(shoulder)*smooth(.42,.8,ex*Math.sign(shoulder))-(j===draw.crack?draw.deep*.8:0);
  };
  const bottom=j=>from>0?broken(j,from):-sink,top=j=>to<1?broken(j,to):crest(j);
  const point=(j,y,inset=1,i=-1)=>{
    const p=angle(j),c=cos(p),s=sin(p),hn=clamp(y/H,0,1);
    const swell=(1+.07*sin(PI*min(1,hn*1.3))-sh.taper*hn)*facet(j)*inset;
    let rough=1+.05*(farNoise(seed+c*2.3,y*.9+s*2.3)-.5)*2-.05*max(0,sin(p*9+seed))**6*smooth(.35,1,hn);
    if(i>=0){
      const b=bedOf[i];
      rough-=.13*smooth(.35,.75,farNoise(seed+b*3.7+c*1.2,b*5.1+s*1.2));
      // Arrises are the columns at 45 degrees. A chip takes a little of its neighbours too.
      const q=((j-3)%6+6)%6,near=min(q,6-q),corner=floor(((j+1)%cols)/6)%4;
      if(near<2)rough-=draw.chips[i][corner]*(near?.4:1)*(sh.beds?.6:1);
      if(j===draw.crack&&from===0&&to===1)rough-=draw.deep*smooth(.38,.95,hn);
    }
    return [edge(c)*W*swell*rough,y,edge(s)*D*swell*rough];
  };
  const grid=[];
  for(let i=0;i<=rows;i++)grid.push(Array.from({length:cols},(_,j)=>point(j,mix(bottom(j),top(j),fs[i]),1,i)));
  // The worn top: a ring drawn in and up, then its middle; a broken end is flatter.
  const lid=(end,inset,rise)=>{
    const ring=Array.from({length:cols},(_,j)=>{const q=point(j,end(j),inset);q[1]+=rise;return q});
    const mid=mul(ring.reduce((a,q)=>add(a,q),[0,0,0]),1/cols);
    mid[1]+=rise*.6;
    return [ring,Array.from({length:cols},()=>mid)];
  };
  const toWorld=q=>add(origin,add(add(mul(across,q[0]),mul(axis,q[1])),mul(through,q[2])));
  let rings=grid;
  if(to>=1){const [r,m]=lid(top,.72,.06);rings=[...rings,r,m]}
  else{const [r,m]=lid(top,.55,.02);rings=[...rings,r,m]}
  if(from>0){const [r,m]=lid(bottom,.55,-.02);rings=[m,r,...rings]}
  const world=rings.map(r=>r.map(toWorld)),R=world.length;
  const centre=toWorld([0,(from+to)*H/2,0]);
  const N=world.map((r,i)=>r.map((q,j)=>{
    const a=world[i][(j+1)%cols],b=world[i][(j+cols-1)%cols],c=world[min(R-1,i+1)][j],d=world[max(0,i-1)][j];
    // Outward is away from the stone's axis, and toward its ends near them.
    const onAxis=at(origin,axis,dot(sub(q,origin),axis)),away=add(sub(q,onAxis),mul(sub(q,centre),.15));
    let n=cross(sub(c,d),sub(a,b));
    n=hypot(...n)<1e-9?norm(away):norm(n);
    return dot(n,away)<0?mul(n,-1):n;
  }));
  // Darker and damp near the ground, paler where it broke or lately flaked, streaked under the
  // ledges, with crusts of pale lichen and rime on the side the wind comes from.
  const fresh=(i)=>(from>0&&i<2)||(to<1&&i>=R-2),crust=tint(0x9a9a84),moss=mul(spireTone.lichen,.95);
  const colour=(i,j,q)=>{
    const y=q[1]-farGround(q[0],q[2]),n=N[i][j];
    if(fresh(i))return mul(sh.col,1.2);
    let c=mul(sh.col,(.5+.5*smooth(-.1,1.2,y))*(1+.55*(farNoise(q[0]*2.6-seed,q[1]*2.6+q[2])-.5))*(.8+.3*farNoise(seed+(q[0]+q[2])*4.5,q[1]*.5)));
    c=lerp(c,moss,.38*smooth(.55,.72,farNoise(q[0]*1.4+seed,q[2]*1.4+q[1]*.9)));
    c=lerp(c,crust,.75*(sh.pale??1)*smooth(.66,.74,farNoise(q[0]*4.1+seed*2,q[1]*3.4+q[2]*4.1)));
    const wind=smooth(.1,.9,-.55*n[0]-.75*n[2]+.35*n[1]);
    c=lerp(c,spireTone.ice,.3*(sh.pale??1)*wind*smooth(.42,.7,farNoise(q[0]*3.3+q[2]*3.3,q[1]*2.2+seed)));
    if(to===1&&i>=R-2)c=lerp(c,spireTone.ice,.5*smooth(.28,.84,farNoise(q[0]*4+seed,q[2]*4)));
    // Lamp soot on the side of the first pair that faces the tower.
    if(sh.beds)c=mul(c,1-.5*smooth(.1,.8,-n[2])*(.6+.4*farNoise(q[0]*2.2,q[1]*1.3+seed)));
    return c;
  };
  const tones=world.map((r,i)=>r.map((q,j)=>colour(i,j,q)));
  if(band)aside(farSeed('spire/seals'+seed),()=>spireSeals(world,N,axis));
  // A facet that turns sharply from its neighbours keeps its own normal, so ledges, chips and
  // the crack stay crisp while the worn faces between them stay soft.
  const facetAt=(...t)=>{
    const p=t.map(([a,b])=>world[a][b%cols]),n=norm(cross(sub(p[1],p[0]),sub(p[2],p[0]))),raw=t.some(([a])=>fresh(a));
    // The ends are mapped flat, so the grain does not run in to their middle points.
    const cap=from>0&&t.some(([a])=>a<2)||t.some(([a])=>a>=R-2);
    for(const [a,b] of t){
      const v=N[a][b%cols],d=dot(v,n),m=raw||d<.2?n:d<.93?norm(lerp(v,n,.85)):v;
      const q=world[a][b%cols],flat=sub(q,origin);
      V(q,m,cap?dot(flat,across):b/cols*4*(W+D),cap?dot(flat,through):dot(flat,axis),tones[a][b%cols],ROCK);
    }
  };
  // Cap centres are single points, so only a fan survives there. Through is across × axis, so
  // going up the stone before going round it winds both halves outward.
  for(let i=0;i<R-1;i++)for(let j=0;j<cols;j++){
    if(i!==0||from===0)facetAt([i,j],[i+1,j+1],[i,j+1]);
    if(i!==R-2)facetAt([i,j],[i+1,j],[i+1,j+1]);
  }
  return {rim:world[R-2],mid:world[R-1][0],world};
}
// Snow packed round a stone's foot, deepest in its lee and running out in ragged tongues.
function spireDrift(x,z,W,D,face,deep=1){
  const k=20,lee=[.6,.8],P=[],depth=[];
  for(let i=0;i<k;i++){
    const f=i/k*TAU,c=cos(f),s=sin(f),wx=face[0]*c*W-face[2]*s*D,wz=face[2]*c*W+face[0]*s*D,l=hypot(wx,wz)||1;
    const e=.25+.75*max(0,(wx*lee[0]+wz*lee[1])/l)+.7*(farNoise(x+c*3.1,z+s*3.1)-.4);
    const lie=[1.66,1.4,1.04,.62].map((q,j)=>{
      const reach=((q-.62)*clamp(.3+1.1*e,.2,1.35)+.62)/max(.7,l/max(W,D)*1.1),px=x+wx*reach,pz=z+wz*reach,t=j?[0,.03,.11,.2][j]*clamp(.35+e,.3,1.3)*deep:-.022;
      return [[px,farGround(px,pz)+t,pz],t];
    });
    P.push(lie.map(q=>q[0]));depth.push(lie.map(q=>q[1]));
  }
  villageSheet(P,depth,{round:true,ground:1});
}

// Eight stones have kept their old iron bindings. Sample the actual
// mesh rows so the strips follow the tilt and taper of each monolith.
// The offering on the inward face hangs freely from its brass rivet.
function spireSeals(world,N,axis){
  const T=spireTone,brass=tint(0xa07645),iron=tint(0x392f2b),n=world[0].length;
  // It sits on one bed, between two ledges, about two thirds of the way up.
  const height=i=>dot(sub(world[i][0],world[0][0]),axis),whole=height(world.length-3),goal=whole*rnd(.52,.72);
  let row=1;
  for(let i=1;i<world.length-3;i++)if(height(i+1)-height(i)>.18&&abs(height(i)-goal)<abs(height(row)-goal))row=i;
  const wide=height(row+1)-height(row),level=v=>norm(sub(v,mul(axis,dot(v,axis))));
  // Cut a narrow strip out of the actual pair of triangles at every
  // facet. The crease lies on the stone's diagonal, even when the
  // chosen bed is much taller than the strip.
  const fraction=t=>.5+(t-.5)*min(1,.25/wide);
  const band=(j,t,offset=.008,k=j)=>{
    const a=at(world[row][j],level(N[row][j]),offset);
    const b=at(world[row+1][k],level(N[row+1][k]),offset);
    return lerp(a,b,fraction(t));
  };
  for(let j=0;j<n;j++){
    const j1=(j+1)%n,normal=level(add(N[row][j],N[row][j1]));
    for(const [a,b,col] of [[.19,.65,iron],[.65,.774,brass]]){
      const p=band(j,a,.008,j1),q=band(j,b,.008,j1);
      const material=col===brass?BRASS:IRON;
      face(p,band(j1,a),band(j1,b),q,normal,col,material,.15,.08);
      face(band(j,a),p,q,band(j,b),normal,col,material,.15,.08);
    }
    // Return the hammered edges into the rock. The old skin let the
    // sky show between the strap and the stone when viewed edge-on.
    for(const s of [-1,1]){
      const t=s<0?.19:.774,lip=s<0?iron:brass;
      const p=band(j,t,.008,j1),q=band(j,t,-.007,j1);
      face(band(j,t),p,q,band(j,t,-.007),mul(axis,s),lip,s<0?IRON:BRASS,.11,.015);
      face(p,band(j1,t),band(j1,t,-.007),q,mul(axis,s),lip,s<0?IRON:BRASS,.11,.015);
    }
  }
  // The binding closes on the back, away from the offering pin.
  aside(seed,()=>{
    for(const k of [0,12,18]){
      const v=level(N[row][k]),a=band(k,.437);
      tube(at(a,v,-.026),at(a,v,.017),.046,.041,brass,BRASS,8,true);
      tube(at(a,v,.015),at(a,v,.029),.027,.021,T.iron,IRON,6,true);
    }
  });
  const edge=6,normal=level(N[row][edge]),p=band(edge,.479);
  const q=at(p,normal,.092),across=norm(cross(normal,axis));
  tube(at(p,normal,-.061),q,.092,.051,brass,BRASS,6,true);
  // Keep a little clearance even where the stone swells at the foot.
  const pin=at(q,normal,.093);
  tube(q,pin,.019,.017,T.iron,IRON,5,true);
  const h=rnd(.31,.51),end=at(pin,Y,-h*.44);
  tube(pin,end,.009,.009,T.iron,IRON,4);
  tube(at(end,Y,.018),at(end,Y,-.019),.013,.024,brass,BRASS,6,true);
  const tip=at(pin,Y,-h);
  for(const side of [-1,1]){
    const knee=at(lerp(end,tip,.38),across,.068*side);
    farMoulding([end,knee,tip],.012,brass,BRASS,5);
  }
  tube(at(tip,Y,.023),at(tip,Y,-.117),.035,0,brass,BRASS,6,true);
}

// ---- What has come down: blocks and spalls round the tower's foot and on the podium,
// coping stones below the broken parapet, a fallen pinnacle, a piece of the crown sunk in
// the ground, and the door, fallen out on the podium.
function spireFallen(F,G){
  const T=spireTone,P=spirePolar;
  const chunk=(p,size,col)=>{
    const u=dir(rnd(0,TAU),rnd(-.25,.25)),v=norm(cross(u,[rnd(-.2,.2),1,rnd(-.2,.2)])),w=cross(v,u);
    block(p,mul(u,size[0]),mul(w,size[1]),mul(v,size[2]),col,SLATE);
  };
  // On the podium's top, kept to its outer edge and away from the way to the door.
  for(let i=0;i<26;i++){
    const deg=rnd(0,360);
    if(abs(((deg-90+540)%360)-180)<18)continue;
    const a=rnd(3.7,4.7),p=P(spireReach(a,deg),deg,F+.06);
    if(rnd()<.55)chunk(p,[rnd(.2,.55),rnd(.15,.3),rnd(.2,.4)],mul(T.stone,rnd(.55,.95)));
    else lump(at(p,Y,-.038),[rnd(.05,.16),rnd(.03,.08),rnd(.05,.14)],mul(T.stone,rnd(.5,.9)),SLATE,5,3,.28);
  }
  // Down round the podium's foot, thicker under the gallery's fallen stretch (west).
  for(let i=0;i<46;i++){
    const deg=rnd()<.4?rnd(160,205):rnd(0,360),r=rnd(6.1,11.5),p=P(r,deg,0);
    if(abs(r-7.5)<1)continue;
    if(farTrackDistance(p[0],p[2])<1.4)continue;
    p[1]=farGround(p[0],p[2])+.04;
    if(rnd()<.45)chunk(p,[rnd(.2,.6),rnd(.15,.3),rnd(.2,.45)],mul(T.stone,rnd(.5,.9)));
    else lump(p,[rnd(.05,.18),rnd(.03,.09),rnd(.05,.16)],mul(T.stone,rnd(.5,.9)),SLATE,5,3,.28);
  }
  for(const [deg,r] of [[178,6.4],[188,9.3],[172,10.2]]){
    const p=P(r,deg,0);p[1]=farGround(p[0],p[2])+.08;
    const f=rnd(0,TAU);
    block(p,[cos(f)*.9,.06,sin(f)*.9],[0,.18,0],[-sin(f)*.3,0,cos(f)*.3],mul(T.stone,.8),SLATE);
    farPillar(p[0],p[2],.45,p[1]-1,p[1]+.25);
  }
  // A pinnacle, fallen from the parapet's corner and broken in two.
  {
    const p=P(9.6,203,0);p[1]=farGround(p[0],p[2])+.095;
    const d=dir(rnd(0,TAU));
    const grounded=(s,h)=>{
      const q=at(p,d,s);q[1]=farGround(q[0],q[2])+h;return q;
    };
    beam(p,grounded(.75,.088),.22,.22,mul(T.stone,.85),SLATE);
    aside(farSeed('spire/down'),()=>{
      // The head snapped off and lies on its side. Its point and
      // the broad shoulder both bed into the slope.
      const a=grounded(.976,.128),b=grounded(1.594,-.009);
      const cut=t=>lerp(a,b,t);
      tube(a,cut(.184),.168,.143,T.stone,SLATE,8,true);
      tube(cut(.18),b,.137,.027,mul(T.stone,.85),SLATE,8,true);
      tube(cut(.099),cut(.144),.184,.183,mul(T.stone,1.2),SLATE,8,true);
      tube(grounded(.694,.091),grounded(.824,.112),.026,.013,T.iron,IRON,6,true);
    });
    farPillar(p[0]+d[0]*.5,p[2]+d[2]*.5,.55,p[1]-1,p[1]+.3);
  }
  // A length of one of the crown's prongs, nose down in the ground east of the podium.
  {
    const p=P(10.4,14,0);p[1]=farGround(p[0],p[2]);
    const up=norm([.35,1,.18]);
    for(let i=0;i<3;i++){const a=at(p,up,-.4+i*.62),b=at(a,up,.628);beam(a,b,.42-i*.04,.38-i*.04,spireStain(mul(T.stone,rnd(.7,.95)),a),SLATE)}
    lump(at(p,Y,.05),[.7,.2,.6],mul(T.core,1.5),SOIL,8,3,.25);
    farPillar(p[0],p[2],.55);
  }
  // The door: oak boards on three ledges, iron-strapped, fallen and slid down the podium's
  // steps on the north-east side, its foot in the frost and its head on the lowest kerb.
  {
    const deg=50,t=dir(deg*PI/180+PI/2),low=P(6.95,deg,0),high=P(5.86,deg,F-.56);
    low[1]=farGround(low[0],low[2])+.03;
    const across=sub(high,low),width=hypot(...across),up=norm(cross(t,across)),n=up[1]<0?mul(up,-1):up;
    // Keep the uneven boarding bedded against the three crosspieces.
    for(let i=0;i<6;i++){
      const c=at(lerp(low,high,(i+.5)/6),n,.029+rnd(-.003,.003));
      block(c,mul(t,2.36-rnd(0,.08)),mul(norm(across),width/6-.012),mul(n,.05),mul(T.wood,rnd(.65,1.1)),CHAR);
    }
    for(const o of [-.86,0,.86]){
      const a=at(at(low,t,o),n,.075),b=at(at(high,t,o),n,.075);
      beam(lerp(a,b,.04),lerp(a,b,.96),.05,.1,mul(T.wood,.8),CHAR,n);
      beam(at(lerp(a,b,.06),n,.031),at(lerp(a,b,.9),n,.031),.012,.07,T.iron,IRON,n);
      aside(farSeed('spire/hinge'+o),()=>{
        for(const f of [.1,.288,.62,.862]){
          const bolt=at(lerp(a,b,f),n,.034);
          tube(bolt,at(bolt,n,.022),.016,.01,T.bronze,BRASS,6,true);
        }
        const eye=at(lerp(a,b,.057),n,.042);
        tube(at(eye,t,-.046),at(eye,t,.046),.031,.031,T.iron,IRON,7,true);
      });
    }
    // One board split away and lying apart.
    const loose=at(P(7.6,deg+9,0),Y,0);loose[1]=farGround(loose[0],loose[2])+.03;
    const axis=dir(rnd(0,TAU));
    const a=at(loose,axis,-.65),b=at(loose,axis,.65);
    a[1]=farGround(a[0],a[2])+.016;
    b[1]=farGround(b[0],b[2])+.016;
    beam(a,b,.05,.18,mul(T.wood,.7),CHAR,Y,rnd(-.071,.071));
    const m=lerp(low,high,.5);
    farWall(m[0]-t[0]*1.15,m[2]-t[2]*1.15,m[0]+t[0]*1.15,m[2]+t[2]*1.15,1.1,low[1]-1,high[1]+.1);
  }
  // In the lobby under the stair: a stone bench along the wall and a few fallen stones.
  {
    const k=1,u=spireU(k),n=spireN(k);
    block(spireFace(k,1.28,0,F+.42),mul(u,1.1),mul(Y,.08),mul(n,.42),mul(T.stone,.75),SLATE);
    for(const s of [-.4,.4])block(spireFace(k,1.3,s,F+.19),mul(u,.14),mul(Y,.38),mul(n,.34),mul(T.stone,.6),SLATE);
    for(let i=0;i<5;i++)lump(P(rnd(.6,1.2),rnd(10,40),F-.005),[rnd(.05,.12),rnd(.03,.06),rnd(.05,.1)],mul(T.stone,.6),SLATE,5,3,.25);
  }
}

// ---- Light: a cold lantern hung out over the north parapet, toward the ruin; a lamp at
// the stair's foot and one in each niche up the stair.
function spireLampBody(p,size){
  const T=spireTone,brass=tint(0xb09661),h=t=>at(p,Y,t*size);
  const profile=(rows,col,m)=>lathe(p,rows.map(([r,y])=>[r*size,y*size]),6,col,m);
  profile([[0,-1.34],[.21,-1.09],[.134,-1.009],[.673,-.837],[.683,-.734],[.445,-.71]],T.iron,IRON);
  // The flame shows as a glow in the middle of clouded panes that darken to the top and foot.
  const glow=[[-.761,.05],[-.36,.4],[.1,.26],[.698,.03]].map(([y,k])=>[y,mul(T.glass,k)]),R=y=>.53+.077*y;
  for(let i=0;i<6;i++)for(let j=1;j<4;j++){
    const q=(a,[y])=>at(h(y),dir(a*TAU/6),size*R(y)),A=glow[j-1],B=glow[j],n=dir((i+.5)*TAU/6);
    tonedQuad([q(i,A),q(i+1,A),q(i+1,B),q(i,B)],n,[A[1],A[1],B[1],B[1]],LAMP,[[0,0],[1,0],[1,1],[0,1]]);
  }
  for(let i=0;i<6;i++){
    const d=dir(i*TAU/6);
    tube(at(h(-.763),d,size*.484),at(h(.702),d,size*.594),size*.062,size*.076,T.iron,IRON,4);
  }
  profile([[.583,.63],[.81,.664],[.774,.757],[.551,.81],[.19,1.113],[.152,1.229],[0,1.261]],T.iron,IRON);
  for(const y of [-.53,.484]){
    const r=.553+.078*y;
    profile([[r-.038,y-.04],[r,y-.04],[r+.006,y+.037],[r-.029,y+.037]],brass,BRASS);
  }
  profile([[.676,-.848],[.696,-.79]],brass,BRASS);
}

function spireLamps(F,G,ops){
  const T=spireTone,lantern=(p,size)=>{
    skip(14); // Sets the turn and the grain of the ironwork that follows.
    aside(farSeed('spire/lantern'),()=>spireLampBody(p,size));
  };
  // The gallery lantern: an iron post on the coping, an arm out, a short chain.
  const post=spireFace(2,3.26,0,G+1.03),arm=spireFace(2,3.86,0,G+1.95),lamp=spireFace(2,3.86,0,G+1.38);
  tube(post,at(post,Y,.98),.03,.025,T.iron,IRON,5);
  tube(at(post,Y,.94),arm,.022,.022,T.iron,IRON,5);
  tube(at(post,Y,.6),lerp(at(post,Y,.94),arm,.55),.016,.016,T.iron,IRON,4);
  wire([arm,at(arm,Y,-.2),at(lamp,Y,.19)],.008,T.iron,IRON,4);
  lantern(lamp,.17);
  farLight(lamp,[2.5,3.25,4.4],9.5);
  const brass=tint(0xab8150);
  lathe(at(post,Y,-.041),[[.126,0],[.13,.044],[.068,.078],[.047,.199],[.026,.22]],8,T.iron);
  lathe(at(post,Y,.916),[[.041,0],[.061,.049],[.032,.105],[.048,.136],[0,.262]],7,brass,BRASS);
  // The stair's foot, on the lobby wall.
  const foot=spireFace(1,1.3,0,F+1.75);
  tube(spireFace(1,1.52,0,F+1.95),at(foot,Y,.2),.015,.015,T.iron,IRON,4);
  aside(farSeed('spire/hook'),()=>tube(at(foot,Y,.2),at(foot,Y,.11),.01,.01,T.iron,IRON,4));
  lantern(foot,.1);
  farLight(foot,[.95,1.25,1.7],5);
  for(const o of ops.filter(o=>o.lamp)){
    const p=spireFace(o.k,1.62,0,o.y0+.14);
    lathe(at(p,Y,-.14),[[.058,0],[.061,.025],[.044,.035],[.07,.09],[.06,.13],[0,.13]],8,T.iron,IRON);
    lump(at(p,Y,.02),[.03,.07,.03],T.flame,LAMP,6,3,.1);
    farLight(at(p,Y,.1),[.7,.95,1.35],4.3);
  }
  // Stagger the wall brackets between the slits and existing niches.
  // Short pools of light pick out the nosings, leaving the exterior dark.
  aside(farSeed('spire/watchlights'),()=>{
    const S=farSpire;
    for(const step of [14,28,54,68,94,108]){
      const k=Math.round((S.start+22.5*(step+1))/45)%8;
      const top=F+S.rise*(step+1),Q=(d,y)=>spireFace(k,d,0,top+y);
      const p=Q(1.237,1.737);
      tube(Q(1.514,1.764),Q(1.437,1.764),.099,.085,T.iron,IRON,8,true);
      tube(Q(1.452,1.764),Q(1.413,1.764),.062,.036,brass,BRASS,7,true);
      wire([Q(1.446,1.764),Q(1.351,1.906),Q(1.237,1.906),Q(1.237,1.835)],.014,T.iron,IRON,5);
      spireLampBody(p,.092);
      farLight(at(p,spireN(k),-.126),[1.08,1.36,1.9],5.4);
    }
    // The last bracket looks back onto the crack in the bell. Its
    // stubby arm is fastened above the guard across the stairwell.
    const p=spireFace(7,1.235,0,G+1.88),arm=at(p,Y,.175);
    tube(spireFace(7,1.52,0,arm[1]),arm,.025,.018,T.iron,IRON,6);
    tube(arm,at(p,Y,.109),.012,.012,brass,BRASS,6);
    tube(spireFace(7,1.503,0,arm[1]),spireFace(7,1.432,0,arm[1]),.097,.055,T.iron,IRON,8,true);
    spireLampBody(p,.112);
    farLight(at(p,spireN(7),-.089),[.671,.469,.316],3.57);
  });
}

// ---- Where one may stand and what is in the way.
function spireBounds(F,G){
  const S=farSpire,st=S.start,shaft=[S.x-1.7,S.x+1.7,S.z-1.7,S.z+1.7];
  // The podium's tiers, and the floor inside. The lowest is taken a little past its edge,
  // so that the step up onto it comes as the foot reaches it.
  farFloor((x,z)=>{
    const a=spireApothem(x,z);
    return a<=5.02?F:a<=5.42?F-.3:a<=5.95?F-.6:null;
  },[S.x-7,S.x+7,S.z-7,S.z+7]);
  // The stair, one floor to a turn: the top of whichever step is under (x, z) on it.
  for(let turn=0;turn*S.perTurn<S.steps;turn++)farFloor((x,z)=>{
    if(spireApothem(x,z)>1.52)return null;
    const j=floor(((spireDeg(x,z)-st+720)%360)/22.5)+turn*S.perTurn;
    return j<S.steps?F+S.rise*(j+1):null;
  },shaft);
  // The landing, the way out through the wall and the gallery round the lantern.
  farFloor((x,z)=>{
    const a=spireApothem(x,z),d=spireDeg(x,z),[s,on]=spireOnFace(6,x,z);
    if(a<=1.52&&d>=224.5&&d<=315.5)return G;
    if(abs(s)<=.52&&on>=1.4&&on<=2)return G;
    return a>=1.93&&a<=3.4?G:null;
  },[S.x-3.6,S.x+3.6,S.z-3.6,S.z+3.6]);
  const wall=(k,a,s0,s1,thick,y0,y1)=>{
    const p=spireFace(k,a,s0,0),q=spireFace(k,a,s1,0);
    farWall(p[0],p[2],q[0],q[2],thick,y0,y1);
  };
  const ring=(a,thick,y0,y1,gaps={})=>{
    const L=a*SPIRE_T+.02;
    for(let k=0;k<8;k++){
      const gap=gaps[k];
      if(!gap){wall(k,a,-L,L,thick,y0,y1);continue}
      wall(k,a,-L,-gap[0],thick,y0,y1);wall(k,a,gap[0],L,thick,y0,y1);
      for(const [g0,g1] of gap[1])wall(k,a,-gap[0],gap[0],thick,g0,g1);
    }
  };
  // The shaft's wall from inside, open at the door and the way out.
  ring(1.55,.1,F-1,1e4,{2:[.6,[[F+2.62,1e4]]],6:[.55,[[F-1,G-.3],[G+2.62,1e4]]]});
  // The tower from outside at its foot, and the lantern from the gallery.
  ring(2.68,.1,F-1,F+4,{2:[.6,[[F+2.62,F+4]]]});
  ring(2,.1,G-.3,G+4,{6:[.55,[[G+2.62,G+4]]]});
  // The parapet; where it has fallen the stubs still stand knee high.
  for(let k=0;k<8;k++){
    const L=3.24*SPIRE_T+.02;
    if(k!==4){wall(k,3.24,-L,L,.1,G-.3,G+1.05);continue}
    wall(k,3.24,-L,-.75,.1,G-.3,G+1.05);wall(k,3.24,-.75,1,.1,G-.3,G+.55);wall(k,3.24,1,L,.1,G-.3,G+1.05);
  }
  // The passages' sides.
  const side=(k,s,a0,a1,y0,y1)=>{const p=spireFace(k,a0,s,0),q=spireFace(k,a1,s,0);farWall(p[0],p[2],q[0],q[2],.1,y0,y1)};
  for(const s of [-.6,.6])side(2,s,1.45,2.72,F-1,F+2.62);
  for(const s of [-.55,.55])side(6,s,1.45,2.05,G-.3,G+2.62);
  // The newel; the solid foot of the stair seen from the lobby; the landing's railing; the
  // bench; the buttresses.
  farPillar(S.x,S.z,.2,F-1,G+4);
  const a=spirePolar(.2,st+22.5*11,0),b=spirePolar(1.62,st+22.5*11,0);
  farWall(a[0],a[2],b[0],b[2],.12,F-1,F+2.05);
  const c=spirePolar(.2,315,0),d=spirePolar(1.62,315,0);
  farWall(c[0],c[2],d[0],d[2],.08,G-.05,G+1.05);
  wall(1,1.3,-.56,.56,.38,F-1,F+.5);
  for(const deg of [67.5,112.5,247.5,292.5]){
    const p=spirePolar(2.4,deg,0),q=spirePolar(2.36/cos(PI/8)+1.45,deg,0);
    farWall(p[0],p[2],q[0],q[2],.78,F-1,F+3);
  }
  // Inside, the sky's light and the frost stay out: the shaft, and the lantern above.
  // The lantern's octagon is covered by a square and a cross, kept inside its walls.
  farRoom([S.x-1.52,F-.05,S.z-1.52],[S.x+1.52,G-.02,S.z+1.52]);
  farRoom([S.x-1.36,G-.02,S.z-1.36],[S.x+1.36,G+3.7,S.z+1.36]);
  farRoom([S.x-1.5,G-.02,S.z-.62],[S.x+1.5,G+3.7,S.z+.62]);
  farRoom([S.x-.62,G-.02,S.z-1.5],[S.x+.62,G+3.7,S.z+1.5]);
}

farArea('spire',{shape:spireShape,build:spireBuild});
