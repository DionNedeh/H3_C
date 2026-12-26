'use strict';
const lamp=[-.93,2.55,.91];
const dark=tint(0x372c24), tar=tint(0x241f1c), steel=tint(0x433d36), rust=tint(0x684532), oak=tint(0x826247), trim=tint(0x967b60);
// Window openings: the glass center on the outside face, its width and height, and the wall.
// side 0 is the front (+Z), 1 the right wall (+X), -1 the left wall (-X).
const windows=[null,
  {p:[-2.208,2.073,.1],w:1.38,h:1.624,side:0},
  {p:[2.206,2.073,.1],w:1.374,h:1.624,side:0},
  {p:[0,5.152,.112],w:1.135,h:1.345,side:0},
  {p:[3.66,2.07,-1.89],w:1.21,h:1.47,side:1},
  {p:[3.66,2.07,-4.39],w:1.085,h:1.41,side:1},
  {p:[-3.66,2.25,-3.1],w:.62,h:1.18,side:-1}
];
// Put the pivot just behind the rear stile, not halfway through the
// leaf. The closed boards stay centred at z = -.026, including when
// the mirror shows the door shut. Picking and collision use this plane.
const doorHinge=[.558,.8,-.133],doorRest=atan2(.699,.72),doorOffset=.107;
function doorAxis(angle){return at(doorHinge,[-sin(angle),0,cos(angle)],doorOffset)}
// Heights of each porch board at its two ends, for the nails and fittings.
const deck=[];
const deckTop=(i,z)=>mix(...deck[i],(z+.25)/2.3)+.0374;
actors.door=new Actor();
function swingDoor(angle){actors.door.model=turnAbout(doorHinge,angle-doorRest)}
// Parts of the back wall that differ with the barred door shut or open, in pairs: one shown
// while it is shut, one while it is open. They are made as the cabin is built, after every
// actor made at load, and only the shut ones cast shadows.
const thresholdParts=[];
function threshold(name,shut){
  const key=name+(shut?'Shut':'Open');
  if(!actors[key]){
    const a=actors[key]=new Actor();
    a.shut=shut;thresholdParts.push(a);
    if(!shut)a.castShadow=a.drawInMain=a.drawInMirror=a.drawInRoomMirror=false;
  }
  return actors[key];
}
// Stretches of a straight board, from a to b, that cross a window opening.
// The board spans y+lo..y+hi around its middle row; a sliver under 4 cm stays whole.
function holes(a,b,axis,ids,lo=-.105,hi=.105){
  const out=[],y=(a[1]+b[1])/2,len=b[axis]-a[axis];
  for(const id of ids){
    const o=windows[id],y0=o.p[1]-o.h/2,y1=o.p[1]+o.h/2;
    if(min(y+hi,y1)-max(y+lo,y0)<.04)continue;
    out.push([(o.p[axis]-o.w/2-a[axis])/len,(o.p[axis]+o.w/2-a[axis])/len]);
  }
  return out;
}
// Joinery with the grain where a joiner would put it: u runs along the timber, in metres.
// Turned work about the upright through o. rows are [radius, height, shade] from the foot
// up; a shade is a number or a colour of its own. Courses share their normals except where
// they meet at a sharp arris, so a coarse turning still looks round. warp moves each point.
function turned(o,rows,k,col,m=WOOD,warp=null){
  const slopes=[],along=[0],s=rnd(0,8),t=rnd(0,8),wide=max(...rows.map(r=>r[0]))*TAU;
  for(let j=1;j<rows.length;j++){
    const dr=rows[j][0]-rows[j-1][0],dy=rows[j][1]-rows[j-1][1];
    slopes.push(norm([dy,-dr,0]));along.push(along[j-1]+hypot(dr,dy));
  }
  // Every ring is worked out once, since six corners share each of its points.
  const turn=[...Array(k)].map((_,i)=>[cos(i*TAU/k),sin(i*TAU/k)]);
  const rings=rows.map(([r,y],j)=>turn.map(([c,d],i)=>{
    const p=[o[0]+r*c,o[1]+y,o[2]+r*d];
    return warp?warp(p,j,i*TAU/k):p;
  }));
  const normals=(j,q)=>{
    const n=slopes[j],near=slopes[j+q],r=near&&dot(n,near)>.42?norm(add(n,near)):n;
    return turn.map(([c,d])=>[r[0]*c,r[1],r[0]*d]);
  };
  const paint=rows.map(r=>r[2]===undefined?col:Array.isArray(r[2])?r[2]:mul(col,r[2]));
  for(let j=1;j<rows.length;j++){
    const below=normals(j-1,-1),above=normals(j-1,1);
    const put=(row,at)=>V(rings[row][at%k],(row===j?above:below)[at%k],s+along[row],t+at/k*wide,paint[row],m);
    for(let i=0;i<k;i++){
      if(rows[j-1][0]){put(j-1,i);put(j,i+1);put(j-1,i+1)}
      if(rows[j][0]){put(j-1,i);put(j,i);put(j,i+1)}
    }
  }
}
// A square moulding mitred at its corners: a post's plinth or cap, a lamp's roof. hx and hz
// are the half widths of the post, and rows are [projection, height] from the bottom up.
// upright turns the grain to run up the post. lid closes the top.
function moulded(o,hx,hz,rows,col,m=WOOD,{upright=false,lid=true}={}){
  const s=rnd(0,8),t=rnd(0,8);
  const corner=([out,y],i)=>[o[0]+(hx+out)*(i%4===0||i%4===3?1:-1),o[1]+y,o[2]+(hz+out)*(i%4<2?1:-1)];
  let run=0;
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j],rise=hypot(b[0]-a[0],b[1]-a[1]),c=b[2]?mul(col,b[2]):col;
    for(let i=0;i<4;i++){
      const A=corner(a,i),B=corner(a,i+1),C=corner(b,i+1),D=corner(b,i);
      const n=norm(cross(sub(D,B),sub(C,A))),wide=hypot(...sub(B,A));
      const put=(p,q)=>{
        const x=i%2?p[2]-o[2]:p[0]-o[0],y=run+q*rise;
        V(p,n,s+i*.7+(upright?y:x),t+(upright?x:y),c,m);
      };
      put(A,0);put(D,1);put(C,1);put(A,0);put(C,1);put(B,0);
    }
    run+=rise;
  }
  if(lid){
    const q=[0,1,2,3].map(i=>corner(rows.at(-1),i));
    face(q[0],q[1],q[2],q[3],Y,col,m,2*hx,2*hz,s,t);
  }
}
// A square post with its arrises planed off between the heights stop[0] and stop[1], where
// the chamfer dies away into the square.
function chamfered(x,z,hx,hz,y0,y1,stop,cut,col){
  const s=rnd(0,8),t=rnd(0,8),nip=.004;
  const rows=[[y0,nip],[stop[0],nip],[stop[0]+cut*1.8,cut],[stop[1]-cut*1.8,cut],[stop[1],nip],[y1,nip]];
  const ring=([y,c])=>[[hx,hz-c],[hx-c,hz],[c-hx,hz],[-hx,hz-c],[-hx,c-hz],[c-hx,-hz],[hx-c,-hz],[hx,c-hz]].map(([a,b])=>[x+a,y,z+b]);
  for(let j=1;j<rows.length;j++){
    const a=ring(rows[j-1]),b=ring(rows[j]);
    for(let i=0;i<8;i++){
      const k=(i+1)%8,n=norm(cross(sub(b[i],a[i]),sub(a[k],a[i]))),wide=hypot(...sub(a[k],a[i]));
      const lit=i%2?1:1.22,u=q=>s+i*.9+q[1],v=q=>t+i*.31+(q===a[i]||q===b[i]?0:wide);
      for(const q of [a[i],b[i],b[k],a[i],b[k],a[k]])V(q,n,u(q),v(q),mul(col,lit),WOOD);
    }
  }
}
// A length of moulding from a to b. half is the right side of its section from the foot to
// the crown, [across, up] about the centre line, and the left side mirrors it. The ends are
// cut plumb. Rounded shoulders share their normals and sharp ones keep their edge.
function moulding(a,b,half,col,m=WOOD,ends=true){
  const s=rnd(0,8),t=rnd(0,8),d=sub(b,a),l=hypot(...d),right=norm(cross(d,Y));
  const ring=[...half,...half.filter(p=>p[0]>1e-6).reverse().map(([x,y])=>[-x,y])],n=ring.length;
  const edges=ring.map((p,i)=>{
    const q=ring[(i+1)%n];
    return norm(cross(d,add(mul(right,q[0]-p[0]),mul(Y,q[1]-p[1]))));
  });
  const on=(p,q)=>at(at(p,right,q[0]),Y,q[1]);
  let run=0;
  for(let i=0;i<n;i++){
    const p=ring[i],q=ring[(i+1)%n],wide=hypot(q[0]-p[0],q[1]-p[1]);
    const soft=(e,f)=>dot(e,f)>.42?norm(add(e,f)):e;
    const n0=soft(edges[i],edges[(i+n-1)%n]),n1=soft(edges[i],edges[(i+1)%n]);
    const A=on(a,p),B=on(b,p),C=on(b,q),D=on(a,q);
    V(A,n0,s,t+run,col,m);V(B,n0,s+l,t+run,col,m);V(C,n1,s+l,t+run+wide,col,m);
    V(A,n0,s,t+run,col,m);V(C,n1,s+l,t+run+wide,col,m);V(D,n1,s,t+run+wide,col,m);
    run+=wide;
    if(ends)for(const [c,k,at2] of [[a,-1,A],[b,1,B]]){
      const e=k>0?C:D,out=norm([d[0]*k,0,d[2]*k]),uv=v=>v===c?[0,0]:v===at2?p:q;
      for(const v of k<0?[c,at2,e]:[c,e,at2])V(v,out,uv(v)[1],uv(v)[0],mul(col,.8),m===WOOD?END_GRAIN:m);
    }
  }
}
// An exposed plank running towards +Z, with both top corners planed
// back. Keep the grain continuous through the bends. Sections run from
// lower left to lower right, up and around, looking at the sawn end.
function wornBoard(length,s,t,stations,section){
  const cap=(ring,front)=>{
    const n=norm(cross(sub(ring[1][0],ring[0][0]),sub(ring[5][0],ring[0][0])));
    const out=front?n:mul(n,-1);
    for(let i=1;i<5;i++)for(const k of front?[0,i,i+1]:[0,i+1,i]){
      const [v,x,y,c]=ring[k];
      V(v,out,(s-4)*.035+y,(t-4)*.035-x,mul(c,.85),END_GRAIN);
    }
  };
  let last=section(0),u=s;
  cap(last,false);
  for(const f of stations){
    const ring=section(f),v=s+f*length;
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      const n=norm(cross(sub(ring[j][0],last[i][0]),sub(ring[i][0],last[j][0])));
      const put=([p,x,y,c],along)=>{
        const across=i===1?y:i===5?y+1:i===0?x+2:ring[1][1]-x+3;
        V(p,n,along,t+across,c,WOOD);
      };
      put(last[i],u);put(last[j],u);put(ring[j],v);
      put(last[i],u);put(ring[j],v);put(ring[i],v);
    }
    last=ring;u=v;
  }
  cap(last,true);
}
// The sheltered ends are still fairly square. By the steps the boards
// are sodden and the footway has been rubbed round and pale.
function porchBoard(i,end,col){
  const x=(i-21.5)*.167,w=.0795,h=.0375,s=rnd(0,8),t=rnd(0,8);
  const wear=1-smooth(.28,1.04,abs(x)),cut=.087*sin(s);
  const section=f=>{
    const edge=.003+f*(.004*wear+.002*(1+sin(t+f*4)));
    const rain=1-(.29+.12*sin(t))*smooth(.78,1,f);
    const point=(u,v,light)=>{
      const z=mix(-.25,end+u*cut,f);
      return [[x+u,deckTop(i,z)+v-h,z],u,v,mul(col,rain*light)];
    };
    const top=1+.15*wear;
    return [point(-w,-h,.52),point(w,-h,.52),point(w,h-edge,.83),
      point(w-edge,h,top),point(-w+edge,h,top),point(-w,h-edge,.83)];
  };
  wornBoard(end+.25,s,t,[.77,1],section);
}
function cabin(){
  seed=1611;batch=solid;
  // Rubble footing, piers, sill and rim joists.
  box(0,.31,-2.86,7,.6,5.63,tar,ROCK);
  for(let j=0;j<3;j++){
    for(let x=-3.56;x<3.46;){
      let w=min(3.57-x,rnd(.32,.75));
      box(x+w*.5,.11+.21*j,-.018,w-.012,.21,rnd(.09,.21),tint(0x625d51,rnd(.5,1.3)),ROCK);
      x+=w;
    }
    for(let z=-5.7;z<-.04;){
      let w=min(-z,rnd(.27,.83));
      box(3.5,.1+.21*j,z+w/2,rnd(.1,.2),.205,w-.015,tint(0x635d54,rnd(.47,1.4)),ROCK);
      z+=w;
    }
  }
  for(const x of [-3.39,-1.2,1.2,3.39]){
    for(const z of [.18,1.78]){
      // The cap stops under the beam. Any higher and its face shows through the front joist.
      box(x,.165,z,.39,.34,.41,dark,ROCK);
      box(x,.4,z,.44,.13,.45,tint(0x635e56,.7),ROCK);
    }
    beam([x,.56,-.12],[x,.56,2.03],.19,.15,dark);
  }
  box(0,.61,1.93,7.32,.21,.14,mul(oak,.51));
  for(let i=0;i<44;i++){
    const y=.747+rnd(-.005,.005);
    deck[i]=[y,.742];
    porchBoard(i,2.05+rnd(-.025,.025),mul(oak,rnd(.5,1.2)));
  }
  // Open risers, worn noses and handrails.
  for(let s=0;s<4;s++){
    let y=.12+s*.16,z=3.25-s*.34;
    box(0,y,z-.085,2.17+rnd(-.009,.019),.093,.166,mul(oak,rnd(.72,1.2)));
    treadNose(y,z+.085,2.17+rnd(-.009,.019),mul(oak,rnd(.72,1.2)));
    for(let x of [-.92,.92])for(let k of [-.1,.1])
      tube([x,y+.044,z+k],[x,y+.051,z+k],.014,.013,steel,IRON,6,true);
  }
  for(const d of [-1,1]){
    let x=d*1.044;
    stairStringer(d);
    skip(6); // The square newel, its cap and the plank rail are turned out in stairFittings.
    beam([x,.33,3.31],[x*1.065,.99,1.86],.064,.08,mul(oak,.7));
    for(let j=0;j<4;j++){
      if(j==2&&d>0)continue;
      const z=3.019-.287*j,t=(3.31-z)/1.45;
      // Meet both rails even on the steepest part of the stair.
      baluster(x*(1+t*.065),z,.33+.66*t,stairRail(z),oak);
    }
  }
  // Inner walls framed around the window openings, and timber cladding. The front entrance is open.
  aside(3001,walls);skip(8);
  box(0,3.61,-.15,1.29,.94,.17,dark);
  // The back wall: whole while the barred door is shut, and cut through for it
  // (x -2.84..-1.76, y .80..2.96) once it opens. The cut wall builds aside from the same
  // numbers, so the shut cabin and everything built after it are as they were.
  {
    const start=seed;
    batch=threshold('backWall',true).stream;box(0,2.32,-5.63,6.97,3.41,.12,dark);
    batch=threshold('backWall',false).stream;
    aside(start,()=>wallWithOpening([0,2.32,-5.63],X,Z,6.97,3.41,.12,[[-2.3,-.44,1.08,2.16]],dark));
    batch=solid;
  }
  skip(4); // The blocker wall and stub floor that once stood behind the door.
  for(let j=0;j<17;j++){
    let y=.81+j*.196;
    for(const d of [-1,1]){
      let cut=y<3.21?.608:0;
      let end=3.55+rnd(-.015,.021),p=mul(tint(0x785944),rnd(.55,1.18));
      let c=[d*(cut+end)*.5,y,0],u=[end-cut,rnd(-.009,.009),0];
      let a=at(c,u,-.5),b=at(c,u,.5);
      skip(2);aside(seed,()=>clapboards(a,b,Z,0,[d<0?1:2],p));
      c=[d*3.542,y,-2.893];u=[0,rnd(-.009,.009),5.77];
      a=at(c,u,-.5);b=at(c,u,.5);
      p=mul(oak,rnd(.47,1.13));
      skip(2);aside(seed,()=>clapboards(a,b,mul(X,d),2,d<0?[6]:[4,5],p));
      for(let x of [3.24,1.18])tube([d*x,y-.04,.049],[d*x,y-.04,.061],.01,.009,rust,IRON,5,true);
    }
  }
  for(let d of [-1,1]){
    for(let z of [-5.68,-.017])post(3.525*d,2.357,z,.182,3.48,.18,mul(trim,.75));
    box(0,3.975,d<0?-5.77:.051,7.38,.22,.2,dark);
    // Vertical gable boards, split and stained.
    for(let i=-19;i<=19;i++){
      let x=i*.181,h=3.127-abs(x)*.857;
      const col=mul(tint(0x795b46),rnd(.47,1.23));
      if(d>0)gable(x,.012,.178,h,.115,col);
      else post(x,4.0+h/2,-5.729,.178,h,.115,col);
      if(i%3===0&&d>0)gable(x+.089,.074,.036,h,.027,dark);
    }
  }
  door();
  for(let id=1;id<=5;id++){const o=windows[id];sash(o.p,o.w,o.h,o.side,id)}
  aside(4127,shell);
  porch();roof();chimney();lantern();chair();logs();
  aside(80869,porchJoinery);
  aside(26031,vergeTrim);
  aside(26032,copperEaves);
  aside(26033,woodShelter);
  aside(26034,stairFittings);
  aside(26035,roseBasket);
  aside(26042,roseShears);
  aside(26036,porchCage);
  aside(26037,roofBoards);
  aside(26038,sideWall);
  aside(26040,roofMoss);
  aside(26041,bootScraper);
  aside(26039,()=>{
    // Cut nails in the deck, two to a board over each joist. The odd one has rusted away.
    for(const z of [.17,1.02,1.83])deck.forEach((_,i)=>{
      const x=(i-21.5)*.167,y=deckTop(i,z);
      for(const d of [-1,1])if(rnd()>.1&&!(abs(x)<.66&&z>.2&&z<1.1))
        nail([x+d*.045+rnd(-.007,.007),y,z+rnd(-.01,.01)],Y,.0068,mul(rust,rnd(.35,.7)));
    });
  });
}
// The wall along the side path: a sloped water table over the footing, a frieze board under
// the rafters, and louvred shutters folded back on their old hinges.
function sideWall(){
  for(const [z0,z1] of [[-.345,-1.47],[-3.68,-5.58]]){
    // Weathered top, rounded nose and a drip cut under it.
    const rows=[[-.039,.752],[.064,.722],[.07,.712],[.064,.7],[.03,.697],[.03,.655],[-.039,.65]],s=rnd(0,8);
    for(let i=1;i<rows.length;i++){
      const [a,y0]=rows[i-1],[b,y1]=rows[i],x=3.597,l=z0-z1;
      const A=[x+a,y0,z0],B=[x+a,y0,z1],C=[x+b,y1,z1],D=[x+b,y1,z0];
      face(A,B,C,D,norm([y0-y1,b-a+1e-9,0]),mul(trim,i<3?.62:.34),WOOD,l,hypot(b-a,y1-y0),s,i*.31);
    }
  }
  block([3.625,3.715,-2.86],[0,0,5.5],[0,.155,0],[.05,0,0],mul(trim,.55));
  moulding([3.655,3.8,-.11],[3.655,3.8,-5.59],[[0,-.03],[.012,-.03],[.02,-.012],[.034,.004],[.036,.02],[0,.022]],mul(trim,.66),WOOD,false);
  const paint=tint(0x8b9a86,.95);
  // Each hangs from the barrel on its window's stile. [window, side, lean, missing blades]
  for(const [id,s,lean,gone] of [[4,1,.052,[]],[4,-1,0,[9,10]],[5,1,0,[4]],[5,-1,-.021,[13,14,15,17]]]){
    const o=windows[id],w=id===4?.53:.47,h=o.h-.03,top=[3.631,o.p[1]+h/2,o.p[2]+s*(o.w/2+.128)];
    const c=cos(lean),e=sin(lean),pt=(u,v,d=0)=>[top[0]+d,top[1]-v*c-u*e,top[2]+s*(u*c-v*e)];
    const bar=(u0,v0,u1,v1,wide,thick,col,m)=>beam(pt(u0,v0),pt(u1,v1),wide,thick,col,m,X);
    const tone=mul(paint,rnd(.8,1.15));
    for(const u of [.028,w-.028])bar(u,0,u,h,.036,.056,mul(tone,rnd(.85,1.15)));
    const mid=h*.54;
    for(const [v,deep] of [[.035,.07],[mid,.075],[h-.05,.1]])bar(.05,v,w-.05,v,.031,deep,mul(tone,rnd(.8,1.05)));
    let n=0;
    for(const [v0,v1] of [[.074,mid-.041],[mid+.041,h-.104]]){
      const k=Math.round((v1-v0)/.05),step=(v1-v0)/k;
      for(let i=0;i<k;i++,n++){
        if(gone.includes(n))continue;
        // A blade pitched to shed the rain, with its lit lower edge.
        const v=v0+i*step,slip=rnd()<.1?rnd(.006,.014):0,col=mul(tone,rnd(.72,1.12));
        const A=pt(.054,v+.002,-.012),B=pt(w-.054,v+.002+slip,-.012),C=pt(w-.054,v+step+.004+slip,.011),D=pt(.054,v+step+.004,.011);
        const E=pt(.054,v+step+.01,.007),F=pt(w-.054,v+step+.01+slip,.007),m=norm(cross(sub(B,A),sub(D,A)));
        const s0=rnd(0,8),shade=mul(col,.3);
        for(const [q,x,y,k] of s>0?[[A,0,0,shade],[D,0,step,col],[C,w-.11,step,col],[A,0,0,shade],[C,w-.11,step,col],[B,w-.11,0,shade]]:
          [[A,0,0,shade],[C,w-.11,step,col],[D,0,step,col],[A,0,0,shade],[B,w-.11,0,shade],[C,w-.11,step,col]])V(q,m[0]<0?mul(m,-1):m,s0+x,v+y,k,WOOD);
        face(D,C,F,E,norm([.6,-.8,0]),mul(col,1.5),WOOD,w-.11,.007,rnd(0,8),v);
      }
    }
    // Strap hinges, and the tilt rod that once worked the blades.
    for(const v of [.12,h-.17]){
      if(lean>.03&&v>.5)continue;
      beam(pt(-.03,v,.018),pt(.2,v,.018),.012,.028,steel,IRON,X);
      for(const u of [.03,.1,.17])nail(at(pt(u,v),X,.0235),X,.006,rust);
      tube(at(pt(-.026,v-.025),X,.022),at(pt(-.026,v+.025),X,.022),.01,.01,steel,IRON,6,true);
    }
    for(const [v0,v1] of [[.1,mid-.07],[mid+.07,h-.13]])if(rnd()<.8||id===4)
      beam(pt(w/2,v0,.015),pt(w/2,v1,.015),.011,.013,mul(tone,1.1),WOOD,X);
    // The iron catch that holds it against the boards.
    const hook=pt(w*.5,h+.012,.012);
    tube([3.556,hook[1],hook[2]],hook,.006,.006,steel,IRON,5);
    beam(at(hook,Z,-.035),at(hook,Z,.035),.018,.006,steel,IRON,X);
  }
}
// The head of a cut nail, hammered nearly flush: four forged facets on the face n.
function nail(p,n,r,col){
  const u=norm(cross(n,abs(n[1])>.9?X:Y)),v=cross(n,u),a0=rnd(0,1.5),top=at(p,n,r*.32);
  for(let i=0;i<4;i++){
    const q=k=>{const a=a0+k*PI/2;return at(at(p,u,r*cos(a)),v,r*sin(a))};
    const a=q(i),b=q(i+1),m=norm(cross(sub(a,top),sub(b,top)));
    for(const w of [top,a,b])V(w,m,w[0]+w[2],w[1]+w[2],col,IRON);
  }
}
// Matched boards on the underside of a roof slab. peak, down and n lie on its middle plane,
// u runs along the eave; rows go from t0 to t1 down the slope, in random lengths.
function sheathing(peak,u,down,n,t0,t1,half,width){
  const rows=Math.round((t1-t0)/width),step=(t1-t0)/rows;
  for(let i=0;i<rows;i++){
    const at2=(x,t,d)=>at(at(at(peak,u,x),down,t0+(i+t)*step),n,-.0545-d);
    for(let x=-half;x<half;){
      const e=min(half,x+rnd(1.2,3.3)),col=mul(oak,rnd(.26,.5)),s=rnd(0,8),t=rnd(0,8),end=half-e<.3?half:e;
      for(const [a,b,da,db,k] of [[0,.05,.001,.012,.6],[.05,.95,.012,.012,1],[.95,1,.012,.001,.6]]){
        const A=at2(x+.002,a,da),B=at2(end-.002,a,da),C=at2(end-.002,b,db),D=at2(x+.002,b,db);
        const m=norm(cross(sub(B,A),sub(D,A)));
        face(A,B,C,D,dot(m,n)>0?mul(m,-1):m,mul(col,k),WOOD,end-x,(b-a)*step,s,t+a*step);
      }
      x=end;
    }
  }
}
// Cushions of moss where the shakes stay wet: along the porch eave, thickest at its ends, and
// here and there up the front of the main roof.
function roofMoss(){
  const down=norm([0,-.793,2.485]),up=norm([0,2.485,.793]);
  for(const [x,n,spread] of [[-3.55,9,.42],[-2.31,5,.3],[-.62,4,.22],[1.42,6,.34],[2.93,8,.4],[3.72,5,.2]])
    for(let i=0;i<n;i++){
      const r=rnd(.028,.075),t=2.6-abs(rnd(-.32,.32)),q=at(at(at([0,4.055,-.097],X,clamp(x+rnd(-spread,spread),-3.92,3.92)),down,t),up,.118);
      lump(q,[r*rnd(.9,1.5),r*rnd(.36,.55),r],mul(pick([tint(0x59632f),tint(0x4a5a30),tint(0x6b6a38)]),rnd(.6,1.15)),MOSS,7,4,.16);
    }
}
function roofBoards(){
  sheathing([0,4.055,-.097],X,norm([0,-.793,2.485]),norm([0,2.485,.793]),.1,2.56,3.95,.152);
  const len=hypot(4.059,3.516);
  for(const d of [-1,1])
    sheathing([0,7.198,-2.87],Z,norm([d*4.059,-3.516,0]),norm([d*3.516,4.059,0]),4.64,len-.03,3.46,.14);
}

