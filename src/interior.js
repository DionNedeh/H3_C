'use strict';
// The room inside the cabin: lined walls, rafters, a loft over the front, the stone hearth
// and what was left on the table. Built last, from its own seed, so nothing outside changes.
// Inside faces: x = ±3.28, front z = -0.31, back z = -5.57, floor y = 0.80.
const tableLamp=[-.62,1.98,-2.95],hearthPos=[2.72,1.18,-3.56],coldSeam=[-2.3,.85,-5.45],loftLamp=[-.35,3.86,-.75];
// The middle of the ink sketch on the table, which main.js lets the viewer lean in to look at.
const sketchAt=[.05,1.5625,-3.06];
// The back-wall mirror: its center and the plane its glass lies in.
const mirrorAt=[.25,2.15],mirrorZ=-5.547;
// Where the viewer counts as inside, for the mirror and the dust.
const inRoom=(x,z)=>z<-.31&&z>-5.57&&abs(x)<3.28;
// The clock's dial center (its hands turn about the x axis through it) and the pendulum's pivot.
const clockFace=[-3.0485,2.93,-3.85],pendulumPivot=[-3.0425,2.82,-3.85];
const stoolAt=[.62,.8,-3.45];
for(const name of ['stool','clockHour','clockMinute','pendulum'])actors[name]=new Actor();
function interior(){
  batch=solid;
  const soot=tint(0x2a2521),plank=mul(tint(0x6b5040),.62),stone=[tint(0x6a574b),tint(0x554b40),tint(0x7b604f),tint(0x5d5852)];
  // Rough boards over the inside of the walls, broken where windows and the door come through.
  // a and b are the ends of the wall at floor level; n points into the room.
  // holes are cut afterwards, like gaps, but each board still draws its numbers as if
  // whole, so cutting the barred door through the back wall changes nothing built later.
  function sheathe(a,b,n,gaps,holes=[]){
    const u=norm(sub(b,a)),len=hypot(...sub(b,a));
    for(let y=.9;y<3.92;y+=.2){
      let pieces=[[0,len]];
      const joint=rnd(.2,.8)*len;
      pieces=pieces.flatMap(([s,e])=>joint>s&&joint<e?[[s,joint],[joint,e]]:[[s,e]]);
      for(const [g0,g1,y0,y1] of gaps)if(y+.1>y0&&y-.1<y1)
        pieces=pieces.flatMap(([s,e])=>[[s,min(e,g0)],[max(s,g1),e]]).filter(([s,e])=>e-s>.03);
      for(const [s,e] of pieces){
        const col=mul(plank,rnd(.6,1.25)),start=seed;
        let parts=[[s,e]];
        for(const [g0,g1,y0,y1] of holes)if(y+.1>y0&&y-.1<y1)
          parts=parts.flatMap(([p,q])=>[[p,min(q,g0)],[max(p,g1),q]]).filter(([p,q])=>q-p>.03);
        if(!parts.length){skip(2);continue}
        parts.forEach(([p,q],i)=>{
          const piece=()=>block(at(at(at(a,u,(p+q)/2),Y,y),n,.009),mul(u,q-p-.005),mul(Y,.196),mul(n,.018),col);
          if(i)aside(start,piece);else piece();
        });
      }
    }
  }
  const gap=(id,a,u)=>{const o=windows[id],c=dot(sub(o.p,a),u);return [c-o.w/2,c+o.w/2,o.p[1]-o.h/2,o.p[1]+o.h/2]};
  const R=3.28,F=-.31,B=-5.57;
  let a=[-R,0,F],u=X;
  sheathe(a,[R,0,F],[0,0,-1],[gap(1,a,u),gap(2,a,u),[R-.59,R+.59,0,3.14]]);
  {
    // The back wall's boards, whole while the barred door is shut and cut for it once open.
    const start=seed;
    batch=threshold('backBoards',true).stream;sheathe([R,0,B],[-R,0,B],Z,[]);
    const end=seed;seed=start;
    batch=threshold('backBoards',false).stream;sheathe([R,0,B],[-R,0,B],Z,[],[[R+1.76,R+2.84,.8,2.96]]);
    seed=end;batch=solid;
  }
  a=[R,0,F];u=[0,0,-1];
  sheathe(a,[R,0,B],[-1,0,0],[gap(4,a,u),gap(5,a,u)]);
  a=[-R,0,F];
  sheathe(a,[-R,0,B],X,[gap(6,a,u)]);
  // Corner posts, studs, wall plates and baseboards.
  const frame=mul(oak,.42);
  for(const x of [-3.215,3.215])for(const z of [-.375,-5.505])post(x,2.375,z,.13,3.15,.13,frame);
  for(const x of [-1.02,1.02])post(x,2.375,-.373,.09,3.15,.09,frame);
  for(const z of [-.78,-2.75,-5.25])post(3.217,2.375,z,.09,3.15,.09,frame);
  for(const z of [-.95,-2.15,-3.85,-4.95])post(-3.217,2.375,z,.09,3.15,.09,frame);
  for(const x of [-1.25,1.35,2.55])post(x,2.375,-5.507,.09,3.15,.09,frame);
  box(0,3.95,-.375,6.56,.12,.13,frame);box(0,3.95,-5.505,6.56,.12,.13,frame);
  for(const d of [-1,1]){
    box(3.215*d,3.95,-2.94,.13,.12,5.26,frame);
    box(1.87*d,.87,-.335,2.56,.14,.025,soot);
  }
  box(-3.1,.87,-5.545,.3,.14,.025,soot);box(.8,.87,-5.545,4.9,.14,.025,soot);
  box(-3.255,.87,-2.94,.025,.14,5.2,soot);box(3.255,.87,-1.65,.025,.14,2.6,soot);
  // Tie beams across the room, rafters under the roof boards, collar ties and the ridge.
  for(const z of [-2.7,-4.5])beam([-R,4.03,z],[R,4.03,z],.18,.12,frame);
  for(let i=0;i<10;i++){
    const z=-.6-.52*i;
    for(const d of [-1,1]){
      if(d>0&&abs(z+3.565)<.5)continue; // trimmed round the chimney
      beam([d*3.22,4.235,z],[d*.07,6.965,z],.15,.07,mul(frame,rnd(.8,1.2)));
    }
    if(i%2)beam([-1.5,5.7,z],[1.5,5.7,z],.12,.06,frame);
  }
  beam([0,6.96,F],[0,6.96,B],.2,.09,frame);
  loft(frame);
  hearth(soot,stone);
  furnish(soot);
}
// A floor over the front of the room at y = 3.65, on joists, a header beam and two posts,
// with a leaning ladder, crates, a bedroll and a small lantern by the attic window.
function loft(frame){
  beam([-3.28,3.49,-1.95],[3.28,3.49,-1.95],.22,.16,frame);
  box(0,3.49,-.42,6.56,.16,.1,frame);
  for(const x of [-1.7,1.7])post(x,2.09,-1.95,.14,2.58,.14,frame);
  for(let i=0;i<11;i++)box(-3.1+.62*i,3.52,-1.18,.07,.16,1.44,frame);
  for(let i=0;i<33;i++){
    const x=-3.18+i*.199;
    block([x,3.625,-1.165],[0,0,1.69+rnd(-.03,.03)],[.195,0,0],[0,.05,0],mul(oak,rnd(.3,.58)));
  }
  // The ladder leans on the loft's edge.
  const lean=(x,y)=>[x,y,-2.75+(y-.8)*.28];
  for(const x of [-2.55,-2.05])beam(lean(x,.8),lean(x,4.5),.07,.05,mul(oak,.55));
  for(let y=1.1;y<4.4;y+=.3)beam(lean(-2.55,y),lean(-2.05,y),.04,.04,mul(oak,rnd(.45,.7)));
  box(2.2,3.835,-.9,.6,.37,.55,mul(oak,.5));
  box(2.75,3.825,-1.5,.45,.35,.4,mul(oak,.42));
  skip(2); // The old top block now gives way to a curved trunk lid.
  tube([-1.6,3.78,-1.05],[-.5,3.78,-1.12],.13,.13,tint(0x4a3a2e),CLOTH,9,true);
  aside(53835,()=>{
    const leather=tint(0x4a2820);
    const lid=(x,i)=>[x,4.02+.157*sin(i*PI/10),-.9-.275*cos(i*PI/10)];
    for(let i=0;i<10;i++){
      const a=lid(1.898,i),b=lid(2.502,i),c=lid(2.502,i+1),d=lid(1.898,i+1);
      face(a,b,c,d,norm(cross(sub(d,a),X)),leather,CLOTH,.6,.083,0,i*.083);
      for(const s of [-1,1]){
        const x=2.2+.302*s;
        for(const p of [[x,4.02,-.9],lid(x,i),lid(x,i+1)])V(p,mul(X,s),p[1],p[2],leather,CLOTH);
      }
    }
    box(2.2,4.017,-.9,.619,.022,.563,steel,IRON);
    box(2.2,3.981,-1.189,.087,.115,.02,agedGold,BRASS);
    for(const d of [-1,1]){
      const x=2.2+d*.209;
      box(x,3.836,-1.179,.045,.37,.016,steel,IRON);
      for(let j=0;j<10;j++)beam(lid(x,j),lid(x,j+1),.015,.042,steel,IRON,X,PI/2);
      const q=lerp([-1.6,3.78,-1.05],[-.5,3.78,-1.12],.5+d*.29);
      tube(at(q,X,-.021),at(q,X,.021),.135,.135,leather,CLOTH,9);
      // Cap the support posts and carry the binding iron around the joist.
      box(d*1.7,3.328,-1.95,.198,.106,.198,mul(trim,.54));
      box(d*1.7,3.249,-1.95,.16,.044,.16,steel,IRON);
      for(const y of [.965,1.029,3.149])box(d*1.7,y,-1.95,.149,.024,.149,agedGold,BRASS);
      for(const y of [1.1,2.3,3.5,4.1]){
        const p=lean(-2.3+d*.25,y);
        tube(at(p,Z,-.023),at(p,Z,-.038),.014,.011,steel,IRON,6,true);
      }
    }
  });
  // The lantern by the attic window, turned low.
  const l=loftLamp;
  for(const [y,r,h] of [[-.2,.07,.03],[.07,.08,.02],[.09,.03,.05]])
    tube(add(l,[0,y,0]),add(l,[0,y+h,0]),r,r*.8,steel,IRON,10,true);
  for(let i=0;i<4;i++){const d=dir(i*TAU/4+.4);tube(at(add(l,[0,-.17,0]),d,.06),at(add(l,[0,.07,0]),d,.06),.006,.006,steel,IRON,4)}
  lump(l,[.045,.075,.045],[5.5,2.3,.6],GLOW,9,6,0);
}
// The stone breast rises from the floor, round an open firebox facing the room, up through
// the roof to meet the chimney outside at x = 2.595, z = -3.568.
function hearth(soot,stone){
  const cz=-3.565,face=2.25;
  box(2.765,1.21,-4.05,1.03,.82,.2,soot,ROCK);
  box(2.765,1.21,-3.08,1.03,.82,.2,soot,ROCK);
  box(3.115,1.21,cz,.33,.82,.77,soot,ROCK);
  box(2.765,1.70,cz,1.03,.16,1.17,mul(soot,1.4),ROCK);
  box(2.765,2.365,cz,1.03,1.17,1.17,soot,ROCK);
  box(2.6,4.125,cz,.7,2.35,.77,soot,ROCK);
  box(2.0,.83,cz,.5,.06,1.04,tint(0x5d5852,.8),ROCK);
  box(2.236,1.635,cz,.03,.05,.8,steel,IRON);
  // Facing stones, set in courses: the room face first, then the two sides.
  const course=(y0,y1,s0,s1,place,skip)=>{
    for(let y=y0;y<y1-.05;y+=.152){
      for(let s=s0;s<s1-.04;){
        const w=min(s1-s,rnd(.17,.34)),mid=s+w/2;
        if(!skip||!skip(mid,y))place(mid,y+.076,w-.014,mul(pick(stone),rnd(.5,1.05)));
        s+=w;
      }
    }
  };
  course(.86,2.95,-4.15,-2.98,(z,y,w,c)=>{
    // Clip the entire stone to the reveal. A center-only cut left blocks
    // sticking out over the open firebox.
    if(y<1.62){
      const trim=max(0,w*.5+.385-abs(z-cz));
      z+=Math.sign(z-cz)*trim*.5;w-=trim;
    }
    box(face-.015,y,z,.05,.145,w,c,ROCK);
  },(z,y)=>y<1.62&&abs(z-cz)<.39);
  for(const [z,d] of [[-2.98,1],[-4.15,-1]])
    course(.86,2.95,face,3.28,(x,y,w,c)=>box(x,y,z+d*.015,w,.145,.05,c,ROCK));
  course(2.95,4.95,-3.95,-3.18,(z,y,w,c)=>box(face-.015,y,z,.05,.145,w,c,ROCK));
  for(const [z,d] of [[-3.18,1],[-3.95,-1]])
    course(2.95,4.4,face,2.95,(x,y,w,c)=>box(x,y,z+d*.015,w,.145,.05,c,ROCK));
  // Mantel shelf.
  box(2.12,1.86,cz,.3,.08,1.38,mul(oak,.6));
  // Ash, charred logs and coals.
  box(2.6,.875,cz,.62,.03,.7,tint(0x5f5a55,.9),ROCK);
  const char=tint(0x221a15);
  tube([2.38,.94,-3.86],[2.86,.97,-3.32],.055,.05,char,EMBER,7,true);
  tube([2.4,.93,-3.27],[2.88,.96,-3.82],.05,.045,char,EMBER,7,true);
  tube([2.8,.93,-3.9],[2.83,.94,-3.22],.06,.055,char,EMBER,7,true);
  for(let i=0;i<14;i++)lump([rnd(2.36,2.9),.905,rnd(-3.86,-3.27)],[rnd(.025,.045),rnd(.015,.025),rnd(.025,.045)],char,EMBER,6,3,.2);
  // An iron crane with its hook, and a blackened kettle over the coals.
  wire([[2.33,.95,-3.9],[2.33,1.56,-3.9]],.012,tar);
  wire([[2.33,1.52,-3.9],[2.62,1.52,-3.5],[2.62,1.347,-3.51],[2.62,1.362,-3.477]],.009,tar);
  lathe([2.62,1.07,-3.5],[[0,0],[.08,0],[.11,.05],[.11,.12],[.07,.17],[.03,.18],[0,.19]],12,mul(tar,.8));
  wire([[2.52,1.19,-3.5],[2.55,1.33,-3.5],[2.62,1.36,-3.5],[2.69,1.33,-3.5],[2.72,1.19,-3.5]],.005,tar);
  aside(10331,()=>{
    hearthArch(cz);
    // Hearth dogs, corbels under the mantel and a worn edge on the shelf.
    box(1.975,1.821,cz,.04,.036,1.4,frame2());
    for(const d of [-1,1]){
      const z=cz+d*.275;
      beam([2.22,1.592,cz+d*.526],[2.02,1.824,cz+d*.526],.076,.067,frame2());
      beam([2.161,.902,z],[2.418,.902,z],.038,.034,tar,IRON);
      lathe([2.179,.86,z],[[.051,0],[.036,.024],[.018,.055],[.017,.177],
        [.036,.191],[.037,.206],[.012,.24],[.002,.27]],7,steel);
    }
    // Iron retaining rails on the dogs and an ash-darkened hearth curb.
    for(const h of [.936,.989])tube([2.184,h,cz-.281],[2.184,h,cz+.281],.012,.012,steel,IRON,6);
    beam([1.766,.854,cz-.53],[1.766,.854,cz+.53],.034,.048,steel,IRON);
    for(const d of [-1,1])beam([1.76,.854,cz+d*.514],[2.226,.854,cz+d*.514],.034,.041,steel,IRON);
    // Short spout and stepped lid, picked out in the light from the coals.
    lathe([2.62,1.24,-3.5],[[.076,0],[.073,.01],[.024,.021],[.014,.032],[.018,.043],[0,.049]],10,steel);
    tube([2.62,1.145,-3.577],[2.59,1.192,-3.65],.04,.023,tar,IRON,8);
    tube([2.59,1.192,-3.65],[2.593,1.265,-3.7],.023,.017,tar,IRON,8);
    // Two stoppered bottles of garnet glass. The large one sits in a brass
    // holder just behind its small companion.
    for(const [x,z,k] of [[2.116,-3.99,1],[2.067,-3.851,.56]]){
      const q=[x,1.90,z];
      const profile=(rows,col,mat)=>lathe(q,rows.map(([r,h])=>[r*k,h*k]),12,col,mat);
      profile([[.058,.002],[.074,.024],[.068,.146],[.051,.182],[.019,.217],
        [.017,.278],[.024,.286],[.019,.295]],tint(0x621024),GARNET);
      profile([[.071,0],[.081,.014],[.078,.038],[.068,.044]],agedGold,BRASS);
      profile([[.022,.264],[.027,.272],[.027,.297],[.011,.303],
        [.032,.337],[.004,.372]],agedGold,BRASS);
    }
    // Gilt page edges and raised bands on two smoke-darkened bindings.
    for(const [x,y,z,w,c] of [[2.078,1.9,-3.137,.297,0x341729],[2.064,1.954,-3.16,.241,0x392a22]]){
      box(x,y+.027,z,.148,.039,w-.019,tint(0xb5945c),CLOTH);
      for(const h of [.004,.05])box(x,y+h,z,.166,.008,w,tint(c),CLOTH);
      box(x-.078,y+.027,z,.017,.048,w,tint(c),CLOTH);
      for(const f of [-.41,-.28,.28,.41])box(x-.086,y+.027,z+f*w,.006,.049,.007,agedGold,BRASS);
    }
  });
}
// Tapered voussoirs project a little beyond the jamb stones. Build the
// inner curve and each joint as real faces, so they cast shadows inside.
function hearthArch(z){
  const col=tint(0x76634f),N=mul(X,-1);
  const wedge=(a,b,c,d,front,paint)=>{
    const row=[a,b,c,d].map(([y,dz])=>[front,y,z+dz]);
    face(...row,N,paint,ROCK,.18,.15,rnd(0,7),rnd(0,7));
    const mid=mul(add(add(row[0],row[1]),add(row[2],row[3])),.25);
    for(let i=0;i<4;i++){
      const p=row[i],q=row[(i+1)%4],r=[2.263,q[1],q[2]],s=[2.263,p[1],p[2]];
      const n=norm(cross(sub(q,p),X));
      face(p,q,r,s,dot(n,sub(p,mid))>0?n:mul(n,-1),mul(paint,.76),ROCK,hypot(...sub(q,p)),.085);
    }
  };
  const spring=1.475;
  for(const side of [-1,1])for(let j=0;j<3;j++){
    const a=.86+j*.205,b=a+.197,u=side*.381,v=side*rnd(.505,.544);
    wedge([a,u],[a,v],[b,v],[b,u],rnd(2.157,2.177),mul(col,rnd(.64,.98)));
  }
  const pt=(t,outer,key)=>[spring+sin(t)*(outer?.264+key*.034:.139),cos(t)*(outer?.528:.381)];
  for(let i=0;i<9;i++){
    const a=PI*i/9+.01,b=PI*(i+1)/9-.01,key=i===4?1:0;
    wedge(pt(a,false,key),pt(a,true,key),pt(b,true,key),pt(b,false,key),
      2.161-key*.026,mul(col,key?1.29:rnd(.76,1.06)));
  }
}
// A folded sheet held flat by its own weight, with a raised crease at the
// break in the ink and an upturned corner. Preserve the atlas registration.
function sketchSheet(){
  const right=dir(.2),down=dir(.2+PI/2);
  const fold=300/512,us=[0,.08,fold-.04,fold,fold+.04,.89,1],vs=[0,.1,.83,1];
  const p=(u,v)=>{
    const q=at(at(sketchAt,right,(u-.5)*.34),down,(v-.5)*.30);
    q[1]+=.0019*max(0,1-abs(u-fold)*25)+.014*smooth(.83,1,v)*smooth(.82,1,u)
      +.004*(1-smooth(0,.1,u))*(1-v)-.0015;
    return q;
  };
  for(let i=1;i<us.length;i++)for(let j=1;j<vs.length;j++){
    const u=us[i-1],v=vs[j-1],a=p(u,v),b=p(us[i],v),c=p(us[i],vs[j]),d=p(u,vs[j]);
    const n=norm(cross(sub(d,b),sub(c,a)));
    face(a,b,c,d,n,tint(0xd9cfb8),PAPER,(us[i]-u)*.498,(vs[j]-v)*.498,.001+u*.498,.001+v*.498);
  }
}
// A short scalloped valance over the moving panels. The middle of the pane
// stays clear. Its tarnished braid follows the folds all the way to the hem.
function valance(start,u,n,span,col){
  const count=32;
  const p=(t,f)=>{
    const drop=.049+.139*sin(3*PI*t)**2;
    return at(at(at(start,u,span*t),Y,-drop*f),n,f*(.066+.019*cos(TAU*8*t)));
  };
  for(let i=0;i<count;i++){
    const a=i/count,b=(i+1)/count;
    for(const [top,bottom,paint] of [[0,.86,col],[.86,1,tint(0xad7b43)]]){
      const A=p(a,top),B=p(b,top),C=p(b,bottom),D=p(a,bottom);
      const normal=norm(cross(sub(C,A),sub(D,B)));
      face(A,B,C,D,dot(normal,n)>0?normal:mul(normal,-1),paint,CURTAIN,
        span/count,.115*(bottom-top),(a-1)*span-.01,.115*top);
    }
  }
  for(const d of [-1,1]){
    const q=at(start,u,(d<0?0:span)+d*.042);
    lump(q,[.028,.03,.028],agedGold,BRASS,7,4,0);
    const tip=p(d<0?1/6:5/6,1);
    lathe(at(tip,Y,-.087),[[.019,0],[.009,.047],[.015,.064],[.004,.09]],7,agedGold,BRASS);
  }
}
// A bowed apron below the front edge of the table. Its bevel has a thin
// reflection of the lamp, just visible above the turned legs in the dark.
function tableJoinery(){
  const walnut=mul(oak,.58),brass=tint(0x9f7941);
  for(const x of [-.98,.28])for(const z of [-3.55,-2.75]){
    const p=[x,.805,z];
    lathe(p,[[.043,0],[.051,.024],[.044,.056],[.022,.091],[.025,.232],
      [.041,.341],[.034,.386],[.022,.414],[.027,.491],[.052,.532],[.04,.574],[.04,.622]],10,walnut,WOOD);
    for(const h of [.065,.372,.568]){
      const r=h<.1?.043:.044;
      tube(at(p,Y,h),at(p,Y,h+.013),r,r,brass,BRASS,10);
    }
    post(x,1.454,z,.086,.134,.086,walnut);
  }
  for(const side of [-1,1]){
    const z=-3.15+side*.424;
    const foot=t=>[-.35+1.179*t,1.371+.051*cos(2*PI*t)-.017*cos(6*PI*t),z];
    for(let i=-10;i<10;i++){
      const a=foot(i/20),b=foot((i+1)/20);
      face(a,b,[b[0],1.509,z],[a[0],1.509,z],mul(Z,side),walnut,WOOD,.059,.119,i*.059+2,1);
      beam(a,b,.018,.023,mul(trim,.69));
    }
    for(const x of [-.92,.22])
      tube([x,1.442,z],[x,1.442,z+side*.012],.014,.009,brass,BRASS,7,true);
    beam([-1.046,1.528,z+side*.046],[.346,1.528,z+side*.046],.016,.014,walnut);
  }
}
function stoolSeat(){
  const center=at(stoolAt,Y,.457),velvet=tint(0x591a28),trim=tint(0xa27542);
  const profile=[[.0001,.027],[.18,.041],[.72,.046],[.95,.036],[1,.014],[.985,0]];
  const point=(i,j)=>{
    const a=TAU*i/20,[r,h]=profile[j],flat=v=>Math.sign(v)*sqrt(abs(v));
    return add(center,[.186*flat(cos(a))*r,h,.137*flat(sin(a))*r]);
  };
  for(let i=0;i<20;i++){
    for(let j=1;j<profile.length;j++){
      const a=point(i,j-1),b=point(i+1,j-1),c=point(i+1,j),d=point(i,j);
      const n=norm(cross(sub(b,a),sub(d,a)));
      face(a,b,c,d,n,velvet,CLOTH,.055,.035,.055*i,.035*j);
    }
    tube(point(i,4),point(i+1,4),.004,.004,trim,BRASS,4);
  }
  lump(at(center,Y,.029),[.019,.009,.019],trim,BRASS,8,4,0);
  for(const d of [-1,1]){
    const p=add(stoolAt,[.158*d,.193,0]),q=add(stoolAt,[0,.165,.108*d]);
    tube(at(p,Z,-.108),at(p,Z,.108),.012,.012,oak,WOOD,6);
    tube(at(q,X,-.165),at(q,X,.165),.012,.012,oak,WOOD,6);
  }
}
function furnish(soot){
  const bakelite=tint(0x1b1714),brass=tint(0xa0703e),dull=tint(0x6b5233);
  // The plank table, the oil lamp, an enamel mug and an ink sketch.
  for(let i=0;i<4;i++)block([-.35,1.535,-3.5025+.235*i],[1.4,0,0],[0,0,.233],[0,.05,0],mul(oak,rnd(.55,.85)));
  aside(31011,tableJoinery);skip(8); // Four original square legs.
  for(const z of [-3.55,-2.75])box(-.35,1.455,z,1.26,.1,.04,mul(oak,.45));
  for(const x of [-.98,.28])box(x,1.455,-3.15,.04,.1,.8,mul(oak,.45));
  const L=[tableLamp[0],1.56,tableLamp[2]];
  lathe(L,[[0,0],[.075,0],[.075,.012],[.035,.03],[.028,.09],[.065,.12],[.08,.17],[.065,.22],[.022,.245],[.024,.27],[0,.27]],12,brass,BRASS);
  lathe(L,[[0,.27],[.034,.27],[.034,.3],[0,.3]],10,steel);
  lathe(L,[[.028,.3],[.045,.36],[.05,.41],[.03,.5],[.028,.56],[0,.56]],12,[4.2,1.9,.5],GLOW);
  lathe([-.18,1.56,-3.32],[[0,0],[.038,0],[.042,.01],[.042,.095],[.036,.095],[.036,.012],[0,.012]],12,tint(0xc9c1aa));
  wire([[-.138,1.64,-3.32],[-.11,1.635,-3.32],[-.105,1.6,-3.32],[-.138,1.59,-3.32]],.006,tint(0xc9c1aa));
  sketchSheet();
  aside(22739,()=>{
    // Wick adjuster and rolled brass seams at the oil reservoir.
    for(const [h,r] of [[.011,.077],[.17,.081],[.236,.041]])
      tube(at(L,Y,h-.005),at(L,Y,h+.005),r,r,brass,BRASS,14);
    tube(add(L,[.026,.281,0]),add(L,[.076,.281,0]),.005,.005,dull,BRASS,7);
    tube(add(L,[.071,.281,0]),add(L,[.081,.281,0]),.021,.02,brass,BRASS,10,true);
    // A rolled rim on the chimney and a pierced crown around the wick.
    lathe(L,[[.029,.545],[.034,.551],[.034,.559],[.029,.562]],14,dull,BRASS);
    for(let i=0;i<8;i++){
      const d=dir(i*PI/4);
      tube(at(at(L,Y,.291),d,.03),at(at(L,Y,.342),d,.044),.006,.002,steel,IRON,5);
    }
    // Dark tea below the enamel lip and a ring around the rim.
    const cup=[-.18,1.56,-3.32];
    lathe(cup,[[.038,.001],[.057,.002],[.082,.014],[.082,.018],[.078,.018],
      [.057,.006],[.038,.005]],16,tint(0xbfb49c));
    tube(at(cup,Y,.016),at(cup,Y,.019),.0825,.0825,dull,BRASS,16);
    lathe(cup,[[.042,.086],[.044,.093],[.04,.097],[.036,.095]],16,tint(0x373d3a));
    tube(at(cup,Y,.077),at(cup,Y,.08),.036,.036,tint(0x391809),GARNET,12,true);
  });
  // A plain stool beside it, its long side toward the hearth. It stands in its own stream
  // so it can be found turned another way.
  batch=actors.stool.stream;
  box(.62,1.235,-3.45,.38,.045,.28,mul(oak,.62));
  for(const dx of [-1,1])for(const dz of [-1,1])
    tube([.62+.14*dx,1.215,-3.45+.09*dz],[.62+.18*dx,.8,-3.45+.12*dz],.02,.018,mul(oak,.5),WOOD,6);
  aside(59831,stoolSeat);
  batch=solid;
  // The runner has a woven border, just above the tallest floorboard.
  face([-1.75,.805,-3.95],[.95,.805,-3.95],[.95,.805,-2.35],[-1.75,.805,-2.35],Y,tint(0x702134),BROCADE);
  aside(12269,()=>{
    for(const d of [-1,1]){
      const x=-.4+d*1.35;
      for(let i=0;i<56;i++){
        if(rnd()<.09)continue;
        const z=-3.934+i*.0285,h=rnd(.029,.076),k=rnd(-.015,.015);
        const outer=[x+d*h,.805,z+k];
        face([x,.805,z-.008],at(outer,Z,-.003),at(outer,Z,.003),[x,.805,z+.008],Y,
          mul(tint(0xbb8647),rnd(.36,.9)),CLOTH);
      }
    }
  });
  // The wall clock, on the stud left of the moonward window.
  // The hands and the pendulum each hang in their own stream, so the clock can run and stop.
  const cx=-3.11,cz=-3.85;
  box(cx,2.75,cz,.12,.86,.34,mul(oak,.5));
  box(cx+.005,3.21,cz,.15,.06,.38,mul(trim,.6));
  {
    const [x,y]=clockFace,s=.13;
    face([x,y+s,cz+s],[x,y+s,cz-s],[x,y-s,cz-s],[x,y-s,cz+s],X,tint(0xd6ccb2),PAPER,.5,.5,.5,0);
    const hand=(angle,len,w)=>{
      const atX=x+(len<.1?.004:.009);
      beam([atX,y,cz],[atX,y+cos(angle)*len,cz-sin(angle)*len],w,.004,tar,IRON);
    };
    batch=actors.clockHour.stream;hand(-1.05,.075,.012);
    batch=actors.clockMinute.stream;hand(1.08,.105,.008);
    batch=actors.pendulum.stream;
    beam([x+.006,y-.11,cz],[x+.006,y-.36,cz],.006,.004,dull,IRON);
    lump([x+.012,y-.38,cz],[.008,.045,.045],dull,BRASS,10,4,0);
    batch=solid;
    aside(64473,()=>{
      tube([x,y,cz],[x+.016,y,cz],.014,.01,brass,BRASS,10,true);
      box(cx,2.318,cz,.148,.061,.379,frame2());
      box(cx,2.28,cz,.13,.015,.34,brass,BRASS);
      for(const d of [-1,1]){
        const z=cz+d*.147;
        lathe([x,2.346,z],[[.02,0],[.019,.043],[.012,.068],[.012,.376],[.021,.396],[.021,.424]],7,dull,BRASS);
        beam([cx,3.24,cz+d*.185],[cx,3.34,cz],.039,.128,frame2());
        tube([x+.001,3.239,cz+d*.17],[x+.001,3.331,cz],.009,.009,dull,BRASS,6);
      }
    });
  }
  // The telephone, on the stud by the front corner. Its cord hangs in coils and stops,
  // cut clean, a hand's width above the floor.
  const tz=-2.15;
  box(-3.16,2.05,tz,.025,.62,.26,mul(oak,.55));
  box(-3.09,2.0,tz,.12,.3,.2,bakelite,IRON);
  for(const d of [-1,1])lump([-3.06,2.2,tz+d*.055],[.035,.04,.035],dull,BRASS,10,5,0);
  tube([-3.03,2.05,tz],[-2.97,2.08,tz],.022,.034,bakelite,IRON,9,true);
  skip(2); // The plain receiver is now turned in the fitting pass below.
  wire([[-3.13,2.1,tz+.1],[-3.06,2.1,tz+.135]],.005,steel);
  tube([-3.09,1.98,tz-.1],[-3.09,1.98,tz-.15],.008,.008,steel,IRON,5);
  const coil=[],top=[-3.07,1.84,tz+.03],end=[-3.0,.96,tz+.07];
  for(let i=0;i<=264;i++){
    const t=i/264,a=i/6*TAU,p=lerp(top,end,t);
    p[0]+=.06*sin(t*PI);
    coil.push([p[0]+.012*cos(a),p[1],p[2]+.012*sin(a)]);
  }
  wire(coil,.004,bakelite,IRON,4);
  aside(73028,()=>{
    // Receiver cradle and the missing strain relief over the cut cord.
    tube([-3.07,1.81,tz+.03],[-3.07,1.861,tz+.03],.016,.021,brass,BRASS,8);
    lathe([-3.06,1.881,tz+.125],[[0,0],[.043,0],[.042,.011],[.021,.048],[.021,.183],
      [.029,.203],[.027,.219],[.012,.227],[0,.227]],10,bakelite);
    for(const y of [1.892,2.075])tube([-3.06,y,tz+.125],[-3.06,y+.008,tz+.125],
      y<2?.043:.031,y<2?.038:.031,brass,BRASS,10);
    for(const d of [-1,1]){
      // The bells have stems and share a clapper.
      tube([-3.15,2.2,tz+d*.055],[-3.06,2.2,tz+d*.055],.013,.012,dull,BRASS,6);
      for(const y of [1.878,2.12])tube([-3.031,y,tz+d*.071],[-3.022,y,tz+d*.071],.008,.007,brass,BRASS,6,true);
    }
    tube([-3.065,2.144,tz],[-3.065,2.2,tz],.006,.005,steel,IRON,5);
    lump([-3.065,2.206,tz],[.014,.014,.014],brass,BRASS,7,4,0);
    // Flared speaking trumpet with a shadowed throat and a brass lip.
    const point=t=>[-2.97+t,2.08+.5*t,tz];
    tube(point(-.002),point(.023),.033,.049,bakelite,IRON,12);
    tube(point(.023),point(.028),.05,.046,brass,BRASS,12);
    tube(point(.028),point(.001),.046,.022,tint(0x0b0908),IRON,12);
  });
  const copper=tint(0xa8643a);
  for(let i=0;i<4;i++){const d=dir(i*1.7);tube(end,add(end,[d[0]*.012,-.022-.006*i,d[2]*.012]),.0016,.0012,copper,BRASS,4)}
  // The tarnished mirror on the back wall.
  {
    const [mx,my]=mirrorAt,z=-5.525,w=.36,h=.46,t=.07;
    box(mx,my+h-t/2,z,2*w,t,.055,mul(oak,.45));box(mx,my-h+t/2,z,2*w,t,.055,mul(oak,.45));
    for(const d of [-1,1])box(mx+d*(w-t/2),my,z,t,2*h-2*t,.055,mul(oak,.45));
    const p=(x,y)=>[mx+x,my+y,mirrorZ];
    face(p(-w+t,h-t),p(w-t,h-t),p(w-t,-h+t),p(-w+t,-h+t),Z,[.4,.4,.4],MIRROR_SURF,.5,.5,0,.5);
  }
  // The barred door at the back left: a heavy planked leaf hung on its left edge, barred
  // across from this side. Cold light leaks under it and down its hinge edge. The leaf,
  // the bar and the light are actors, so the door can open onto the far side; each piece
  // draws the same numbers it always did, in the same order.
  barredActors();
  post(-2.9,1.875,-5.52,.1,2.15,.07,frame2());post(-1.7,1.875,-5.52,.1,2.15,.07,frame2());
  box(-2.3,2.99,-5.52,1.3,.12,.07,frame2());
  batch=actors.barredLeaf.stream;
  for(let i=0;i<5;i++)post(-2.732+i*.216,1.87,-5.53,.21,2.08,.045,mul(oak,rnd(.32,.5)));
  for(const y of [1.2,2.5])box(-2.3,y,-5.497,1.0,.12,.03,mul(oak,.35));
  beam([-2.75,1.28,-5.492],[-1.85,2.42,-5.492],.1,.025,mul(oak,.33));
  for(const y of [1.15,2.55])box(-2.62,y,-5.48,.42,.04,.012,rust,IRON);
  batch=actors.barredBar.stream;
  box(-2.3,1.65,-5.43,1.5,.14,.09,mul(oak,.5));
  batch=solid;
  for(const x of [-3.0,-1.6]){
    // A U-shaped keeper bears the weight of the bar without cutting it.
    box(x,1.58,-5.537,.09,.259,.036,rust,IRON);
    aside(6129+x*100,()=>{
      box(x,1.563,-5.425,.064,.034,.22,steel,IRON);
      box(x,1.615,-5.329,.064,.122,.03,steel,IRON);
      tube([x,1.651,-5.319],[x,1.651,-5.305],.018,.012,brass,BRASS,7,true);
      beam([x,1.48,-5.524],[x,1.555,-5.367],.021,.04,rust,IRON);
    });
  }
  batch=actors.barredLeaf.stream;
  aside(11944,()=>{
    // Mount the escutcheon to the leaf, behind the moving bar.
    box(-1.88,1.947,-5.492,.078,.192,.042,frame2());
    for(const y of [1.15,2.55]){
      tube([-2.818,y-.063,-5.478],[-2.818,y+.063,-5.478],.021,.021,steel,IRON,7,true);
      for(const x of [-2.74,-2.47])tube([x,y,-5.48],[x,y,-5.463],.012,.008,brass,BRASS,6,true);
      for(const d of [-1,1])beam([-2.433,y,-5.476],[-2.36,y+d*.04,-5.476],.017,.012,rust,IRON);
    }
    // Iron fan above the diagonal, with a cast rose at the spring point.
    for(let j=-3;j<=3;j++){
      const a=j*.4;
      beam([-2.3,2.554,-5.50],[-2.3+.469*sin(a),2.55+.294*cos(a),-5.50],.018,.019,steel,IRON);
    }
    tube([-2.3,2.552,-5.505],[-2.3,2.552,-5.464],.065,.045,dull,BRASS,8,true);
  });
  box(-1.88,1.95,-5.47,.05,.16,.012,rust,IRON);
  lump([-1.88,1.86,-5.45],[.025,.032,.014],rust,IRON,8,4,0);
  batch=actors.barredLight.stream;
  face([-2.84,.8,-5.549],[-1.76,.8,-5.549],[-1.76,.83,-5.549],[-2.84,.83,-5.549],Z,[.5,1.15,1.0],GLOW);
  face([-2.852,.83,-5.548],[-2.842,.83,-5.548],[-2.842,2.88,-5.548],[-2.852,2.88,-5.548],Z,[.22,.5,.45],GLOW);
  batch=solid;
  // Curtains, drawn back from the middle of the front and side windows.
  for(const id of [1,2,4]){
    const o=windows[id],side=o.side;
    const u=side?[0,0,-1]:X,n=side?[-1,0,0]:[0,0,-1];
    const inner=side?[3.28-.07,0,o.p[2]]:[o.p[0],0,-.31-.07];
    const rail=o.p[1]+o.h/2+.14,drop=o.h+.2,span=o.w+.24,panel=span*.26;
    const col=id===1?tint(0x6b2032):tint(0x83243a);
    const start=at(at(inner,u,-span/2),Y,rail);
    tube(at(start,u,-.04),at(start,u,span+.04),.011,.011,steel,IRON,6,true);
    curtain(start,u,n,panel,drop,4,col);
    curtain(at(start,u,span-panel),u,n,panel,drop,4,mul(col,.92));
    aside(65833+id,()=>valance(start,u,n,span,col));
  }
  // Window 5 is half behind the chimney breast, so it was boarded over from inside.
  for(let i=0;i<7;i++)box(3.235,1.42+i*.205,-4.39+rnd(-.03,.03),.03,.195,1.2,mul(oak,rnd(.3,.45)));
  for(const z of [-4.75,-4.0])post(3.21,2.07,z,.03,1.5,.08,mul(oak,.38));
  // A woodbox between the hearth and the side window.
  box(2.9,1.05,-2.42,.6,.5,.04,mul(oak,.45));box(2.9,1.05,-2.83,.6,.5,.04,mul(oak,.45));
  for(const x of [2.62,3.18])box(x,1.05,-2.625,.04,.5,.41,mul(oak,.4));
  box(2.9,.83,-2.625,.56,.04,.41,mul(oak,.35));
  for(let i=0;i<6;i++){
    const y=.92+(i>>1)*.11,z=-2.75+(i&1)*.2+rnd(-.02,.02),r=rnd(.045,.06);
    tube([2.66,y,z],[3.14,y+rnd(-.02,.02),z],r,r,mul(tint(0x372c24),rnd(.7,1.2)),BARK,7,true);
  }
  aside(96013,()=>{
    // Split laths and two iron straps round the woodbox, with cut ends
    // standing just above the lip in the light from the hearth.
    for(let i=0;i<6;i++)post(2.596,1.053,-2.81+.074*i,.018,.452,.069,mul(oak,rnd(.41,.79)));
    for(const y of [.873,1.237]){
      beam([2.578,y,-2.856],[2.578,y,-2.393],.041,.023,steel,IRON);
      for(const z of [-2.84,-2.41]){
        box(2.894,y,z,.633,.041,.031,steel,IRON);
        tube([2.58,y,z],[2.559,y,z],.015,.01,brass,BRASS,7,true);
      }
    }
    wire([[2.596,1.145,-2.71],[2.549,1.125,-2.71],[2.549,1.066,-2.68],
      [2.549,1.066,-2.57],[2.549,1.125,-2.54],[2.596,1.145,-2.54]],.011,dull,BRASS,6);
    for(const [y,z,r] of [[1.244,-2.74,.056],[1.255,-2.626,.059],[1.247,-2.492,.058],
      [1.344,-2.678,.065],[1.348,-2.552,.058],[1.451,-2.628,.056]]){
      const a=[2.664,y,z],b=[3.14,y+rnd(-.012,.012),z+rnd(-.007,.007)];
      tube(a,b,r,r*.95,tint(0x493729),BARK,9,true);
      tube(a,at(a,X,-.004),r*.84,r*.8,oak,WOOD,9,true);
    }
  });
}
const frame2=()=>mul(oak,.4);
// Steam off the mug, still warm on the first visit: three crossed cards over its rim that
// the veil shader fills with thin rising wisps. The director takes it away, unseen, once
// the viewer has been back outside.
const mugAt=[-.18,1.655,-3.32];
actors.vapor=new Actor();
Object.assign(actors.vapor,{castShadow:false,translucent:true,drawInMirror:false});
function mugVapor(){
  batch=actors.vapor.stream;
  for(let i=0;i<3;i++){
    const u=mul(dir(i*PI/3),.06),n=dir(i*PI/3+PI/2),a=sub(mugAt,u),b=add(mugAt,u);
    face(a,b,add(b,[0,.27,0]),add(a,[0,.27,0]),n,[1,1,1],VAPOR,1,1,i,0);
  }
  batch=solid;
}

