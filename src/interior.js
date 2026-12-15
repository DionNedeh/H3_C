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
  aside(21418,()=>roomJoinery(frame));
  loft(frame);
  hearth(soot,stone);
  furnish(soot);
}
function roomJoinery(frame){
  // The deep jambs end at the inner face of the wall. Keep the moulding
  // outside the swing of the door and inside the field of growing eyes.
  for(const d of [-1,1]){
    const x=.642*d;
    post(x,1.985,-.317,.098,2.365,.087,frame);
    post(.613*d,1.98,-.361,.016,2.281,.021,oak);
    box(x,.917,-.335,.119,.219,.103,mul(oak,.57));
    box(x,3.096,-.333,.13,.144,.099,mul(oak,.64));
    for(const y of [1.037,3.015])box(x,y,-.334,.127,.027,.103,agedGold,BRASS);
    tube([x,3.098,-.383],[x,3.098,-.399],.04,.026,agedGold,BRASS,8,true);
  }
  box(0,3.171,-.318,1.384,.105,.094,mul(oak,.65));
  box(0,3.238,-.326,1.422,.035,.113,frame);
  box(0,3.138,-.374,1.134,.023,.023,mul(trim,.78));
  box(0,.818,-.231,1.196,.036,.199,frame);
  for(let j=-5;j<=5;j++)tube([j*.104,.836,-.29],[j*.104,.841,-.29],.009,.007,agedGold,BRASS,6,true);
  // King posts rise from the two tie beams, with a pair of struts
  // carrying the load of the roof to either side of each post.
  for(const z of [-2.7,-4.5]){
    post(0,5.492,z,.132,2.803,.11,frame);
    for(const y of [4.207,4.446,5.696,6.626])box(0,y,z,.157,.063,.154,steel,IRON);
    for(const d of [-1,1]){
      const q=x=>[d*x,7.099-.866*x,z];
      beam(q(.044),q(3.269),.128,.12,mul(oak,.49));
      beam([d*.025,4.294,z],q(1.746),.109,.094,frame);
      beam([d*2.391,4.075,z],q(2.083),.097,.078,frame);
      for(const y of [4.21,4.452,6.627]){
        tube([0,y,z+.073*d],[0,y,z+.091*d],.024,.018,agedGold,BRASS,6,true);
      }
    }
  }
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
  aside(8431,()=>loftFittings(lean));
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
function loftFittings(lean){
  const bronze=tint(0x90603c),wood=mul(oak,.59);
  for(const x of [-2.55,-2.05]){
    // Iron shoes under the ladder, with closely wound lashings above.
    beam(lean(x,.808),lean(x,.956),.078,.058,steel,IRON);
    for(const y of [.89,3.598,4.42]){
      const a=lean(x,y);
      tube(at(a,Z,-.025),at(a,Z,-.048),.014,.01,bronze,BRASS,7,true);
    }
    for(const start of [1.331,2.529,3.422]){
      for(let i=0;i<4;i++){
        const h=start+i*.014;
        tube(lean(x,h),lean(x,h+.012),.047,.047,tint(0x9b7850),CLOTH,7);
      }
    }
    beam(lean(x,4.39),lean(x,4.516),.079,.063,bronze,BRASS);
  }
  for(const d of [-1,1]){
    // Deep-set braces stay on the window side of the loft. Bats hang
    // on the opposite edge of the beam, clear of the curved brackets.
    const x=d*1.7,pt=(y,z)=>[x,y,z];
    box(x,3.374,-1.145,.113,.124,1.562,wood);
    let top=pt(2.744,-1.887),lip=pt(2.744,-1.831);
    for(let j=1;j<=8;j++){
      const a=j*PI/16;
      const next=pt(2.744+.599*sin(a),-1.288-.599*cos(a));
      const edge=pt(2.744+.543*sin(a),-1.288-.543*cos(a));
      beam(top,next,.108,.081,wood,WOOD,X);
      beam(lip,edge,.077,.039,bronze,BRASS,X);
      top=next;lip=edge;
    }
    beam(pt(2.892,-1.901),pt(3.36,-1.441),.063,.049,wood,WOOD,X);
    for(const y of [1.07,2.665,3.115]){
      box(x,y,-1.95,.164,.036,.164,wood);
      tube(pt(y,-2.027),pt(y,-2.045),.018,.012,bronze,BRASS,7,true);
    }
    // A forged peg, with the back plate bolted to the post.
    box(x,2.594,-2.027,.068,.098,.014,steel,IRON);
    wire([pt(2.6,-2.03),pt(2.555,-2.102),pt(2.561,-2.141),pt(2.611,-2.153)],.011,bronze,BRASS,6);
    lump(pt(2.609,-2.153),[.016,.019,.016],agedGold,BRASS,7,4,0);
  }
  hangingVelvet();
  // A little bunch of dried roses hanging upside down opposite the
  // cloak. Let the heads fall apart at different heights.
  const neck=[1.7,2.523,-2.123],leaf=tint(0x58603d);
  wire([[1.7,2.556,-2.125],neck],.005,agedGold,BRASS,5);
  for(let j=0;j<5;j++){
    const d=dir(j*TAU/5),s=cross(Y,d),p=(x,y)=>at(at(neck,d,x),Y,y);
    const tip=p(.079,rnd(-.354,-.225));
    tube(p(-.019,rnd(.052,.106)),tip,.005,.003,mul(leaf,.58),BARK,5);
    for(const k of [-1,1]){
      const a=lerp(neck,tip,.32+.16*k),b=add(at(a,s,.062*k),mul(d,.029));
      const end=at(b,Y,-.089),mid=lerp(a,end,.44);
      face(a,at(mid,d,.028),end,at(mid,d,-.021),norm(cross(d,sub(end,a))),leaf,CLOTH);
    }
    // Rotate the flower cup from the tabletop pose so the petals
    // point down towards the floor.
    driedRose(tip,rnd(.033,.051),-1);
  }
  tube(at(neck,Y,-.018),at(neck,Y,.014),.021,.019,agedGold,BRASS,8);
}
// Wine velvet pinched at the peg. The lined hem and two narrow bands
// of braid follow the folds instead of projecting through the fabric.
function hangingVelvet(){
  const p=(u,t)=>{
    const x=2*u-1,w=.012+.121*smooth(0,.16,t)+.043*t;
    const pleat=cos(TAU*(4.25*u+.18*t));
    const z=-2.115+.018*x*x+t*.024-(.013+.021*t)*pleat;
    return [-1.7+x*w,2.566-t*(1.286+.093*x+.036*sin(TAU*u*2)),z];
  };
  const edge=tint(0xb7894d),velvet=tint(0x64172a);
  const rows=[0,.044,.102,.178,.3,.55,.83,.931,.938,.957,.969,1];
  for(let i=1;i<=32;i++)for(let j=1;j<rows.length;j++){
    const a=(i-1)/32,b=i/32,s=rows[j-1],t=rows[j];
    const A=p(a,s),B=p(b,s),C=p(b,t),D=p(a,t);
    const gold=j===8||j===10,n=norm(cross(sub(B,A),sub(D,A)));
    face(A,B,C,D,n,gold?edge:mul(velvet,.79+.21*cos(a*TAU*4.25)),CLOTH,.012,(t-s)*1.3,a*.35,s*1.3);
  }
  // A second gathered fall over the hook gives the side view depth.
  // The gold guard folds all the way round the shorter, inner hem.
  const lining=(u,t)=>{
    const q=p(u,t);
    q[1]+=.255*t;
    q[2]=min(-2.03,q[2]+(.048+.017*sin(PI*u*6))*smooth(0,.12,t)+.004);
    return q;
  };
  for(let i=1;i<=16;i++)for(let j=1;j<rows.length;j++){
    const a=(i-1)/16,b=i/16,s=rows[j-1],t=rows[j];
    const A=lining(a,s),B=lining(b,s),C=lining(b,t),D=lining(a,t);
    const n=norm(cross(sub(D,A),sub(B,A)));
    face(A,B,C,D,n,j===10?edge:mul(velvet,.62),CLOTH,.021,t-s,a*.35,s);
  }
  // A loop of the fabric slips back over the top of the peg.
  for(let i=0;i<8;i++){
    const pt=(d,j)=>[-1.7+.011*d,2.563+.018*sin(PI*j/8),-2.126+.026*cos(PI*j/8)];
    face(pt(-1,i),pt(1,i),pt(1,i+1),pt(-1,i+1),[0,sin(PI*(i+.5)/8),cos(PI*(i+.5)/8)],velvet,CLOTH);
  }
  const clasp=[-1.7,2.424,-2.149];
  tube(at(clasp,Z,.045),clasp,.032,.028,agedGold,BRASS,9,true);
  lump(clasp,[.018,.024,.013],claret,GARNET,8,5,0);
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
    aside(5531,()=>mantelPortrait(cz));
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
// A cut-paper mourning portrait set into a stepped oval. Draw the profile
// in thin horizontal slices so even the little notches at the mouth survive.
function mantelPortrait(z){
  const p=(u,v,h)=>[2.20-h,2.438+v,z+u],N=mul(X,-1);
  const bronze=tint(0x946334),silk=tint(0xd0a676),ink=tint(0x19121a);
  const ellipse=(u,v,w,h,d,col,mat,count=24)=>{
    const rim=i=>p(u+w*cos(TAU*i/count),v+h*sin(TAU*i/count),d);
    for(let i=0;i<count;i++)for(const q of [p(u,v,d),rim(i),rim(i+1)])V(q,N,q[2],q[1],col,mat);
  };
  const rings=[[.296,-.027],[.302,.01],[.286,.036],[.276,.021],[.245,.018],[.235,.034],[.223,.019]];
  const trim=[frame2(),bronze,agedGold,claret,agedGold,bronze];
  for(let i=0;i<36;i++){
    const pt=(j,t)=>p(rings[j][0]*cos(t),1.3*rings[j][0]*sin(t),rings[j][1]);
    const a=TAU*i/36,b=TAU*(i+1)/36;
    for(let j=0;j<rings.length-1;j++){
      const A=pt(j,a),B=pt(j,b),C=pt(j+1,b);
      face(A,B,C,pt(j+1,a),norm(cross(sub(B,A),sub(C,B))),trim[j],j===3?CLOTH:BRASS,.053,.025);
    }
    if(!(i%2))lump(pt(3,a),[.011,.014,.014],agedGold,BRASS,5,3,0);
  }
  ellipse(0,0,.224,.291,.019,silk,CLOTH,36);
  // A high collar, a low chignon and a garnet drop on a fine wire.
  const cuts=[
    [-.264,-.067,.066],[-.219,-.131,.134],[-.171,-.167,.16],[-.139,-.119,.104],
    [-.087,-.124,.054],[-.063,-.072,.047],[-.033,-.066,.057],[-.027,-.067,.105],
    [-.013,-.075,.112],[.002,-.086,.109],[.008,-.092,.122],[.016,-.097,.113],
    [.023,-.101,.124],[.033,-.106,.114],[.045,-.107,.114],[.051,-.111,.14],
    [.086,-.115,.108],[.102,-.111,.111],[.132,-.105,.104],[.162,-.093,.09],
    [.187,-.071,.073],[.202,-.035,.041]
  ];
  for(let i=1;i<cuts.length;i++){
    const [a,b,c]=cuts[i-1],[d,e,f]=cuts[i];
    face(p(b,a,.021),p(c,a,.021),p(f,d,.021),p(e,d,.021),N,ink,CLOTH);
  }
  ellipse(-.113,.057,.061,.075,.022,ink,CLOTH,16);
  ellipse(-.023,.161,.103,.063,.023,ink,CLOTH,20);
  for(const [x,y,r] of [[-.09,.182,.029],[-.112,.143,.026],[-.142,.119,.021],[-.162,.092,.018],
    [-.136,-.002,.015],[-.122,-.023,.011],[-.108,-.036,.008]])
    ellipse(x,y,r,r*1.2,.024,ink,CLOTH,10);
  for(const s of [-1,1]){
    const q=p(.068*s,.381,.009);
    wire([p(s*.139,.329,.006),q,p(0,.439,.014)],.011,bronze,BRASS);
    tube(p(s*.109,.342,.012),p(s*.137,.412,.02),.019,0,agedGold,BRASS,5);
  }
  lump(p(0,.391,.018),[.025,.054,.031],claret,GARNET,9,5,0);
  wire([p(-.026,.066,.026),p(-.026,.031,.026)],.003,agedGold,BRASS,4);
  ellipse(-.026,.019,.009,.017,.027,claret,GARNET,10);
  wire([p(-.111,-.103,.027),p(.021,-.153,.027),p(.058,-.1,.027)],.004,bronze,BRASS,4);
  for(let i=0;i<8;i++)ellipse(-.102+i*.015,-.106-i*.0057,.004,.004,.032,agedGold,BRASS,6);
  ellipse(.021,-.154,.016,.022,.029,claret,GARNET,10);
  // A spent taper in its shallow saucer. No extra light or animated flame.
  const atShelf=[2.076,1.9,z+.035],wax=tint(0xc6ab85);
  lathe(atShelf,[[.069,0],[.086,.017],[.072,.021],[.043,.013],[.029,.034],
    [.031,.052],[.022,.058]],12,bronze,BRASS);
  lathe(atShelf,[[.023,.053],[.025,.087],[.021,.092],[0,.083]],10,wax,CLOTH);
  tube(at(atShelf,Y,.083),add(atShelf,[-.004,.102,.007]),.003,.001,tar,BARK,5);
  for(const a of [1.95,2.53,3.11,4.67]){
    const q=at(atShelf,dir(a),.023);
    tube(at(q,Y,.087),at(q,Y,rnd(.036,.072)),.005,.002,wax,CLOTH,5);
  }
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
    const rail=o.p[1]+o.h/2+.14,drop=o.h+.2,span=o.w+.24;
    // Draw the outer velvet panel farther back at the occupied casement,
    // leaving room for the tilted head as well as the upright silhouette.
    const left=span*(id===1?.099:.26),right=span*(id===1?.218:.26);
    const col=id===1?tint(0x6b2032):tint(0x83243a);
    const start=at(at(inner,u,-span/2),Y,rail);
    tube(at(start,u,-.04),at(start,u,span+.04),.011,.011,steel,IRON,6,true);
    curtain(start,u,n,left,drop,id===1?2:4,col);
    curtain(at(start,u,span-right),u,n,right,drop,4,mul(col,.92));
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

// The figure in the windows. Feet at the origin, facing +Z. These coarse
// volumes are only for the director's sight tests. The windows, reflections
// and glimpses out on the lane all use the same tailored silhouette.
const figureParts=[
  [[0,1.625,0],[.099,.137,.124],true],
  [[0,1.499,0],[.082,.079,.084],true],
  [[0,1.365,0],[.265,.103,.127],false],
  [[0,1.142,0],[.189,.241,.123],false],
  [[0,.741,0],[.196,.325,.134],false],
  ...[-1,1].flatMap(s=>[
    [[s*.233,1.04,.018],[.058,.36,.068],false],
    [[s*.111,.244,.025],[.078,.242,.132],false]
  ])
];
const figureNeck=[0,1.484,0];
actors.watcher=new Actor();actors.watcherHead=new Actor();
actors.watcher.castShadow=actors.watcherHead.castShadow=false;

// Each row is [height, half width, depth radius, fore/aft shift, side shift].
// Derive smooth normals from neighbours on the finished surface. The seam
// wraps, and both ends close with triangle fans, including wrists and soles.
function watcherForm(head,emit,detailed=true){
  const wool=tint(0x17141b),velvet=tint(0x24161d),skin=tint(0x191519),hair=tint(0x100f15);
  function form(profile,sides,col,shape=null,face=false){
    const n=detailed?sides:max(6,Math.ceil(sides*.46));
    const rows=profile.map(([y,w,r,z=0,x=0])=>Array.from({length:n},(_,i)=>{
      const t=TAU*i/n,u=sin(t),v=cos(t),p=[x+w*u,y,z+r*v];
      if(shape)shape(p,t,u,v);
      return p;
    }));
    const top=rows.length-1;
    const normals=rows.map((row,j)=>row.map((p,i)=>{
      const around=sub(row[(i+1)%n],row[(i+n-1)%n]);
      const along=sub(rows[min(top,j+1)][i],rows[max(0,j-1)][i]);
      return norm(cross(around,along));
    }));
    const corner=(j,i)=>{
      const p=rows[j][i];
      // Face coordinates are local to the moving head. Keep the light
      // confined to the sockets even when the figure turns in profile.
      emit(p,normals[j][i],col,face&&p[2]>.013);
    };
    for(let i=0;i<n;i++){
      const k=(i+1)%n;
      for(let j=0;j<top;j++){
        corner(j,i);corner(j,k);corner(j+1,k);
        corner(j,i);corner(j+1,k);corner(j+1,i);
      }
    }
    for(const j of [0,top]){
      const row=rows[j],center=mul(row.reduce(add),1/n),up=j?Y:[0,-1,0];
      for(let i=0;i<n;i++){
        const k=(i+1)%n;
        emit(center,up,col,false);emit(row[j?i:k],up,col,false);emit(row[j?k:i],up,col,false);
      }
    }
  }
  if(head){
    // Mandible, cheeks, sockets, brow, temples and swept crown. The front
    // of the skull and the jaw share their rings with the back of the head.
    form([
      [1.492,.037,.046,.031],[1.505,.051,.069,.022],[1.524,.065,.083,.014],
      [1.551,.077,.094,.006],[1.582,.083,.103],[1.602,.086,.107,-.002],
      [1.625,.084,.106,-.004],[1.644,.086,.112,-.004],[1.667,.087,.113,-.006],
      [1.685,.087,.111,-.008],[1.7,.084,.106,-.01],[1.714,.079,.097,-.012],
      [1.727,.071,.087,-.015],[1.739,.061,.074,-.017],[1.749,.048,.057,-.019],
      [1.756,.033,.039,-.02],[1.76,.016,.019,-.02],[1.761,.005,.006,-.02]
    ],32,skin,(p,t,u,v)=>{
      const y=p[1];
      if(v>0){
        const nose=exp(-u*u*25)*smooth(1.555,1.584,y)*(1-smooth(1.59,1.654,y));
        const socket=exp(-((abs(u)-.394)**2)*23-((y-1.622)**2)*2300);
        p[2]+=.025*nose-.012*socket+.004*v*smooth(1.53,1.55,y)*(1-smooth(1.55,1.56,y));
      }
      const sweep=smooth(1.616,1.721,y);
      p[0]-=.007*sweep;p[1]+=.053*p[0]*sweep;p[2]-=.004*sweep*cos(t*5);
    },true);
    for(const s of [-1,1]){
      form([[1.552,.006,.008,-.013,s*.079],[1.576,.012,.017,-.012,s*.084],
        [1.607,.013,.016,-.014,s*.086],[1.619,.006,.01,-.015,s*.085]],8,skin);
      // A lock swept back over each ear, narrowing towards the nape.
      form([[1.484,.009,.012,-.061,s*.057],[1.527,.025,.039,-.062,s*.059],
        [1.592,.031,.062,-.052,s*.062],[1.656,.024,.063,-.021,s*.069],
        [1.681,.025,.064,-.017,s*.066],[1.704,.024,.058,-.018,s*.061],
        [1.732,.016,.042,-.019,s*.048]],12,hair);
    }
    return;
  }
  // Boots are planted separately. The rear leg carries the weight.
  for(const s of [-1,1]){
    const d=s*.035,x=s*.105;
    form([[.002,.052,.108,d+.031,x],[.02,.056,.115,d+.031,x],
      [.053,.055,.112,d+.03,x],[.083,.047,.074,d+.008,x],[.131,.044,.056,d,x],
      [.245,.055,.066,d-.008,s*.1],[.34,.069,.079,d-.012,s*.094],
      [.438,.063,.071,d,s*.09],[.506,.065,.073,d+.008,s*.089],
      [.699,.077,.092,0,s*.085]],12,wool);
  }
  // Long frock coat, crimped at the hem, fitted at the waist. The steep
  // outer shoulder is continuous into the raised collar behind the jaw.
  form([[.398,.198,.137,-.014],[.426,.205,.143,-.014],[.58,.195,.136,-.008],
    [.816,.176,.131,-.005],[.936,.163,.119],[1.032,.148,.105],
    [1.109,.153,.114],[1.21,.177,.128],[1.289,.2,.124],
    [1.337,.235,.111],[1.368,.232,.101],[1.391,.197,.095],
    [1.412,.137,.083],[1.436,.086,.075],[1.471,.073,.067],
    [1.506,.065,.059],[1.545,.059,.055]],28,wool,(p,t,u,v)=>{
      const fall=1-smooth(.39,1.042,p[1]),fold=fall*(.012*cos(10*t+.34*p[1])+.006*sin(7*t));
      p[0]+=u*fold;p[2]+=v*fold;
      p[1]+=fall**4*(.012*cos(5*t)+.055*v)-.017*abs(u)*smooth(1.29,1.39,p[1]);
    });
  // A standing collar and the rolled edges of the lapels.
  form([[1.358,.098,.086],[1.41,.115,.099,-.012],[1.445,.108,.088,-.018],
    [1.479,.117,.085,-.022]],20,velvet,(p,t,u,v)=>{
      p[1]+=(.048*abs(u)-.058*v)*smooth(1.36,1.48,p[1]);
    });
  for(const s of [-1,1]){
    const x=s*.237,d=s*.012;
    // Set-in sleeves. Bend at the elbows and relax the wrist forward.
    form([[.781,.045,.052,.043+d,s*.229],[.798,.048,.056,.042+d,s*.23],
      [.895,.046,.057,.016+d,x],[.994,.055,.065,-.008+d,x],
      [1.054,.056,.065,-.023+d,x],[1.095,.055,.062,-.019+d,x],
      [1.2,.059,.07,-.014,s*.23],[1.294,.066,.081,0,s*.218],
      [1.322,.063,.08,0,s*.212],[1.344,.058,.076,0,s*.204],
      [1.36,.05,.069,0,s*.198],[1.372,.041,.058,0,s*.188],
      [1.384,.024,.036,0,s*.166]],16,wool);
    form([[.666,.019,.034,.063+d,s*.228],[.704,.026,.043,.061+d,s*.225],
      [.75,.027,.038,.052+d,s*.226],[.806,.025,.032,.04+d,s*.23]],10,skin);
    if(detailed){
      for(let j=0;j<4;j++){
        const z=.035+.018*j+d,y=.598+.011*abs(j-1);
        form([[y,.006,.006,z+.008,s*.219],[y+.03,.009,.009,z+.004,s*.23],
          [.686,.01,.01,z,s*.231]],6,skin);
      }
      form([[.672,.009,.009,.111+d,s*.199],[.699,.013,.013,.104+d,s*.199],
        [.74,.013,.014,.077+d,s*.213]],7,skin);
      form([[1.178,.007,.005,.126,s*.013],[1.314,.022,.008,.112,s*.069],
        [1.364,.024,.008,.089,s*.105],[1.414,.014,.009,.062,s*.087]],8,velvet);
    }
  }
}
function watcherFigure(){
  for(const head of [false,true]){
    const stream=(head?actors.watcherHead:actors.watcher).stream;
    watcherForm(head,(p,n,col,front)=>stream.vertex(p,n,p[0],p[1],col,front?WATCHER_FACE:WATCHER));
  }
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