// One course of cladding from a to b, on a wall that faces out: two narrow boards, sawn to
// length and butted where they fell, each lapping the one below. Only the weather side is
// built: a face leaning out to its foot, the worn arris there and the shadowed underside.
function clapboards(a,b,out,axis,ids,col){
  const u=sub(b,a),l=hypot(...u),along=mul(u,1/l);
  for(const low of [-.104,-.006]){
    const joints=[0];
    for(let x=rnd(.4,2.7);x<l-.35;x+=rnd(1.2,3.1))joints.push(x/l);
    joints.push(1);
    for(let i=1;i<joints.length;i++){
      let pieces=[[joints[i-1]+(i>1?.0016/l:0),joints[i]-(i<joints.length-1?.0016/l:0)]];
      for(const [h0,h1] of holes(a,b,axis,ids,low,low+.1))
        pieces=pieces.flatMap(([s,e])=>[[s,min(e,h0)],[max(s,h1),e]]).filter(([s,e])=>e-s>.002);
      const tone=mul(col,rnd(.82,1.16)),sag=[rnd(-.003,.003),rnd(-.003,.003)],lift=rnd(-.002,.002),s0=rnd(0,8),t0=rnd(0,8);
      const rows=[[-.001,.041,.3],[0,.056,.55],[.006,.0615,1.32],[.112,.035,.86]];
      for(const [s,e] of pieces){
        const p=(t,j)=>at(at(at(a,u,t),Y,low+rows[j][0]+mix(...sag,t)),out,rows[j][1]+lift);
        for(let j=0;j<3;j++){
          const A=p(s,j),B=p(e,j),C=p(e,j+1),D=p(s,j+1),n=norm(cross(sub(B,A),sub(D,A)));
          if(dot(n,out)<0)n.forEach((v,k)=>n[k]=-v);
          const c0=mul(tone,j===1?rows[2][2]:rows[j][2]),c1=mul(tone,rows[j+1][2]);
          const q=[[A,s,0,c0],[B,e,0,c0],[C,e,1,c1],[A,s,0,c0],[C,e,1,c1],[D,s,1,c1]];
          if(dot(cross(sub(B,A),sub(D,A)),out)<0)q.reverse();
          for(const [v,x,h,c] of q)V(v,n,s0+x*l,t0+low+rows[j+h][0],c,WOOD);
        }
      }
    }
  }
}
// Saw the four seats out of one baulk. A straight diagonal left the top two
// noses hanging clear. Both planks now bear on timber beneath their nails,
// with a small overhang at the front and daylight between the treads.
function stairStringer(side){
  const s=rnd(0,8),t=rnd(0,8),grain=norm([0,.16,-.34]),up=cross(X,grain);
  const width=.218,inside=side*.89,outside=side*1.108;
  const base=z=>-.23+(3.39-z)*.16/.34;
  const cut=(z,y,h,n)=>face([inside,y,z],[outside,y,z],[outside,h,z],[inside,h,z],
    n,mul(dark,.83),END_GRAIN,width,h-y,-.07,-.13);
  for(let i=0;i<4;i++){
    const z=3.25-i*.34,a=i?z+.15:3.39,b=i===3?1.94:z-.19,y=.075+i*.16;
    cut(a,i?y-.16:base(a),y,Z);
    face([inside,y,a],[inside,y,b],[outside,y,b],[outside,y,a],Y,dark,WOOD,a-b,width,s+3.39-a,t);
    for(const x of [inside,outside]){
      const n=mul(X,x===inside?-side:side),p=[x,base(a),a],q=[x,y,a],r=[x,y,b],e=[x,base(b),b];
      for(const v of n[0]<0?[p,q,r,p,r,e]:[p,r,q,p,e,r])
        V(v,n,s+dot(v,grain),t+dot(v,up),dark,WOOD);
    }
  }
  cut(1.94,base(1.94),.555,mul(Z,-1));
  face([inside,base(3.39),3.39],[inside,base(1.94),1.94],[outside,base(1.94),1.94],
    [outside,base(3.39),3.39],mul(up,-1),dark,WOOD,1.45/-grain[2],width,s,t);
}
// The front board of a tread, in one piece so the grain runs through. Boots have dished it
// and rubbed the nose round where they land; towards the newels it is still nearly square.
function treadNose(y,z,w,col){
  const s=rnd(0,8),t=rnd(0,8),down=[-.093,0,.075,.155,.17,.186,.262];
  const section=f=>{
    const x=f*w,worn=exp(-pow((x-.04)/.46,2)),d=.012+.022*worn,dip=.0055*worn,top=y+.0465,lip=z+.083;
    const pts=[[x,y-.0465,z-.083],[x,top,z-.083],[x,top-dip*.35,z-.008],[x,top-dip,lip-d],
      [x,top-dip-d*.28,lip-d*.35],[x,top-dip-d*.85,lip],[x,y-.0465,lip]];
    const n=pts.slice(1).map((p,j)=>norm([0,p[2]-pts[j][2],pts[j][1]-p[1]]));
    const at2=(j,q)=>n[q]&&dot(n[j],n[q])>.42?norm(add(n[j],n[q])):n[j];
    return {x,pts,n:n.map((_,j)=>[at2(j,j-1),at2(j,j+1)]),
      c:[.6,.82,1,1.16+.3*worn,1.2+.34*worn,1.1,.78].map(k=>mul(col,k))};
  };
  let a=section(-.5);
  const end=(q,side)=>{
    const c=mul(col,.74);
    for(let j=1;j<6;j++)for(const p of side>0?[q.pts[0],q.pts[j],q.pts[j+1]]:[q.pts[0],q.pts[j+1],q.pts[j]])
      V(p,mul(X,side),p[1]-y,p[2]-z,c,END_GRAIN);
  };
  end(a,-1);
  for(const f of [-.4,-.26,-.13,.02,.15,.28,.41,.5]){
    const b=section(f);
    for(let j=0;j<6;j++){
      const put=(q,k)=>V(q.pts[j+k],q.n[j][k],s+q.x,t+down[j+k],q.c[j+k],WOOD);
      put(a,0);put(b,1);put(b,0);put(a,0);put(a,1);put(b,1);
    }
    a=b;
  }
  end(a,1);
  const under=x=>[x,y-.0465,z-.083],left=under(-w/2),right=under(w/2);
  face(left,right,at(right,Z,.166),at(left,Z,.166),[0,-1,0],mul(col,.52),WOOD,w,.166,s-w/2,t);
}
// A front gable board, cut around the attic window.
function gable(x,z,width,h,depth,col){
  const o=windows[3],a=[x,4,z],b=[x,4+h,z];
  // The board ends sit in the attic casing, a little behind its reveal.
  const cuts=abs(x-o.p[0])<o.w/2+width/2?[[(o.p[1]-o.h/2-.005-4)/h,(o.p[1]+o.h/2+.005-4)/h]]:[];
  board(a,b,[width,0,0],[0,0,depth],col,cuts);
}
function walls(){
  const open=(id,c,axis)=>{const o=windows[id];return [o.p[axis]-c,o.p[1]-2.37,o.w,o.h]};
  for(const d of [-1,1]){
    wallWithOpening([2.082*d,2.37,-.19],X,Z,2.984,3.34,.24,[open(d<0?1:2,2.082*d,0)],tar);
    wallWithOpening([3.39*d,2.37,-2.87],Z,X,5.65,3.34,.22,d<0?[open(6,-2.87,2)]:[open(4,-2.87,2),open(5,-2.87,2)],tar);
  }
  // A dark lining behind the siding under the boarded window. Even
  // through a split between boards the figure's boots stay concealed.
  const x=3.583;
  face([x,.74,-4.94],[x,.74,-3.84],[x,1.293,-3.84],[x,1.293,-4.94],X,tar,WOOD,1.1,.553);
}
// The floor nail heads need the exact surface height on either side of each joint.
const roomPlanks=[],plankWidth=6.56/33;
// Everything new to the shell: the floor, the rear and left finish, the eave infill,
// the window linings and the moonward casement. Built from its own seed.
function shell(){
  // Wide floor planks running front to back, butted at random. Under the doorway they run out to the sill.
  for(let i=0;i<33;i++){
    const x=-3.28+plankWidth*(i+.5),z1=abs(x)<.62?-.24:-.31,joint=rnd(-4.6,-1.2),tops=[];
    roomPlanks[i]={x,joint,tops};
    for(const [a,b] of [[-5.57,joint],[joint,z1]]){
      const y=.77+rnd(-.003,.003);
      tops.push(y+.03);
      block([x,y,(a+b)/2],[0,0,b-a-.004],[plankWidth-.007,0,0],[0,.06,0],mul(oak,rnd(.32,.6)));
    }
  }
  // Rear clapboards, in two lengths per course. Those across the barred doorway are made
  // twice, whole and cut round the opening, from the same numbers.
  for(let j=0;j<16;j++){
    let y=.81+j*.196,joint=rnd(-1.6,1.6);
    for(const [a,b] of [[-3.44,joint],[joint,3.44]]){
      const clap=(a,b)=>block([(a+b)/2,y,-5.735],[b-a-.006,rnd(-.009,.009),0],[0,.21,.035],[0,.012,-.09],mul(tint(0x785944),rnd(.5,1.15)));
      if(a<-2.84&&b>-1.76&&y-.105<2.96){
        const start=seed;
        batch=threshold('clapboards',false).stream;
        aside(start,()=>clap(a,-2.84));aside(start,()=>clap(-1.76,b));
        batch=threshold('clapboards',true).stream;clap(a,b);
        batch=solid;
      } else clap(a,b);
    }
  }
  // Rubble footing along the left and rear walls, matching the right and front.
  for(let j=0;j<3;j++){
    for(let z=-5.7;z<-.04;){
      let w=min(-z,rnd(.27,.83));
      box(-3.5,.1+.21*j,z+w/2,rnd(.1,.2),.205,w-.015,tint(0x635d54,rnd(.47,1.4)),ROCK);
      z+=w;
    }
    for(let x=-3.56;x<3.46;){
      let w=min(3.57-x,rnd(.32,.75));
      box(x+w*.5,.11+.21*j,-5.69,w-.012,.21,rnd(.09,.21),tint(0x625d51,rnd(.5,1.3)),ROCK);
      x+=w;
    }
  }
  // Boards close the gap between the side walls and the roof.
  for(const d of [-1,1])box(d*3.3,4.155,-2.87,.04,.35,5.6,tar);
  for(const id of [1,2,4,5,6])lining(id);
  const o=windows[6];sash(o.p,o.w,o.h,o.side,6);
}
// Iron nail heads in the floor, two to a plank over each joist, with the odd one missing.
// None under the rug, the hearthstone or the woodbox. Built from its own seed after
// everything else, so the boards themselves are unchanged.
function floorNails(){
  batch=solid;
  const col=tint(0x3a302a);
  for(let k=0;k<9;k++){
    const z=-.62-.6*k;
    for(const {x,joint,tops} of roomPlanks){
      if(x>-1.8&&x<1&&z>-4&&z<-2.3||x>1.7&&z>-4.2&&z<-2.9||x>2.55&&z>-2.9&&z<-2.35)continue;
      for(const d of [-1,1]){
        if(rnd()<.08)continue;
        const px=x+d*plankWidth*.28+rnd(-.008,.008),pz=z+rnd(-.012,.012);
        const paint=mul(col,rnd(.7,1.2)),roll=rnd(-.36,.36),rise=rnd(.0012,.0027);
        if(abs(pz-joint)<.011)continue;
        // Four forged facets in place of a full block sunk in the floor.
        const base=[px,tops[pz<joint?0:1]-.0001,pz],head=at(base,Y,rise);
        const corner=j=>at(base,dir(roll+PI*(.25+j*.5)),.008);
        for(let j=0;j<4;j++){
          const a=corner(j),b=corner(j+1),n=norm(cross(sub(b,head),sub(a,head)));
          for(const p of [head,b,a])V(p,n,p[0],p[2],paint,IRON);
        }
      }
    }
  }
}
// Boards that line a window opening, and the casing and stool on the room side.
function lining(id){
  const o=windows[id],a=o.w/2,b=o.h/2;
  const u=o.side?mul(Z,o.side):mul(X,-1),n=o.side?[-o.side,0,0]:mul(Z,-1);
  const face=o.side?[o.side*3.28,o.p[1],o.p[2]]:[o.p[0],o.p[1],-.31];
  // End the reveal within the glazing bar. The glass itself is at
  // .015 and must never share its plane with the sawn edge.
  const depth=dot(sub(face,o.p),n)+.018;
  const pt=(x,y,z)=>at(at(at(face,u,x),Y,y),n,z);
  const reveal=mul(oak,.38),col=mul(trim,.5);
  for(const d of [-1,1]){
    block(pt(d*(a-.01),0,-depth/2),mul(Y,o.h-.04),mul(u,.02),mul(n,depth),reveal);
    block(pt(0,d*(b-.01),-depth/2),mul(u,o.w),mul(Y,.02),mul(n,depth),reveal);
    // Butt the stiles between the horizontal rails. Overlapping the
    // faces produced four flickering squares at every window.
    block(pt(d*(a+.035),0,.012),mul(Y,o.h-.02),mul(u,.09),mul(n,.024),col);
    block(pt(0,d*(b+.035),.012),mul(u,o.w+.16),mul(Y,.09),mul(n,.024),col);
  }
  block(pt(0,-b+.012,.045),mul(u,o.w+.12),mul(Y,.034),mul(n,.11),mul(col,1.15));
  aside(27741+id,()=>{
    block(pt(0,-b-.016,.058),mul(u,o.w+.075),mul(Y,.025),mul(n,.061),mul(col,.73));
    for(const d of [-1,1]){
      const x=d*(a+.019);
      block(pt(x,0,.026),mul(Y,o.h-.059),mul(u,.014),mul(n,.01),mul(trim,.56));
    }
  });
}
function sash(p,w,h,side,id){
  let u=side?mul(Z,-side):X, n=side?mul(X,side):Z;
  const pt=(x,y,z)=>at(at(at(p,u,x),Y,y),n,z);
  function bar(x,y,z,l,b,d,c,m=WOOD){
    block(pt(x,y,z),l>b?mul(u,l):mul(Y,b),l>b?mul(Y,b):mul(u,l),mul(n,d),c,m);
  }
  let a=w/2,b=h/2,attic=id===3,lit=id<5;
  // A frame round the opening, standing where a solid backing panel used to.
  // Its four pieces take that panel's one place in the random sequence.
  const start=seed;
  bar(0,b+.0525,-.046,w+.21,.105,.1,tar);
  aside(start,()=>{
    bar(0,-b-.0525,-.046,w+.21,.105,.1,tar);
    for(let d of [-1,1])bar(d*(a+.0525),0,-.046,.105,h,.1,tar);
  });
  // The pane is real glass now, with the room behind it. Its UV offset says which window
  // it is, and its color is the warm haze its grime picks up from the lamplit room.
  const light=[null,[2.66,.848,.204],[1.46,.394,.081],[.381,.092,.023],[1.483,.427,.125],[.09,.11,.14],[.07,.09,.115]][id];
  batch=glass;
  face(pt(-a,-b,.015),pt(a,-b,.015),pt(a,b,.015),pt(-a,b,.015),n,lit?light:[0,0,0],GLASS_PANE,1,1,id*2,0);
  batch=solid;
  for(let d of [-1,1]){
    bar(d*(a+.058),0,.058,.11,h-.001,.083,mul(trim,.87));
    bar(0,d*(b+.057),.058,w+.25,.115,.107,mul(trim,.89));
    bar(d*(a-.028),0,.049,.056,h-.105,.069,dark);
    bar(0,d*(b-.027),.05,w,.051,.071,dark);
  }
  // Lap the head flashing over the casing. Its rear edge returns
  // through the clapboards, closing the gap visible from underneath.
  bar(0,b+.152,.036,w+.36,.079,.296,mul(oak,.86));
  bar(0,-b-.13,.109,w+.368,.076,.237,trim);
    aside(7729+id,()=>{
      // A stepped drip cap and two sawn consoles under the deep sill.
      const cap=mul(trim,.78),brass=mul(tint(0xb08852),.62);
      // A cove beds the flashing on the casing, and a bead runs round inside the frame.
      moulding(pt(-a-.166,b+.098,.112),pt(a+.166,b+.098,.112),[[0,-.018],[.004,-.018],[.012,-.004],[.03,.005],[.056,.013],[0,.016]],mul(trim,.72));
      for(const d of [-1,1]){
        bar(d*(a+.004),0,.1005,.011,h-.02,.009,mul(trim,1.1));
        bar(0,d*(b-.0005),.112,w+.012,.011,.009,mul(trim,1.05));
      }
      bar(0,b+.198,.103,w+.415,.023,.196,cap);
      bar(0,-b-.167,.126,w+.316,.021,.189,mul(oak,.64));
      for(const d of [-1,1]){
        const x=d*(a-.047);
        bar(x,-b-.24,.048,.081,.135,.083,cap);
        beam(pt(x,-b-.297,.071),pt(x,-b-.181,.177),.047,.061,mul(oak,.79));
        bar(x,-b-.201,.115,.103,.049,.146,dark);
        // A short brass strap on the stile. Keep the repairs and the
        // watcher's pane clear, including the shallow attic opening.
        const y=id===3?.055:-.048;
        bar(d*(a+.052),y,.109,.091,.145,.017,steel,IRON);
        tube(pt(d*(a+.094),y-.071,.114),pt(d*(a+.094),y+.071,.114),.018,.018,brass,BRASS,7,true);
        for(const off of [-.046,.046]){
          const q=pt(d*(a+.029),y+off,.116);
          tube(q,at(q,n,.009),.009,.006,brass,BRASS,6,true);
        }
        // Delicate leaded corners, outside the central panes. Each
        // triangle of mulberry glass has its own small reflected edge.
        if(id===1||id===3||id===4){
          const q=(r,t)=>pt(d*(a-.049-r),b-.046-t,.033);
          const A=q(0,0),B=q(id===1?.14:.198,0),C=q(0,.198);
          for(const v of d===1?[A,B,C]:[A,C,B])V(v,n,dot(v,u),v[1],claret,GARNET);
          beam(B,C,.018,.022,steel,IRON);
          tube(q(.057,.057),at(q(.057,.057),n,.016),.025,.018,brass,BRASS,6,true);
        }
      }
      // Two halves of a sash catch on the room side of the meeting rail.
      bar(0,.003,.005,.124,.043,.028,steel,IRON);
      tube(pt(-.028,0,.001),pt(-.028,0,-.033),.019,.015,brass,BRASS,8,true);
      beam(pt(-.028,0,-.027),pt(.045,.017,-.034),.013,.014,brass,BRASS);
    });
  // The upper sash has one broad pane between the two margin lights.
  // A full-height centre bar would hide one eye on the approach from
  // the path, even though both are visible from the porch.
  const margin=id<=2?.364:.25,transom=(id<=2||id===5)?.326:.247;
  if(id<=2){
    bar(0,-b/2,.054,.062,b,.074,dark);
    aside(2916+id,()=>{
      // Mitres all the way round the garnet pane. The horizontal ties
      // tuck into the lead rather than lying flush across its corners.
      const middle=(transom*h+b-.04)/2,high=b-.04-middle,wide=.158;
      const len=hypot(wide,high),dx=.008*len/high,dy=.008*len/wide;
      for(const s of [-1,1]){
        for(const k of [-1,1]){
          const corner=(v,z)=>pt(s*(wide+v*dx),middle,z);
          const tip=(v,z)=>pt(0,middle+k*(high+v*dy),z);
          const low=.0355,top=.0545;
          for(const v of [-1,1]){
            const z=v>0?top:low;
            face(tip(-1,z),corner(-1,z),corner(1,z),tip(1,z),mul(n,v),steel,IRON,len,.016);
            face(tip(v,low),corner(v,low),corner(v,top),tip(v,top),
              norm(at(mul(u,v*s*high),Y,v*k*wide)),steel,IRON,len,top-low);
          }
        }
        beam(pt(s*wide,middle,.045),pt(s*margin*w,middle,.045),.013,.015,steel,IRON);
      }
    });
  }else bar(0,0,.054,.062,h,.074,dark);
  // Fit the meeting rail between the two beads.
  bar(0,0,.069,w-.004,.063,.072,dark);
  for(let d of [-1,1]){
    if(!attic)bar(d*w*margin,0,.047,.022,h,.039,tar);
    if(!attic||d<0)bar(0,d*h*(d>0?transom:.247),.045,w,.027,.044,tar);
  }
  // Weather-beaten salvage boards and iron nail heads.
  const repairs=[0,[[-.66,-.127,.197]],[[.22,.56,.18],[-.63,-.21,.153]],[[.26,-.17,.153]],[],[[.35,.09,.18],[-.3,-.38,.24]],[[.3,.12,.17],[-.26,-.4,.2]]][id];
  for(const [y1,y2,height] of repairs){
    // Sit the board against the casing. Its spikes follow the slope of
    // the plank rather than the height at its far, overhanging end.
    let z=rnd(.135,.136);
    beam(pt(-a-.16,y1,z),pt(a+.14,y2,z),height,.057,mul(oak,rnd(.5,1.16)));
    // Packing at both nails lifts the repair clear of the meeting rail.
    aside(20917+id,()=>{
      for(const d of [-1,1]){
        const x=d*(a+.046);
        bar(x,mix(y1,y2,(x+a+.16)/(w+.3)),.103,.081,.11,.013,dark);
      }
    });
    for(let d of [-1,1]) for(let v of [-.036,.036]){
      const x=d*(a+.046);
      let q=pt(x,mix(y1,y2,(x+a+.16)/(w+.3))+v,z+.028);
      tube(q,at(q,n,.009),.013,.012,steel,IRON,7,true);
    }
  }
}
function door(){
  for(let d of [-1,1]){
    post(d*.657,1.969,.022,.145,2.39,.22,mul(trim,.93));
    post(d*.598,1.969,-.073,.044,2.37,.19,dark);
  }
  box(0,3.198,.024,1.535,.166,.238,trim);
  box(0,.8,.024,1.37,.051,.315,oak);
  aside(28199,()=>{
    // A shallow stop covers the clearance required by the outer arc
    // of the swinging corner. Raise the threshold under the closed leaf.
    for(const d of [-1,1])post(d*.57,1.969,.093,.078,2.37,.038,dark);
    box(0,.832,-.028,1.148,.016,.217,dark);
    box(0,.832,.087,1.149,.017,.018,agedGold,BRASS);
    for(const h of [.29,1.94])for(const d of [-1,1]){
      const p=(x,y)=>add(doorHinge,[x,h+y*d,0]);
      tube(p(0,.038),p(0,.079),.017,.017,steel,IRON,8,true);
      tube(p(0,.078),p(0,.094),.017,.012,agedGold,BRASS,8,true);
      box(...p(.032,.057),.059,.033,.026,steel,IRON);
    }
  });
  // The leaf is built at rest in its own stream and turned on the hinge each frame.
  let hinge=doorAxis(doorRest),u=norm([-.72,0,-.699]),n=cross(Y,u);
  const p=(x,y,z)=>at(at(at(hinge,u,x),Y,y),n,z);
  batch=actors.door.stream;
  for(let i=0;i<7;i++)block(p(.0795+i*.159,1.176,0),mul(Y,2.258),mul(u,.157),mul(n,.068),mul(oak,rnd(.47,.85)));
  for(let y of [.16,1.032,2.144])block(p(.553,y,.057),mul(u,1.093),mul(Y,.145),mul(n,.069),dark);
  for(let x of [.069,1.036])block(p(x,1.173,.053),mul(Y,2.252),mul(u,.128),mul(n,.062),dark);
  for(let y of [.29,1.94])block(p(.141,y,.086),mul(u,.284),mul(Y,.054),mul(n,.014),steel,IRON);
  lump(p(.987,1,.154),[.054,.054,.055],tint(0xa0703e),BRASS,12,8,0);
  // The keeper, spindle and both handles travel with the leaf, including
  // the less ornate side that faces the viewer when the door slams.
  aside(82973,()=>{
    const brass=tint(0xa0703e);
    // Deep inner stiles and fielded panels sit just behind the sealed
    // door's eyes. The rails are part of the moving leaf on both faces.
    const inner=mul(oak,.64);
    for(const x of [.073,1.039])
      block(p(x,1.174,-.064),mul(Y,2.254),mul(u,.11),mul(n,.065),inner);
    for(const [y,h] of [[.105,.116],[1.017,.153],[2.213,.153]])
      block(p(.556,y,-.063),mul(u,.856),mul(Y,h),mul(n,.065),inner);
    for(const [y,h] of [[.551,.736],[1.614,1.003]]){
      block(p(.556,y,-.057),mul(Y,h),mul(u,.818),mul(n,.048),mul(oak,.55));
      for(const d of [-1,1]){
        block(p(.556+d*.391,y,-.083),mul(Y,h),mul(u,.026),mul(n,.023),oak);
        block(p(.556,y+d*(h/2-.014),-.083),mul(u,.75),mul(Y,.026),mul(n,.023),oak);
      }
    }
    for(const d of [-1,1]){
      const offset=d>0?.092:-.096;
      block(p(.987,.954,offset),mul(u,.089),mul(Y,.219),mul(n,.014),steel,IRON);
      tube(p(.987,1,offset),p(.987,1,offset+d*.037),.047,.017,brass,BRASS,10,true);
      tube(p(.987,.90,offset),p(.987,.90,offset+d*.009),.021,.019,brass,BRASS,8,true);
      block(p(.987,.897,offset+d*.01),mul(u,.008),mul(Y,.024),mul(n,.004),tar,IRON);
    }
    lump(p(.987,1,-.157),[.042,.042,.044],brass,BRASS,10,6,0);
    for(const y of [.29,1.94]){
      // The strap wraps around the edge to the moving middle knuckle.
      beam(p(.005,y,.092),p(.005,y,-doorOffset),.051,.015,steel,IRON);
      tube(p(0,y-.037,-doorOffset),p(0,y+.037,-doorOffset),.017,.017,rust,IRON,8,true);
      for(const x of [.075,.226])tube(p(x,y,.091),p(x,y,.104),.015,.01,brass,BRASS,6,true);
    }
    // A heavy drop ring and strike plate travel with the outer face.
    tube(p(.554,1.704,.029),p(.554,1.704,.063),.095,.072,steel,IRON,10,true);
    tube(p(.554,1.704,.061),p(.554,1.704,.113),.054,.031,brass,BRASS,8,true);
    tube(p(.554,1.443,.031),p(.554,1.443,.079),.053,.041,brass,BRASS,9,true);
    const ring=[];
    for(let i=0;i<=18;i++){
      const t=i*TAU/18;
      ring.push(p(.554+.111*sin(t),1.574+.13*cos(t),.097+.006*cos(t)));
    }
    wire(ring,.014,brass,BRASS,6);
    lump(ring[9],[.029,.034,.028],steel,IRON,8,4,0);
    // Lancet mouldings in the upper panel, set back from the ironwork.
    for(const d of [-1,1]){
      const edge=.554+d*.322;
      beam(p(edge,1.096,.047),p(edge,1.749,.047),.033,.035,trim);
      beam(p(.554,1.1,.047),p(edge,1.1,.047),.031,.035,trim);
      let from=p(edge,1.742,.047);
      for(let i=1;i<=5;i++){
        const a=1.28*i/5,tip=p(.554+d*(.322-.45*(1-cos(a))),1.742+.34*sin(a),.047);
        beam(from,tip,.035,.034,trim);from=tip;
      }
    }
  });
  batch=solid;
  skip(4); // Two glowing strips that once faked lamplight in the crack behind the door.
}