// The figure in the windows. Ellipsoids in its own frame, feet at the origin, facing +Z:
// [center, radii, part of the head]. The head turns about figureNeck. The glass shader and
// the dread director's sightline test both read these same numbers.
const figureParts=[
  [[0,1.625,0],[.092,.118,.104],true],
  [[0,1.6,-.022],[.104,.14,.112],true],
  [[0,1.47,0],[.055,.07,.055],true],
  [[0,1.334,0],[.265,.126,.133],false],
  [[0,1.07,0],[.243,.333,.141],false],
  [[0,.62,0],[.236,.48,.14],false],
  [[0,.22,0],[.265,.232,.142],false],
  [[-.245,1,0],[.06,.36,.065],false],
  [[.245,1,0],[.06,.36,.065],false]
];
const figureNeck=[0,1.5,0];
actors.watcher=new Actor();actors.watcherHead=new Actor();
actors.watcher.castShadow=actors.watcherHead.castShadow=false;
// Built from its own seed, so nothing else in the scene changes.
function watcherFigure(){
  const dark=tint(0x0c0b0b);
  for(const [c,r,head] of figureParts){
    if(!head){skip(1+16*9);continue}
    batch=actors.watcherHead.stream;
    lump(c,r,dark,SHADOW_FIG,16,10,0);
  }
  batch=actors.watcher.stream;
  // The wet-glass mask above follows the fullness of the mantle.
  // A single fluted mantle now connects the shoulders and a ragged hem in
  // the reflections. Its turned-up collar frames the independently moving head.
  aside(25583,()=>{
    const rows=[[.014,.268,.145],[.22,.245,.143],[.67,.219,.132],[1.12,.222,.137],
      [1.31,.261,.136],[1.378,.23,.117],[1.456,.077,.068],[1.499,.067,.06]];
    const cloak=tint(0x150e16),n=24;
    let last;
    for(const [y,w,b] of rows){
      const row=Array.from({length:n},(_,i)=>{
        const a=TAU*i/n,fold=.015*sin(7*a+.52*y)*(1.4-y);
        return [(w+fold)*sin(a),y<.02?y+rnd(-.011,.038):y,(b+fold)*cos(a)];
      });
      if(last)for(let i=0;i<n;i++){
        const k=(i+1)%n;
        const normal=norm(cross(sub(row[k],row[i]),sub(row[i],last[i])));
        face(last[i],last[k],row[k],row[i],normal,cloak,SHADOW_FIG);
      }
      last=row;
    }
    for(const s of [-1,1]){
      tube([s*.242,.65,0],[s*.246,1.294,0],.059,.062,dark,SHADOW_FIG,8,true);
      lump([s*.236,1.29,0],[.07,.091,.069],dark,SHADOW_FIG,8,5,0);
      face([0,1.334,.136],[s*.155,1.392,.084],[s*.178,1.572,-.062],
        [s*.074,1.471,.017],norm([.7*s,.35,1]),tint(0x2d131a),SHADOW_FIG);
      for(let j=0;j<4;j++){
        const x=s*(.21+.017*j);
        tube([x,.68,.017],[x-s*.015,.556+.042*abs(j-1),.064],.011,.003,dark,SHADOW_FIG,5);
      }
    }
    lump([0,1.329,.135],[.023,.034,.009],tint(0x603325),SHADOW_FIG,8,4,0);
  });
  batch=solid;
}
// The barred door's moving parts. They are made when the room is built, after every other
// actor, so the order the rest are drawn in stays as it was.
const barredHinge=[-2.84,0,-5.5];
function barredActors(){
  for(const name of ['barredLeaf','barredBar','barredLight'])actors[name]=new Actor();
  actors.barredLight.castShadow=false;
}
// angle turns the leaf into the room about its hinge; lift (0..1) carries the bar out of
// its brackets and lays it on the floor against the wall to the right of the door.
function swingBarred(angle,lift){
  actors.barredLeaf.model=turnAbout(barredHinge,angle);
  const up=smooth(0,.35,lift),over=smooth(.35,1,lift);
  // Pull clear of both keepers before lowering the bar in front of the
  // spent candles. Reverse the same path when it goes back into place.
  const dy=.24*up*(1-over)+(-.775)*over+.24*sin(PI*over)*.5,dx=1.35*over;
  const dz=.047*up+.256*smooth(0,.32,over);
  actors.barredBar.model=new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, dx,dy,dz,1]);
  const shut=angle<.004;
  actors.barredLight.drawInMain=actors.barredLight.drawInMirror=actors.barredLight.drawInRoomMirror=shut;
  for(const a of thresholdParts)a.drawInMain=a.drawInMirror=a.drawInRoomMirror=a.shut===shut;
}