// Height of the stair rail's centre line. It dies into the newel just under its cap.
const stairRail=z=>.945+.4293*(3.36-z);
// Turned spindle between a pair of square shoes: a ring, a long vase and a slim neck. The
// two original wood grain offsets remain the only numbers consumed in the house sequence.
function baluster(x,z,y0,y1,col){
  const h=y1-y0;
  aside(seed,()=>{
    for(const y of [y0+h*.11,y1-h*.1])post(x,y,z,.05,h*(y<y0+h/2?.22:.2),.05,col);
    turned([x,y0,z],[[.015,.215],[.024,.225],[.026,.24],[.021,.256],[.014,.268],[.017,.3],[.027,.355],
      [.03,.41],[.027,.47],[.02,.56],[.014,.68],[.013,.735],[.022,.75],[.024,.765],[.02,.78],[.014,.805]]
      .map(([r,y,k])=>[r,y*h,k]),8,mul(col,1.08));
    turned([x,y0+h*.41,z],[[.029,-.012],[.034,-.008],[.034,.008],[.029,.012]],8,mul(agedGold,.5),BRASS);
  });
  skip(2);
}
const railSection=[[0,-.042],[.05,-.042],[.054,-.026],[.072,-.017],[.08,-.003],[.08,.018],[.074,.033],[.062,.042],[0,.042]];
// The front posts: a moulded plinth, planed arrises and a cap that steps out under the beam.
function porchPost(x,z,col){
  const hx=.0795,hz=.0905,o=[x,0,z],wet=mul(oak,.42);
  moulded(o,hx,hz,[[.02,.77],[.02,.878],[.014,.896],[.007,.902],[.007,.914],[0,.93]],wet,WOOD,{lid:false});
  chamfered(x,z,hx,hz,.9,3,[1.02,2.8],.017,col);
  moulded(o,hx,hz,[[0,2.868],[.013,2.878],[.013,2.893],[.005,2.905],[.005,2.94],[.012,2.962],[.03,2.988],
    [.05,3.004],[.05,3.03],[.043,3.036],[.043,3.074]],wet,WOOD,{lid:false});
}
function porch(){
  box(0,3.164,1.844,7.626,.192,.213,dark);
  for(let d of [-1,1]){
    for(let k of [1.115,3.458]){
      let x=k*d;
      const col=mul(oak,rnd(.66,.94));
      aside(seed,()=>porchPost(x,1.837,col));
      skip(8);
      beam([x,2.437,1.835],[x+(k>3?-.59:.535)*d,3.111,1.835],.113,.119,mul(oak,.76));
      beam([x,2.54,1.828],[x,3.368,1.046],.097,.107,dark);
    }
    for(let y of [.96,1.58,1.663]){
      const top=y>1.62;
      if(top)aside(seed,()=>{
        // A broad moulded grip, flat enough on the crown to stand a candle on.
        moulding([1.125*d,y,1.834],[3.435*d,y,1.834],railSection,trim);
        moulding([3.46*d,y,1.883],[3.46*d,y,.032],railSection,trim);
      });
      if(top){skip(4);continue}
      box(2.28*d,y,1.834,2.31,.084,.086,dark);
      beam([3.46*d,y,1.883],[3.46*d,y,.032],.084,.086,dark);
    }
    for(let i=0;i<11;i++){
      if(![2,3].includes(i)||d===1){
        const x=1.293+i*.196,lean=rnd(-.018,.018),c=mul(oak,rnd(.52,.87));
        if(i%2===0)baluster(d*x,1.84,.99,1.555,c);
        else beam([d*x,.99,1.84],[d*(x+lean),1.555,1.84],.044,.043,c,WOOD,X);
      }
      if(i<8)post(d*3.458,1.251,.204+i*.21,.048,.59,.048,oak);
    }
  }
  for(let j=0;j<14;j++){
    let x=(j-6.5)*.58;
    beam([x,3.93,.016],[x,3.158,2.374],.14,.092,mul(oak,.69));
  }
  beam([-3.97,3.235,2.315],[3.97,3.235,2.315],.157,.097,mul(trim,.64));
}
// One side of a pointed arch, cut from a single board. Follow the
// curve of the grain and meet the other half on a plumb cut.
function archSide(x,y,d,col){
  let u=rnd(0,8);
  const v=rnd(0,8),point=(i,k,z)=>{
    const a=i*PI/8;
    return [x+d*(.269+k*.033)*cos(a),y+(.3+k*.038)*sin(.68*a)+.008*i,z];
  };
  skip(6); // Four former lengths of stock.
  for(let i=1;i<=4;i++){
    const length=hypot(...sub(point(i,0,0),point(i-1,0,0)));
    for(const sign of [-1,1]){
      const z=.125+.0415*sign;
      face(point(i-1,-1,z),point(i,-1,z),point(i,1,z),point(i-1,1,z),
        mul(Z,sign),col,WOOD,length,.066,u,v);
      const a=point(i-1,sign,.0835),b=point(i,sign,.0835);
      const out=norm(mul(cross(sub(b,a),Z),d*sign));
      face(a,b,at(b,Z,.083),at(a,Z,.083),out,mul(col,sign>0?1.09:.66),WOOD,length,.083,u,v+.066);
    }
    u+=length;
  }
}
// Timber tracery raised off the split boards of the gable. Each arch steps
// down with the roof and bears on a common sill above the porch flashing.
function porchJoinery(){
  const walnut=mul(oak,.63),bronze=tint(0x82603c);
  for(const d of [-1,1]){
    const p=(x,y,z=.125)=>[d*x,y,z];
    beam(p(.78,4.18),p(2.88,4.18),.104,.125,walnut);
    beam(p(.8,6.29),p(2.91,4.18),.085,.121,walnut);
    for(let i=0;i<3;i++){
      const x=1.13+.61*i,y=5.83-.60*i;
      for(const s of [-1,1]){
        const foot=x+.269*s;
        beam(p(foot,4.2),p(foot,y-.29),.059,.082,walnut);
        archSide(d*x,y-.3,d*s,walnut);
        box(d*foot,y-.32,.127,.074,.068,.094,bronze,BRASS);
      }
      // Pendant keystone below the rake.
      const anchor=7.09-x;
      tube(p(x,anchor),p(x,y-.093),.045,.012,bronze,BRASS,6);
    }
    // Stepped capitals and a slim bead down the entry reveal.
    moulded([d*.662,0,.028],.0725,.116,[[.01,.82],[.01,.99],[.003,1.008],[0,1.014]],walnut,WOOD,{lid:false});
    moulded([d*.662,0,.028],.0725,.116,[[0,2.925],[.009,2.934],[.009,2.95],[.003,2.96],[.003,2.99],[.014,3.012],[.026,3.024],[.026,3.118]],walnut,WOOD,{lid:false});
    tube(p(.667,1.02,.13),p(.667,2.92,.13),.014,.014,mul(bronze,.5),BRASS,6);
    // Square stage brackets below the skirt where the stair stringers meet it.
    box(d*1.114,.607,2.014,.203,.198,.058,dark);
    tube(p(1.114,.61,2.034),p(1.114,.61,2.059),.035,.026,steel,IRON,7,true);
  }
  // A weathered diamond skirt between the piers. Clip every lath at
  // the rails, apart from the few split short on the west side.
  for(const side of [-1,1]){
    box(2.29*side,.065,1.914,1.861,.086,.106,walnut);
    for(let d of [-1,1])for(let i=0;i<10;i++){
      const x=1.198+.238*i,cuts=side<0&&i===3&&d<0;
      const left=max(1.369,x-.211),right=min(3.188,x+(cuts?-.027:.211));
      if(right-left<.065)continue;
      const p=t=>[side*t,.304+d*(t-x)*1.037,1.866+d*.0145];
      beam(p(left),p(right),.048,.031,mul(oak,rnd(.36,.65)));
    }
  }
  eaveCarving();
}
// Each bay between rafter tails has a scalloped, sawn edge. The fillet
// catches light around the arch and breaks at the missing right pendant.
function eaveCarving(){
  const trimEdge=tint(0xab8558),paint=tint(0x775138);
  const cap=mul(oak,.59);
  box(0,3.251,2.396,7.958,.039,.061,cap);
  box(0,3.176,2.384,7.958,.026,.064,trimEdge);
  for(let i=-6;i<=6;i++){
    const x=.58*i,col=mul(paint,rnd(.53,.89));
    const corner=(k,z)=>[x+.249*cos(k*PI/8),2.999+.148*sin(k*PI/8),z];
    for(let j=0;j<8;j++){
      const a=corner(j,2.404),b=corner(j+1,2.404);
      const c=corner(j+1,2.354),d=corner(j,2.354);
      for(const [l,r,s] of [[a,b,1],[c,d,-1]])
        face(l,r,[r[0],3.186,r[2]],[l[0],3.186,l[2]],mul(Z,s),col,WOOD,.083,.14,x,j*.36);
      face(a,b,c,d,norm(cross(Z,sub(b,a))),cap,WOOD,.089,.05);
      // A narrow raised lip follows the grain around the cut.
      face(at(a,Z,.003),at(b,Z,.003),add(b,[0,.017,.003]),add(a,[0,.017,.003]),Z,trimEdge,WOOD,.06,.017);
    }
  }
  for(let i=0;i<14;i++){
    const x=.58*(i-6.5);
    box(x,3.103,2.375,.098,.192,.078,cap);
    tube([x,3.105,2.407],[x,3.105,2.427],.029,.019,agedGold,BRASS,6,true);
    if(i!==11)turned([x,2.891,2.371],[[0,0,1.3],[.02,.01,1.2],[.028,.03],[.022,.052,.8],[.015,.066,.7],[.03,.078],[.037,.099],[.044,.125,.7]],8,paint);
  }
  // Carved shoulders along the gable verge and a fan above the attic.
  for(const d of [-1,1]){
    const q=(x,y,z)=>[x*d,y,z];
    beam(q(.017,7.186,.683),q(4.08,3.65,.683),.044,.036,paint);
    for(let i=0;i<8;i++){
      const x=.354+i*.46,y=7.178-.87*x;
      tube(q(x,y,.68),q(x,y,.713),.036,.026,agedGold,BRASS,7,true);
    }
    // Taper into the overhang at the two corners of the gable.
    beam(q(3.469,3.898,.042),q(3.469,3.898,.586),.103,.099,dark);
    beam(q(3.493,3.327,.062),q(3.493,3.901,.516),.084,.073,cap);
    beam(q(.049,6.037,.491),q(.53,6.449,.491),.042,.063,paint);
    beam(q(.049,6.037,.491),q(.238,6.774,.491),.03,.053,paint);
  }
  tube([0,6.066,.422],[0,6.066,.544],.106,.088,agedGold,BRASS,10,true);
  tube([0,6.066,.542],[0,6.066,.574],.071,.049,claret,GARNET,8,true);
}
function roof(){
  function cover(peak,u,down,length,width,step,span){
    let n=norm(cross(u,down)); if(n[1]<0)n=mul(n,-1);
    let center=at(peak,down,length*.5);
    block(center,mul(down,length),mul(u,width),mul(n,.108),tar);
    // Split cedar shakes with staggered courses and overlapping tails.
    let count=Math.ceil(length/step);
    for(let k=0;k<count;k++){
      let t=length-k*step;
      for(let off=-width*.5;off<width*.5-.005;){
        let b=min(width*.5-off,rnd(.65,1.4)*span);
        let size=min(t+.011,step*1.39)+rnd(-.025,.026);
        let p=at(at(at(peak,u,off+b*.5),down,t-size*.5),n,.093+rnd(-.007,.007));
        let col=mul(pick([tint(0x4a4138),tint(0x4f493e),tint(0x463e38),tint(0x514136)]),rnd(.56,1.18));
        // No walk is high enough to see over the eave of the west slope. The one round the
        // dead tree looks up the east.
        if(u===Z&&k>1&&down[0]<0)skip(2);
        else{
          // Adjacent courses overlap. Stagger the cheeks of the two
          // outside shakes so that they don't share a face at the verge.
          const lip=.004*(k%3),start=off===-width*.5?lip:0,end=off+b>=width*.5-.005?lip:0;
          shake(at(p,u,(end-start)*.5),at(mul(down,size),n,.047),mul(u,b-.005+start+end),mul(n,.042),col);
        }
        off+=b;
      }
    }
  }
  const len=hypot(4.059,3.516);
  for(let d of [-1,1]){
    let slope=norm([d*4.059,-3.516,0]);
    cover([0,7.198,-2.87],Z,slope,len,6.963,.272,.232);
    // Plumb cuts meet on the ridge. Project the stock width onto
    // the vertical to keep the same thickness normal to the rake.
    const verge=(z,peak,span,eave,w,h,col)=>{
      const run=[span*d,eave-peak,0],p=at([0,peak,z],run,.5);
      block(p,run,mul(Y,w*hypot(...run)/span),mul(Z,d*h),col);
    };
    for(let z of [-6.33,.597]){
      verge(z,7.178,4.11,3.602,.258,.168,mul(oak,.82));
      verge(z+.059,7.297,4.136,3.7034,.069,.109,trim);
      verge(z-.106,6.93,3.48,3.929,.132,.142,dark);
    }
    for(let i=0;i<13;i++){
      let z=.455-.554*i;
      beam([3.45*d,4.051,z],[4.079*d,3.51,z],.116,.078,mul(oak,.67));
    }
    beam([4.068*d,3.682,.571],[4.068*d,3.682,-6.329],.21,.144,dark);
    beam([d*3.892,3.946,-.064],[d*3.892,3.16,2.365],.176,.124,oak);
  }
  beam([0,7.291,.747],[0,7.291,-6.419],.134,.258,tint(0x48463e),IRON);
  cover([0,4.055,-.097],X,norm([0,-.793,2.485]),2.623,7.925,.226,.206);
  // Exposed truss at peak.
  for(let d of [-1,1]){
    beam([0,5.96,.404],[1.65*d,5.489,.404],.107,.128,dark);
    beam([.04*d,5.997,.403],[.61*d,6.428,.403],.096,.106,oak);
  }
  post(0,6.513,.404,.135,1.284,.144,oak);
}
// One split shake: its weathered face, butt and two cheeks. The rest lies on the battens or
// under the next course, where the timber has also kept darker.
function shake(p,u,v,w,col){
  const a=mul(u,.5),b=mul(v,.5),c=mul(w,.5),handed=dot(cross(u,v),w)<0?-1:1,s=rnd(0,8),t=rnd(0,8);
  const E=add(sub(sub(p,a),b),c),F=add(E,u),G=add(F,v),H=add(E,v);
  const x=hypot(...u),y=hypot(...v),z=hypot(...w),n=norm(mul(cross(u,v),handed));
  const head=mul(col,.72),butt=mul(col,1.12),end=mul(col,.7),down=q=>sub(q,w);
  const top=[[E,s,t,head],[F,s+x,t,butt],[G,s+x,t+y,butt],[E,s,t,head],[G,s+x,t+y,butt],[H,s,t+y,head]];
  if(handed<0)top.reverse();
  for(const [q,i,j,k] of top)V(q,n,i,j,k,SHINGLE);
  face(down(F),down(G),G,F,norm(u),end,SHINGLE,y,z,s,t+.2);
  for(const [q,r,d] of [[E,F,-1],[H,G,1]])face(down(q),down(r),r,q,mul(norm(v),d),end,SHINGLE,x,z,s,t+3);
}
function chimney(){
  let x=2.595,z=-3.568;
  box(x,5.945,z,.742,2.356,.832,dark,ROCK);
  for(let i=0;i<16;i++){
    let y=4.8+.152*i;
    for(let d of [-1,1]){
      let ofs=rnd(-.128,.128);
      for(let s of [-1,1]){
        let c=mul(pick([tint(0x6a574b),tint(0x554b40),tint(0x7b604f)]),rnd(.55,1.06));
        let w=.436-s*ofs;
        box(x+s*(.436-w/2),y,z+d*.419,w-.013,.144,rnd(.104,.163),c,ROCK);
        box(x+d*.391,y,z+s*(.436-w/2),rnd(.103,.142),.145,w-.012,mul(c,rnd(.7,1.24)),ROCK);
      }
    }
  }
  box(x,7.217,z,1.014,.161,1.078,tint(0x534a43),ROCK);
  tube([x,7.26,z],[x,7.545,z],.25,.23,steel,IRON,11);
  skip(2); // The old solid flue cap is now an open, rolled lip.
  lathe([x,7.543,z],[[.222,0],[.299,0],[.255,.056],[.2,.056],
    [.198,0],[.191,-.157],[0,-.157]],11,tar,IRON);
  chimneySmoke(x,7.585,z);
}
// Smoke rises from inside the rolled lip and bends east over the yard.
// Incline the slices so they overlap from the foot of the stack as
// well as from the trail. Paint from the top down, farthest first.
actors.smoke=new Actor();
actors.smoke.castShadow=false;
actors.smoke.translucent=true;
function chimneySmoke(x,y,z){
  const saved=batch;
  batch=actors.smoke.stream;
  const count=18,reach=1.76,height=i=>.7*(pow(7,i/count)-1);
  const centre=t=>[x+.215*t*t,y+t,z+.036*t*t];
  const right=[1,.07,0],back=[0,.456,1],n=norm(cross(right,back));
  for(let i=count;i>0;i--){
    const h=height(i),l=height(i-1),t=(h+l)/2,o=centre(t);
    const radius=.154+.22*t,r=reach*radius;
    const p=(u,v)=>at(at(o,right,u),back,v);
    // Store the thickness in units of the local radius, and the
    // height of the flue. The shader accounts for the viewing angle.
    const thick=dot(sub(centre(l),centre(h)),n)/radius;
    face(p(-r,-r),p(r,-r),p(r,r),p(-r,r),n,[thick,y,0],CHIMNEY_SMOKE,2*reach,2*reach,-reach,-reach);
  }
  batch=saved;
}
// The porch lantern: a rolled pan, six flat bars under a swept and vented hood, and a chimney
// of old glass. The glass is one luminous skin, so the flame is painted into it: hot behind
// the middle of each pane, amber where the bars and the sooted ends hold the light back.
function lantern(){
  aside(seed,()=>{
    const p=(x,y,z)=>add(lamp,[x,y,z]),iron=mul(steel,.72),brass=mul(agedGold,.72);
    turned(p(0,0,0),[[.03,-.264],[.07,-.258],[.111,-.238],[.121,-.226],[.122,-.206],[.113,-.198],[.109,-.178],[.086,-.17],[.05,-.17]],16,iron,IRON);
    turned(p(0,0,0),[[.107,.168],[.146,.17],[.16,.178],[.162,.192],[.146,.203],[.116,.212],[.086,.233],[.066,.262],[.057,.284],[.057,.301],
      [.069,.306],[.069,.317],[.045,.33],[.024,.352],[.016,.378],[.009,.386]],16,iron,IRON);
    // Vent slots cut in the neck of the hood, with a spill of light behind them.
    for(let i=0;i<8;i++){
      const d=dir((i+.5)*TAU/8),n=dir((i+.5)*TAU/8+PI/2),q=(w,y)=>at(at(p(0,y,0),d,.0578),n,w);
      face(q(-.007,.287),q(.007,.287),q(.007,.298),q(-.007,.298),d,[1.6,.42,.07],GLOW);
    }
    for(let i=0;i<6;i++){
      const d=dir(i*TAU/6);
      beam(at(p(0,-.176,0),d,.094),at(p(0,.176,0),d,.114),.013,.009,iron,IRON,d);
      const a=i*TAU/6,arch=t=>at(p(0,.112+.05*sin(t*PI),0),dir(a+t*PI/3),.107+.003*sin(t*PI));
      for(let j=0;j<6;j++)tube(arch(j/6),arch((j+1)/6),.0055,.0055,brass,BRASS,4);
      // A ball pinned over the head of each bar.
      lump(at(p(0,.185,0),d,.162),[.009,.009,.009],brass,BRASS,6,4,0);
    }
    for(const [y,r] of [[-.216,.1225],[.185,.1625]])
      turned(p(0,y,0),[[r-.004,-.007],[r+.002,-.004],[r+.002,.004],[r-.004,.007]],16,brass,BRASS);
    turned(p(0,-.36,0),[[.004,0],[.012,.008],[.04,.036],[.044,.054],[.034,.074],[.02,.086],[.039,.096],[.05,.106]],10,brass,BRASS);
    // The rod and its stem fitting on the rafter.
    tube(p(0,.38,0),p(0,1.217,0),.011,.0095,iron,IRON,6);
    turned(p(0,1.05,0),[[.008,0],[.02,.02],[.027,.045],[.034,.056],[.049,.119],[.104,.132]],10,iron,IRON);
    const k=24,rows=9,glass=(j,i)=>{
      const v=j/rows,y=mix(-.17,.176,v),a=i*TAU/k,pane=i%4/4,mid=sin(pane*PI);
      const heat=exp(-pow((v-.43)/.27,2))*pow(mid,1.4),edge=.3+.7*smooth(0,.16,v)*(1-smooth(.78,1,v));
      const c=[3*edge+16*heat,.98*edge+7.7*heat,.18*edge+2.4*heat],r=mix(.078,.104,v);
      return [at(p(0,y,0),dir(a),r),norm(at(dir(a),Y,-.075)),a,v,c,GLOW];
    };
    for(let j=0;j<rows;j++)for(let i=0;i<k;i++)
      for(const [a,b] of [[0,0],[1,1],[0,1],[0,0],[1,0],[1,1]])V(...glass(j+a,i+b));
  });
  skip(72);
}
// The rocking chair stands on the porch in its own stream, so it can rock and turn.
// Its rockers run along ahead; side runs across the seat.
const rockerAt=[2.61,.79,.907],rockerSide=[.94,0,-.342],rockerAhead=[.342,0,.94];
actors.rocker=new Actor();
function chair(){
  batch=actors.rocker.stream;
  const p=(x,y,z)=>[2.61+.94*x+.342*z,.79+y,.907+.94*z-.342*x];
  let c=mul(oak,.6);
  for(let d of [-1,1]){
    let x=d*.292;
    for(let i=-4;i<=4;i++){
      let end=j=>p(x,.018+j*j*.006,j*.121);
      beam(end(i),end(i+1),.055,.05,c);
    }
    beam(p(x,.064,.226),p(x,.699,.24),.048,.05,c);
    beam(p(x,.064,-.232),p(x,1.194,-.41),.05,.049,c);
    beam(p(x,.699,-.342),p(x,.69,.334),.051,.082,oak);
  }
  for(let i=-3;i<=3;i++){
    beam(p(.077*i,.449,-.28),p(.077*i,1.147,-.397),.03,.04,c);
    beam(p(-.31,.443,.079*i),p(.31,.443,.079*i),.037,.074,oak);
  }
  beam(p(-.322,1.143,-.403),p(.322,1.143,-.403),.12,.055,oak);
  aside(38017,()=>{
    // Side rails carry the seat boards. A scalloped crest connects two
    // turned finials, all in the chair's own moving frame.
    aside(38018,()=>{
      // The lowest ends of the back splats tenon into this cross rail.
      beam(p(-.296,.442,-.286),p(.296,.442,-.286),.062,.05,c);
      const brass=tint(0xad7e48);
      for(const d of [-1,1]){
        const x=d*.292;
        beam(p(x,.69,.333),p(x,.69,.352),.044,.076,c);
        beam(p(x,.653,.314),p(x,.599,.247),.025,.058,c);
        // Brass pegs seat the two feet and the crest on their stiles.
        for(const [y,z] of [[.066,-.235],[.066,.226],[1.147,-.403]])
          tube(p(x+.017*d,y,z),p(x+.034*d,y,z),.012,.008,brass,BRASS,6,true);
        carvedLeaf(p(0,1.148,-.377),p(.239*d,1.152,-.377),
          [0,.021,0],.012,rockerAhead,brass);
        beam(p(.282*d,1.08,-.396),p(.282*d,1.206,-.407),.04,.066,c,WOOD,rockerSide);
      }
      tube(p(0,1.148,-.38),p(0,1.148,-.363),.037,.029,brass,BRASS,9,true);
      tube(p(0,1.148,-.365),p(0,1.148,-.352),.026,.016,claret,GARNET,9,true);
    });
    for(const d of [-1,1]){
      const x=d*.292;
      beam(p(x,.394,-.29),p(x,.394,.276),.073,.052,c);
      beam(p(x,.16,-.25),p(x,.16,.23),.039,.036,c);
      tube(p(x,.04,-.228),p(x,.129,-.246),.033,.031,c,WOOD,7);
      tube(p(x,.04,.226),p(x,.129,.226),.033,.031,c,WOOD,7);
      turned(p(x,1.19,-.411),[[.031,0],[.018,.016],[.02,.024],[.032,.04],[.032,.054],[.02,.071],[0,.078]],9,oak);
      let from=p(x,1.19,-.406);
      for(let j=1;j<=6;j++){
        const tip=p(x*(1-j/6),1.19+.061*sin(j*PI/12),-.406);
        beam(from,tip,.027,.057,oak);from=tip;
      }
    }
    rockerCushion(p);
  });
  batch=solid;
}
// A piped, buttoned cushion on the rocking chair. Shape the cloth around
// the seat in its own frame so the cover moves with both rocking axes.
function rockerCushion(p){
  const velvet=tint(0x6f1f2c),piping=tint(0xb38958);
  const top=(u,v)=>{
    const x=u*(.254-.023*v**8),z=v*(.237-.023*u**8);
    const d=(abs(u)-.5)**2+(abs(v)-.5)**2;
    const h=.494+.057*(1-u**4)*(1-v**4)-.029*exp(-46*d);
    return p(x,h,z);
  };
  const bottom=(u,v)=>p(u*(.226-.018*v**8),.46,v*(.203-.018*u**8));
  for(let i=-6;i<6;i++)for(let j=-6;j<6;j++){
    const u=i/6,v=j/6;
    const a=top(u,v),b=top(u+1/6,v),c=top(u+1/6,v+1/6),d=top(u,v+1/6);
    const normal=norm(cross(sub(d,b),sub(c,a)));
    face(a,b,c,d,normal,velvet,BROCADE,1/12,1/12,(u+1)/2,(v+1)/2);
  }
  for(const d of [-1,1]){
    for(const s of [-1,1]){
      const tack=top(.5*d,.5*s);
      lump(tack,[.015,.008,.015],piping,BRASS,6,3,0);
    }
    for(const flip of [false,true]){
      const uv=t=>flip?[d,t]:[t,d],edge=[];
      for(let j=0;j<=12;j++){
        const t=j/6-1;
        edge.push(top(...uv(t)));
        if(!j)continue;
        const a=bottom(...uv(t-1/6)),b=bottom(...uv(t));
        face(a,b,edge[j],edge[j-1],mul(norm(flip?rockerSide:rockerAhead),d),mul(velvet,.69),CLOTH);
      }
      wire(edge,.005,piping,CLOTH,4);
    }
    // Turned collars below the arms and little brass rosettes.
    const x=.292*d;
    turned(p(x,.509,.238),[[.034,0],[.039,.017],[.03,.031],[.034,.06],[.043,.085],
      [.036,.099],[.03,.12],[.034,.146],[.042,.161]],9,oak);
    tube(p(x,.692,.348),p(x,.692,.359),.021,.014,piping,BRASS,7,true);
  }
}
function logs(){
  aside(84949,()=>{
    // Sleepers keep the bottom course out of the mud.
    for(const x of [3.77,4.157])beam([x,.047,-3.62],[x,.047,-1.53],.074,.118,dark,BARK);
  });
  // Solve the two supporting contacts for each layer rather than
  // dropping different diameters on the same grid. The slight inset
  // compensates for the flats of the nine-sided bark.
  const stack=[];
  for(let row=0;row<5;row++)for(let i=0;i<9-row;i++){
    const x=4.352+rnd(-.107,.074),r=rnd(.103,.112);
    let z=-1.64-.232*i,h=.082+.984*r;
    if(row){
      const a=stack[i],b=stack[i+1],dz=b.z-a.z,dh=b.h-a.h;
      const span=hypot(dz,dh),ra=(a.r+r)*.963,rb=(b.r+r)*.963;
      const u=(ra*ra-rb*rb+span*span)/(2*span),v=sqrt(max(0,ra*ra-u*u));
      z=a.z+(u*dz+v*dh)/span;
      h=a.h+(u*dh-v*dz)/span;
    }
    stack[i]={z,h,r};
    const p=[x,h,z];
    // Bury the back in the wall and use the actual bark edge for the
    // bevel, eliminating the pair of hidden discs on each log.
    tube([3.493,h,z],p,r,r,mul(dark,rnd(.56,1.19)),BARK,9);
    sawnEnd(p,r,1,mul(oak,rnd(.74,1.25)));
  }
}

// Nine-sided cuts on the shelter logs and the shorter billets by the
// hearth. Reverse both the winding and bevel for the opposite end.
function sawnEnd(p,r,d,col){
  const s=rnd(0,8),t=rnd(0,8),n=mul(X,d),f=r/.11;
  const cut=(a,k,depth)=>add(p,[d*depth*f,d*sin(a)*r*k,cos(a)*r*k]);
  const v=(q,c)=>V(q,n,q[1]-p[1]+.003*(s-4),q[2]-p[2]+.003*(t-4),c,END_GRAIN);
  const core=cut(s,.086,.008),center=mul(col,.48),bark=mul(col,.72);
  for(let j=0;j<9;j++){
    const a=TAU*j/9,b=TAU*(j+1)/9;
    const edge=cut(a,.812,.006),next=cut(b,.812,.006);
    v(core,center);v(next,col);v(edge,col);
    face(edge,next,cut(b,1,0),cut(a,1,0),
      norm([d,d*sin((a+b)*.5),cos((a+b)*.5)]),bark,WOOD,.057*f,.011*f);
  }
  for(const q of [cut(s,.26,.009),cut(s+.038,.814,.008),cut(s-.043,.814,.008)])v(q,tar);
}

// Carved leaves let into the bargeboards, joinery and fire tiles: a pointed oval with a crisp
// midrib, its cheeks hollowed so that light rolls along them. Cut stones stay as four facets.
function carvedLeaf(base,tip,span,height,out,col,m=BRASS){
  const crest=at(lerp(base,tip,.42),out,height),flip=dot(cross(span,sub(tip,base)),out)<0?-1:1;
  if(m===GARNET){
    const mid=lerp(base,tip,.42),rim=[base,add(mid,span),tip,sub(mid,span)];
    if(flip<0)rim.reverse();
    for(let i=0;i<4;i++){
      const a=rim[i],b=rim[(i+1)%4],n=norm(cross(sub(b,a),sub(crest,a)));
      for(const p of [a,b,crest])V(p,n,p[0]+p[2],p[1],col,m);
    }
    return;
  }
  const rows=[[0,0,0],[.17,.66,.62],[.42,1,1],[.7,.66,.68],[1,0,0]];
  for(const s of [-1,1]){
    const rib=rows.map(([t,,h])=>at(lerp(base,tip,t),out,height*h));
    const lip=rows.map(([t,w])=>at(lerp(base,tip,t),span,s*w));
    const n=rows.map((_,j)=>{
      const a=max(j-1,0),b=min(j+1,4),k=j===0?1:j===4?3:j;
      return norm(mul(cross(sub(lip[k],rib[k]),sub(rib[b],rib[a])),s*flip));
    });
    for(let j=1;j<5;j++){
      const quad=j===1?[[rib,0],[lip,1],[rib,1]]:j===4?[[rib,3],[lip,3],[rib,4]]:
        [[rib,j-1],[lip,j-1],[lip,j],[rib,j-1],[lip,j],[rib,j]];
      for(let i=0;i<quad.length;i+=3){
        const tri=quad.slice(i,i+3);
        if(s*flip<0)tri.reverse();
        for(const [edge,q] of tri){const p=edge[q];V(p,n[q],p[0]+p[2],p[1],edge===rib?mul(col,1.18):mul(col,.72),m)}
      }
    }
  }
}

// Split the long silhouette of the roof with a pair of crockets at
// either end of the front verge, rising towards the crescent.
function vergeTrim(){
  const copper=tint(0x946243),wood=tint(0x553627),edging=tint(0xb99966);
  for(const d of [-1,1]){
    // Sloping plinth and pointed castings stand proud of the shakes.
    const verge=(x,h,z=.638)=>[x*d,7.297-.869*x+h,z];
    beam(verge(.21,.024),verge(4.083,.024),.056,.148,steel,IRON);
    for(const [x,h] of [[1.462,.381],[3.851,.608]]){
      const base=verge(x,-.049);
      lathe(base,[[.094,0],[.088,.095],[.059,.123],[.036,.169],
        [.079,.187],[.031,.27],[0,h]],7,steel,IRON);
      for(const s of [-1,1]){
        const a=at(base,Y,.127),b=add(base,[s*.106,.172,0]);
        tube(a,b,.022,.015,steel,IRON,4);
        tube(b,at(b,Y,.108),.034,0,copper,BRASS,5);
      }
    }
    // Deep narrow inlays alternating with the old brass fastenings.
    for(let j=0;j<8;j++){
      const x=.354+.46*j;
      carvedLeaf(verge(x+.037,-.122,.702),verge(x+.416,-.122,.702),
        [.025*d,.029,0],.011,Z,j%2?copper:edging);
    }
    // Carved shields sit between the older timber ribs. Step the tops
    // down under the rake. Their colour echoes the door and the clock.
    for(let i=0;i<3;i++){
      const x=1.13+.61*i,top=5.658-.6*i,foot=4.226;
      const p=(off,y,z)=>[d*(x+off),y,z];
      const body=top-foot,waist=foot+body*.42;
      const shadow=mul(tar,.62);
      const crown=(width,h,z,c,m=WOOD)=>carvedLeaf(p(0,foot+.014,z),p(0,h,z),
        [width,0,0],.014,Z,c,m);
      box(d*x,foot+.5*body,.078,.067,.791*body,.042,shadow);
      crown(.233,top+.018,.083,shadow);
      // The worn copper rim catches moonlight along the painted edge.
      crown(.204,top+.009,.091,mul(edging,.75),BRASS);
      crown(.177,top,.098,mul(claret,1.16));
      // Pin the points to the painted field with a brass central spine.
      tube(p(0,foot,.138),p(0,top+.071,.138),.016,.009,copper,BRASS,5);
      for(const s of [-1,1]){
        const a=p(0,waist-.11*body,.134),b=p(.137*s,waist+.064*body,.134);
        carvedLeaf(a,b,[-s*d*.036,.046*body,0],.018,Z,edging);
      }
      if(i<2){
        carvedLeaf(p(0,waist,.144),p(0,waist+.287*body,.144),
          [.068,0,0],.022,Z,copper);
      }
      box(x*d,4.207,.193,.274,.032,.05,edging,BRASS);
    }
    // A second, narrower lancet frames the boarded attic sash. Use the
    // edges of the window casing for bearings and leave the glass clear.
    const g=(x,y)=>[x*d,y,.247];
    plumbBeam(g(.632,5.984),g(.341,6.131),.067,.091,wood);
    plumbBeam(g(.341,6.131),g(0,6.445),.067,.091,wood);
    for(const [x,y] of [[.632,6.009],[.34,6.143]]){
      tube(g(x,y-.037),g(x,y+.094),.043,.006,edging,BRASS,5);
    }
    beam(g(.564,5.974),g(.363,6.077),.014,.075,copper,BRASS);
    // Put a chamfered rib on the jamb, stopping above the repair board.
    beam([d*.628,4.49,.237],[d*.628,4.918,.237],.028,.061,edging,BRASS);
  }
  // Corbelled brickwork under a dentil course, with a hollow chimney
  // pot. The smoke still emerges at the original rim height.
  const x=2.595,z=-3.568,stone=tint(0x665047);
  box(x,6.692,z,.956,.081,1.025,mul(stone,.8),ROCK);
  box(x,6.804,z,.987,.157,1.053,stone,ROCK);
  for(const d of [-1,1]){
    for(let i=-2;i<=2;i++){
      const col=mul(stone,rnd(.77,1.18));
      box(x+.188*i,7.011,z+.463*d,.125,.257,.158,col,ROCK);
      box(x+.444*d,7.011,z+.185*i,.144,.257,.122,col,ROCK);
    }
  }
  box(x,7.144,z,1.091,.07,1.124,mul(stone,.75),ROCK);
  lathe([x,7.297,z],[[.306,0],[.307,.036],[.28,.054],[.243,.111]],11,rust,IRON);
  for(let i=0;i<11;i++){
    const ray=dir(i*TAU/11);
    tube(at([x,7.34,z],ray,.268),at([x,7.551,z],ray,.241),.028,.018,rust,IRON,4);
  }
}

// Half-round copper channels under the eaves, gone green, with the near fall returning to the
// corner of the house well above head height. Rain has kept the beaded lip and the belly bright.
function copperEaves(){
  const patina=tint(0x5c8a7a,.95),copper=tint(0x9a6547,1),steps=9;
  for(const side of [-1,1]){
    const p=(x,y,z)=>[x*side,y,z];
    const lip=(i,z,r=1)=>p(4.189-.092*r*cos(i*PI/steps),3.644-.11*r*sin(i*PI/steps),z);
    const skin=i=>mul(lerp(patina,copper,smooth(.62,1,i/steps)*.8+.35*exp(-pow((i/steps-.45)/.1,2))),.75+.35*i/steps);
    // Seven lengths, lapped and soldered over the brackets, each a little off the last.
    for(let j=0;j<7;j++){
      const z0=j?.455-.989*j:.575,z1=j<6?.455-.989*(j+1):-6.349,tone=rnd(.82,1.14),r=j%2?1.012:1,s=rnd(0,5);
      for(let i=0;i<steps;i++){
        const q=[[i,z0],[i+1,z0],[i+1,z1],[i,z0],[i+1,z1],[i,z1]];
        if(side<0)q.reverse();
        for(const [k,z] of q){
          const a=k*PI/steps;
          V(lip(k,z,r),norm([-side*cos(a),-sin(a),0]),s+z,.03*k,mul(skin(k),tone),IRON);
        }
      }
      // A soldered seam runs round each joint, and the lime that has wept from it fades out
      // along the next length.
      if(j)for(let i=0;i<steps;i++){
        const row=k=>{
          const wept=.03+.05*farHash(j*17+k,side),seam=mul(lerp(skin(k),patina,.6),1.18);
          return [[z0+.009,1.016,mul(skin(k),.6)],[z0+.004,1.034,seam],[z0-.014,1.034,seam],[z0-.02,1.02,mul(seam,.93)],[z0-.02-wept,r+.003,mul(skin(k),tone)]]
            .map(([z,out,c])=>[lip(k,z,out),norm([-side*cos(k*PI/steps),-sin(k*PI/steps),0]),s+z,.03*k,c,IRON]);
        };
        const A=row(i),B=row(i+1);
        for(let n=1;n<A.length;n++){
          const q=[A[n-1],B[n-1],B[n],A[n-1],B[n],A[n]];
          if(side<0)q.reverse();
          for(const v of q)V(...v);
        }
      }
    }
    tube(lip(steps,-6.359),lip(steps,.585),.017,.017,mul(copper,1.25),BRASS,7,true);
    // Close the ends and tie the channel to every second rafter.
    for(const [z,s] of [[.575,1],[-6.349,-1]]){
      const end=p(4.189,3.644,z);
      for(let i=0;i<steps;i++){
        const pts=[end,lip(i,z),lip(i+1,z)];
        if(s!==side)pts.reverse();
        for(const pt of pts)V(pt,mul(Z,s),pt[0],pt[1],patina,IRON);
      }
    }
    for(let j=0;j<7;j++){
      const z=.455-1.108*j;
      beam(p(4.035,3.54,z),p(4.244,3.54,z),.028,.039,steel,IRON);
      beam(p(4.236,3.533,z),p(4.296,3.643,z),.025,.032,steel,IRON);
    }
    const q=(x,y)=>p(x,y,-.257);
    lathe(q(4.192,3.322),[[.059,0],[.062,.051],[.098,.143],
      [.136,.151],[.137,.178],[.084,.216]],8,mul(patina,.7),IRON);
    // The kick at the foot drains towards the old foundation, within
    // the footprint of the corner post and clear of the porch railing.
    const path=[q(4.192,3.361),q(4.192,3.273),q(3.666,3.036),
      q(3.657,.389),q(3.738,.294)];
    for(let j=1;j<path.length;j++)tube(path[j-1],path[j],.053,.053,mul(lerp(copper,patina,.35),.8),IRON,10);
    // Seat the cut ends in rounded sockets, including the steep return
    // under the eave. An open cylinder alone leaves a slit at each bend.
    for(const joint of path.slice(1,-1))lump(joint,[.061,.061,.061],lerp(patina,copper,.4),IRON,10,6,0);
    for(const y of [.495,1.532,2.42,2.995]){
      const x=3.657+.009*(y-.389)/2.647;
      box(side*3.597,y,-.257,.083,.034,.077,steel,IRON);
      turned(q(x,y),[[.054,-.032],[.061,-.027],[.061,-.014],[.0575,-.01],[.0575,.01],[.061,.014],[.061,.027],[.054,.032]],10,lerp(patina,copper,.45),IRON);
    }
    const out=path.at(-1),inlet=path.at(-2),v=norm(sub(out,inlet));
    // A folded lip around the open mouth, soldered back to the pipe.
    const end=t=>at(out,v,t);
    tube(end(-.027),out,.059,.059,mul(patina,.65),IRON,10);
    tube(end(-.036),end(-.027),.051,.059,mul(patina,.52),IRON,10);
    aside(seed,()=>{
      tube(out,end(.005),.059,.048,mul(copper,.83),IRON,10);
      tube(end(.005),end(-.023),.048,.05,tar,IRON,10);
      tube(end(-.031),end(-.023),.05,.051,tint(0x100f0d),IRON,10,true);
    });
  }
}

// The split timber stays under a shallow sloping hood. All projecting
// pieces fit inside the old log stack's collision bounds. The inside
// edge is notched around the existing window console.
const shelterBoard=(x,z)=>[x,1.132-(x-3.613)*.071,z];
function woodShelter(){
  const wet=mul(oak,.48),cap=tint(0x6c4935);
  for(const z of [-1.531,-3.619]){
    for(const x of [3.72,4.393]){
      // The lowest logs almost reach the ends of the sleepers. Slim
      // iron shoes pass just outside their bark, under the square posts.
      const foot=z<-3?-3.643:-1.499;
      const depth=z<-3?.028:.014;
      post(x,.158,foot,.093,.342,depth,steel,IRON);
      post(x,.701,z,.092,.778,.064,wet);
      for(const y of [.326,.832]){
        // The lower collar covers the offset shoe on its outer face.
        const band=y<.4?z+Math.sign(foot-z)*.005:z;
        box(x,y,band,.101,.047,.076,steel,IRON);
        tube([x+.048,y,band],[x+.065,y,band],.014,.009,agedGold,BRASS,6,true);
      }
    }
    beam([3.648,1.078,z],[4.504,1.017,z],.071,.074,cap);
    beam([4.422,.351,z],[3.694,.918,z],.068,.051,wet);
  }
  const p=shelterBoard;
  for(let i=0;i<12;i++){
    const z=-1.49-(i+.5)*.18;
    const x=i===5?3.857:3.613;
    const end=4.5+rnd(-.015,.017);
    beam(p(x,z),p(end,z),.048,.176,mul(oak,rnd(.43,.88)));
    for(const off of [.017,.139]){
      const a=p(end-off,z);
      tube(at(a,Y,.02),at(a,Y,.03),.012,.009,rust,IRON,5,true);
    }
  }
  beam([4.497,1.067,-1.471],[4.497,1.067,-3.675],.081,.044,cap);
  // Bands wrap over the cap boards and return down the drip edge.
  for(const z of [-1.577,-3.564]){
    beam(at(p(3.741,z),Y,.026),at(p(4.529,z),Y,.026),.011,.04,steel,IRON);
    box(4.525,1.078,z,.012,.083,.041,steel,IRON);
  }
}

// The gardener's pruning shears lie open beside the basket. The two
// jaws pass one another, with a bright hone on the inside of the blade.
function roseShears(){
  const o=at(shelterBoard(4.129,-2.645),Y,.024),n=norm([.071,1,0]);
  const along=norm(at(Z,norm([1,-.071,0]),.21)),across=cross(n,along);
  const p=(u,v,h)=>at(at(at(o,across,u),along,v),n,h);
  const iron=tint(0x514944),edge=tint(0xbebdb1),grip=tint(0x894325);
  const jaw=(side,profile,h,col)=>{
    let last;
    for(const [v,x,y] of profile){
      const ring=[p(x,v,h-.003),p(x,v,h+.003),p(mix(x,y,.72),v,h+.003),p(y,v,h-.002)];
      const normals=[mul(across,side),n,norm(at(n,across,-side)),mul(n,-1)];
      if(last)for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face(last[i],ring[i],ring[j],last[j],normals[i],i===2?edge:col,IRON,.04,.012);
      }
      if(v===0||v===profile.at(-1)[0])face(...ring,v===0?along:mul(along,-1),iron,IRON,.005,.015);
      last=ring;
    }
  };
  jaw(-1,[[0,-.015,.009],[-.037,-.029,-.001],[-.074,-.031,-.011],[-.11,-.015,-.006],[-.126,-.001,.001]],.015,tint(0x938a7a));
  jaw(1,[[0,.015,-.009],[-.036,.023,.006],[-.068,.036,.023],[-.092,.025,.018],[-.108,.012,.009]],.0085,iron);
  // A bowed leaf spring between the tangs and a slotted brass pivot.
  roomPipe([p(-.031,.061,.012),p(-.016,.073,.012),p(.004,.076,.012),p(.03,.057,.012)],.0029,steel,IRON,4);
  for(const d of [-1,1]){
    const a=p(.025*d,.047,.012),b=p(.035*d,.067,.012);
    roomPipe([p(0,0,d>0?.015:.0085),p(.02*d,.032,.012),b],.0078,iron,IRON,6);
    tube(a,b,.01,.012,agedGold,BRASS,7,true);
    const handle=[p(.033*d,.063,.012),p(.046*d,.097,.012),p(.056*d,.148,.012),p(.063*d,.17,.012),p(.062*d,.181,.012)];
    roomPipe(handle,t=>[.01,.013,.011,.013,.008][Math.round(t*4)],grip,WOOD,7,true);
    for(const i of [1,3])tube(handle[i],at(handle[i],n,.014),.0035,.003,agedGold,BRASS,5,true);
  }
  tube(p(0,0,-.0004),p(0,0,.022),.017,.018,iron,IRON,10,true);
  tube(p(0,0,.02),p(0,0,.026),.012,.009,agedGold,BRASS,8,true);
  beam(p(-.008,-.003,.026),p(.008,.003,.026),.001,.002,iron,IRON,n);
  for(const [x,z] of [[4.009,-2.786],[4.044,-2.813],[4.196,-2.73],[4.261,-2.771]]){
    fallenPetal(x,z,rnd(0,TAU),rnd(.018,.031),u=>shelterBoard(u,z)[1]+.0248,mul(claret,rnd(.9,1.78)));
  }
}

// The cage hangs from the second porch rafter, just beyond the west
// casement. The door is ajar and one black feather remains inside.
function porchCage(){
  const foot=[-3.19,2.641,.833],brass=tint(0xd3a361),paint=tint(0x594545);
  const p=(x,y,z=0)=>add(foot,[x,y,z]);
  const ring=(i,h,r=.205)=>at(p(0,h),dir(i*PI/8),r);
  const spun=(curve,c,m=IRON)=>lathe(foot,curve,16,c,m);
  // Hollow tray and raised silk liner. The gold strip is inlaid into
  // the lip, with a finial below that picks up the porch lantern.
  spun([[0,0],[.116,.008],[.178,.037],[.211,.046],[.222,.094],[.202,.111],
    [.193,.104],[.193,.079],[0,.079]],paint);
  spun([[.206,.043],[.219,.05],[.213,.06]],brass,BRASS);
  spun([[.205,.102],[.214,.111],[.209,.119],[.197,.115]],agedGold,BRASS);
  spun([[.194,.081],[0,.081]],mul(claret,.79),CLOTH);
  lathe(p(0,-.091),[[0,0],[.031,.028],[.014,.055],[.068,.081],[.078,.108]],8,brass,BRASS);
  for(let i=0;i<16;i++){
    const start=ring(i,.102),top=ring(i,.429),gap=i===0||i===15;
    tube(start,gap?ring(i,.167):top,.006,.005,brass,BRASS,5);
    if(gap)tube(ring(i,.363),top,.005,.005,brass,BRASS,5);
    const rib=[top];
    for(let j=1;j<=4;j++){
      const a=j*PI/8;
      rib.push(ring(i,.429+.194*sin(a),.205*cos(a)));
    }
    roomPipe(rib,t=>.006-.001*t,i%2?brass:paint,BRASS,4);
    skip(8);
    if(i%2===0){
      const q=ring(i,.413),n=dir(i*PI/8);
      tube(q,at(q,n,.019),.015,.009,brass,BRASS,5,true);
    }
  }
  for(const h of [.161,.358,.42]){
    spun([[.207,h-.009],[.214,h-.005],[.213,h+.008],[.204,h+.011]],h===.42?paint:agedGold,BRASS);
  }
  // A bent hinge turns the grille clear of both the opening and
  // the little perch. The grille's latch loop has lost its pin.
  const corner=ring(1,.162,.211),along=dir(-.29);
  const gate=(u,v)=>at(at(corner,along,u),Y,v);
  for(const t of [0,.198])tube(gate(0,t),gate(.23,t),.008,.008,paint,IRON,5,true);
  for(let i=0;i<=4;i++){
    const x=.0575*i;
    tube(gate(x,0),gate(x,.198),.006,.006,brass,BRASS,5);
  }
  tube(gate(0,-.012),gate(0,.212),.011,.011,paint,IRON,6,true);
  wire([gate(.229,.119),gate(.253,.119),gate(.253,.091),gate(.229,.091)],.004,brass,BRASS,4);
  tube(ring(4,.234),ring(12,.234),.011,.011,oak,WOOD,7,true);
  tube(ring(4,.212),ring(4,.246),.015,.015,paint,IRON,7);
  tube(ring(12,.212),ring(12,.246),.015,.015,paint,IRON,7);
  // A split vane curves away from the quill.
  const vane=(t,w)=>p(t*.153,.237-.061*t-.066*t*t,-.025+.067*t+w);
  const ink=tint(0x252635);
  for(let i=0;i<9;i++){
    const t=i/9,s=(i+1)/9;
    tube(vane(t,0),vane(s,0),.003,.002,steel,IRON,4);
    for(const d of [-1,1]){
      const edge=k=>vane(k-.09,.036*d*(.15+sin(k*PI)));
      if(i!==2||d===1)face(vane(t,0),edge(t),edge(s),vane(s,0),norm([.41+.84*t,1,d*.26]),ink,CLOTH);
    }
  }
  lathe(foot,[[.083,.589],[.078,.619],[.044,.637],[.033,.66],[.046,.674],[0,.706]],8,paint,IRON);
  for(let i=0;i<3;i++){
    const loop=[];
    for(let j=0;j<=8;j++){
      const a=j*PI/4,r=.026*cos(a);
      loop.push(p(i%2?r:0,.711+.079*i+.045*sin(a),i%2?0:r));
    }
    wire(loop,.006,brass,BRASS,4);
  }
  wire([p(-.026,.89),p(-.015,.858),p(.011,.86),p(.015,.973)],.009,steel,IRON,5);
  box(...p(.014,.955),.078,.022,.102,paint,IRON);
}

// Just outside the pair of boots by the door. A worn edge between two
// low iron curls, screwed to separate planks just behind the walk.
function bootScraper(){
  const x=6.5*.167,z=.281,blade=tint(0x473f38),edge=tint(0x93826a);
  box(x,.9,z,.34,.059,.014,steel,IRON);
  // Repeated passes of a heel have hollowed and polished the iron.
  const u=rnd(0,8),v=rnd(0,8);
  let last;
  for(const t of [-.167,-.102,-.067,-.02,.012,.027,.078,.119,.167]){
    const wear=1-smooth(.018,.153,abs(t));
    const p=(h,d)=>[x+t,h,z+d],high=.935-.0036*wear;
    const row=[p(.926,.009),p(high-.002,.009),p(high,.004),p(high-.001,-.009),p(.926,-.009)];
    if(last)for(let i=0;i<4;i++){
      const normal=norm(cross(X,sub(row[i+1],row[i])));
      const paint=i===1||i===2?mul(edge,.69+wear*.49):blade;
      face(last[i],row[i],row[i+1],last[i+1],normal,paint,IRON,row[i][0]-last[i][0],.009,u+last[i][0]-x,v);
    }
    last=row;
  }
  for(const d of [-1,1]){
    const y=deckTop(28+d,z),p=(u,h)=>[x+d*(.167+u),h,z];
    box(...p(0,y+.006),.071,.016,.128,blade,IRON);
    for(const s of [-1,1])nail(at(p(0,y+.0138),Z,.045*s),Y,.009,rust);
    const curl=[p(0,y+.01),p(0,.925),p(.003,.953),p(.019,.969),p(.038,.961),p(.037,.944)];
    roomPipe(curl,t=>.014-.008*t,blade,IRON,6);
    tube(p(0,y+.013),p(0,y+.035),.026,.018,steel,IRON,8);
    tube(at(p(0,.899),Z,-.01),at(p(0,.899),Z,.019),.017,.011,agedGold,BRASS,8,true);
    lump(curl.at(-1),[.011,.012,.011],rust,IRON,6,3,0);
  }
  aside(26043,()=>{
    // A little of the same dark earth as the drive, under the blade.
    for(let i=0;i<12;i++){
      const r=rnd(.004,.012),px=x+(i%2?1:-1)*rnd(.024,.058),pz=z+rnd(-.042,.026);
      lump([px,deckTop(28,pz),pz],[r*1.35,r*.72,r],mul(tint(0x583929),rnd(.49,1.01)),ROCK,5,2,.27);
    }
  });
}

// The two newels with their moulded rails. The caps carry the little candle lanterns.
function stairFittings(){
  const bronze=mul(tint(0x9b7043),.62),paint=tint(0x4a1f1c),shaft=mul(trim,.62);
  for(const s of [-1,1]){
    const postX=s*1.044,o=[postX,0,3.28],half=.0615;
    const rail=(z,y=0)=>[postX*(1+.065*(3.36-z)/1.5),stairRail(z)+y,z];
    moulding(rail(3.215),rail(1.86),[[0,-.045],[.033,-.045],[.036,-.026],[.05,-.016],[.058,-.002],[.057,.016],[.046,.032],[.025,.041],[0,.043]],trim);
    // A thin iron strap under the grip, lapped onto the newel and pinned.
    beam(rail(3.225,-.051),rail(1.93,-.051),.014,.05,steel,IRON);
    moulded(o,half,half,[[.032,-.06],[.032,.152],[.025,.168],[.013,.175],[.013,.189],[.004,.206]],dark,WOOD,{lid:false});
    chamfered(postX,3.28,half,half,.15,.95,[.262,.862],.015,shaft);
    moulded(o,half,half,[[0,.893],[.011,.9],[.011,.911],[.004,.92],[.004,.968]],paint,WOOD,{lid:false});
    moulded(o,half,half,[[.004,.966],[.012,.975],[.018,.993],[.034,1.004],[.037,1.012],[.037,1.035],[.03,1.048],[.014,1.056],[.014,1.0885]],mul(oak,.5));
    for(const [y,off] of [[.205,.006],[.905,.0135]])
      moulded(o,half,half,[[off-.004,y-.007],[off+.002,y-.003],[off+.002,y+.003],[off-.004,y+.007]],bronze,BRASS,{lid:false});
    // A carved lozenge on the faces that show, garnet to the front.
    const q=(y,z)=>[postX,y,z];
    for(const d of [-1,1]){
      const p=(y,h)=>[postX+d*h,y,3.28];
      carvedLeaf(p(.3,.061),p(.825,.061),[0,0,.036],.011,mul(X,d),bronze);
    }
    carvedLeaf(q(.3,3.341),q(.825,3.341),[.04,0,0],.013,Z,mul(agedGold,.7));
    carvedLeaf(q(.39,3.347),q(.735,3.347),[.022,0,0],.022,Z,claret,GARNET);
    // A strip of dark wood on the outside of each stair stringer.
    for(let j=0;j<4;j++){
      const y=.12+.16*j,z=3.25-.34*j;
      const point=k=>[s*1.114,y-.165+.16*k,z-.34*k];
      beam(point(-.4),point(.54),.059,.023,dark);
      const atEnd=point(.406);
      tube(at(atEnd,X,-.016*s),at(atEnd,X,.021*s),.023,.015,bronze,BRASS,6,true);
    }
  }
}

// An abandoned gathering basket beneath the side window. Its foot
// matches the pitch of the hood, and the handle is plaited through
// the two tallest stakes. Only the bloom tops show above the rim.
function roseBasket(){
  const wicker=tint(0x916538),strap=tint(0x69462d),inside=tint(0x352522);
  const foot=at(shelterBoard(4.031,-3.102),Y,.024);
  const p=(x,y,z)=>add(foot,[x,y-.071*x,z]);
  const rim=(i,t,r=1)=>{
    const a=i*TAU/20;
    return p(r*(.121+t*.059)*cos(a),.162*t,r*(.162+t*.063)*sin(a));
  };
  for(let j=0;j<20;j++){
    // The weave passes alternately inside and outside each upright.
    const over=(row,k)=>rim(k,row/7,1+.035*((row+k)%2?1:-1));
    for(let i=0;i<7;i++){
      const a=over(i,j),b=over(i,j+1),c=over(i+1,j+1),d=over(i+1,j);
      const n=norm(cross(sub(d,a),sub(b,a)));
      face(a,b,c,d,n,mul(wicker,rnd(.51,1.12)),WOOD,.058,.025,j*.058,i*.025);
    }
    tube(rim(j,0),rim(j,1),.006,.008,strap,WOOD,4);
    tube(rim(j,1),rim(j+1,1),.012,.012,wicker,WOOD,6);
    tube(rim(j,0),rim(j+1,0),.008,.008,strap,WOOD,4);
    for(const q of [rim(j,.77),p(0,.11,0),rim(j+1,.77)]){
      V(q,Y,q[0],q[2],inside,CLOTH);
    }
  }
  const handle=j=>p(.013*sin(j*PI/16),.133+.227*sin(j*PI/16),.219*cos(j*PI/16));
  for(let i=0;i<16;i++){
    tube(handle(i),handle(i+1),.013,.013,i%2?wicker:strap,WOOD,6);
  }
  for(const s of [-1,1]){
    const q=p(0,.1,s*.212);
    tube(q,at(q,Y,.111),.015,.011,strap,WOOD,6,true);
    for(const t of [.172,.187,.202]){
      tube(p(0,t,.216*s),p(0,t+.009,.216*s),.017,.018,wicker,WOOD,6);
    }
  }
  // A loose armful of thorn canes, with a split leaf at each joint.
  for(const [x,z,h,r] of [[.078,-.093,.224,.066],[-.06,.082,.209,.057],
    [.075,.067,.176,.058],[-.093,-.052,.245,.063],[.134,-.01,.208,.042]]){
    const from=p(x*.45,.108,z*.31),to=p(x,h,z),stem=tint(0x50502b);
    tube(from,to,.006,.004,stem,BARK,5);
    for(let i=0;i<4;i++){
      const a=i*2.39+x*11,ray=dir(a);
      const start=lerp(from,to,.305+.154*i);
      const end=at(at(start,ray,.112),Y,rnd(-.021,.081));
      const n=norm(cross(sub(end,start),dir(a-PI/2)));
      carvedLeaf(start,end,mul(dir(a+.5*PI),.031),.019,n,
        mul(tint(0x365333),rnd(.57,1.14)),CLOTH);
    }
    driedRose(to,r);
  }
}
