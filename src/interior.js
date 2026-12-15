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
  box(2.2,3.9,-.9,.6,.5,.55,mul(oak,.5));
  box(2.75,3.825,-1.5,.45,.35,.4,mul(oak,.42));
  box(2.33,4.2,-.95,.32,.1,.3,mul(oak,.38));
  tube([-1.6,3.78,-1.05],[-.5,3.78,-1.12],.13,.13,tint(0x4a3a2e),CLOTH,9,true);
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
  course(.86,2.95,-4.15,-2.98,(z,y,w,c)=>box(face-.015,y,z,.05,.145,w,c,ROCK),(z,y)=>y<1.62&&abs(z-cz)<.39);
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
  wire([[2.33,1.52,-3.9],[2.62,1.52,-3.5],[2.62,1.38,-3.5],[2.665,1.35,-3.5]],.009,tar);
  lathe([2.62,1.07,-3.5],[[0,0],[.08,0],[.11,.05],[.11,.12],[.07,.17],[.03,.18],[0,.19]],12,mul(tar,.8));
  wire([[2.51,1.24,-3.5],[2.55,1.33,-3.5],[2.62,1.36,-3.5],[2.69,1.33,-3.5],[2.73,1.24,-3.5]],.005,tar);
}
function furnish(soot){
  const bakelite=tint(0x1b1714),brass=tint(0xa0703e),dull=tint(0x6b5233);
  // The plank table, the oil lamp, an enamel mug and an ink sketch.
  for(let i=0;i<4;i++)block([-.35,1.535,-3.5025+.235*i],[1.4,0,0],[0,0,.233],[0,.05,0],mul(oak,rnd(.55,.85)));
  for(const x of [-.98,.28])for(const z of [-3.55,-2.75])post(x,1.155,z,.07,.71,.07,mul(oak,.5));
  for(const z of [-3.55,-2.75])box(-.35,1.455,z,1.26,.1,.04,mul(oak,.45));
  for(const x of [-.98,.28])box(x,1.455,-3.15,.04,.1,.8,mul(oak,.45));
  const L=[tableLamp[0],1.56,tableLamp[2]];
  lathe(L,[[0,0],[.075,0],[.075,.012],[.035,.03],[.028,.09],[.065,.12],[.08,.17],[.065,.22],[.022,.245],[.024,.27],[0,.27]],12,brass,BRASS);
  lathe(L,[[0,.27],[.034,.27],[.034,.3],[0,.3]],10,steel);
  lathe(L,[[.028,.3],[.045,.36],[.05,.41],[.03,.5],[.028,.56],[0,.56]],12,[4.2,1.9,.5],GLOW);
  lathe([-.18,1.56,-3.32],[[0,0],[.038,0],[.042,.01],[.042,.095],[.036,.095],[.036,.012],[0,.012]],12,tint(0xc9c1aa));
  wire([[-.138,1.64,-3.32],[-.11,1.635,-3.32],[-.105,1.6,-3.32],[-.138,1.59,-3.32]],.006,tint(0xc9c1aa));
  {
    const c=sketchAt,r=[cos(.2),0,sin(.2)],f=[-sin(.2),0,cos(.2)];
    const p=(x,z)=>at(at(c,r,x),f,z);
    face(p(-.17,-.15),p(.17,-.15),p(.17,.15),p(-.17,.15),Y,tint(0xd9cfb8),PAPER,.5,.5,0,0);
  }
  // A plain stool beside it, its long side toward the hearth. It stands in its own stream
  // so it can be found turned another way.
  batch=actors.stool.stream;
  box(.62,1.235,-3.45,.38,.045,.28,mul(oak,.62));
  for(const dx of [-1,1])for(const dz of [-1,1])
    tube([.62+.14*dx,1.215,-3.45+.09*dz],[.62+.18*dx,.8,-3.45+.12*dz],.02,.018,mul(oak,.5),WOOD,6);
  batch=solid;
  // The runner has a woven border, just above the tallest floorboard.
  face([-1.75,.805,-3.95],[.95,.805,-3.95],[.95,.805,-2.35],[-1.75,.805,-2.35],Y,tint(0x702134),BROCADE);
  // The wall clock, on the stud left of the moonward window.
  // The hands and the pendulum each hang in their own stream, so the clock can run and stop.
  const cx=-3.11,cz=-3.85;
  box(cx,2.75,cz,.12,.86,.34,mul(oak,.5));
  box(cx+.005,3.21,cz,.15,.06,.38,mul(trim,.6));
  {
    const [x,y]=clockFace,s=.13;
    face([x,y+s,cz+s],[x,y+s,cz-s],[x,y-s,cz-s],[x,y-s,cz+s],X,tint(0xd6ccb2),PAPER,.5,.5,.5,0);
    const hand=(angle,len,w)=>beam([x+.004,y,cz],[x+.004,y+cos(angle)*len,cz-sin(angle)*len],w,.004,tar,IRON);
    batch=actors.clockHour.stream;hand(-1.05,.075,.012);
    batch=actors.clockMinute.stream;hand(1.08,.105,.008);
    batch=actors.pendulum.stream;
    beam([x+.006,y-.11,cz],[x+.006,y-.36,cz],.006,.004,dull,IRON);
    lump([x+.012,y-.38,cz],[.008,.045,.045],dull,BRASS,10,4,0);
    batch=solid;
  }
  // The telephone, on the stud by the front corner. Its cord hangs in coils and stops,
  // cut clean, a hand's width above the floor.
  const tz=-2.15;
  box(-3.16,2.05,tz,.025,.62,.26,mul(oak,.55));
  box(-3.09,2.0,tz,.12,.3,.2,bakelite,IRON);
  for(const d of [-1,1])lump([-3.06,2.2,tz+d*.055],[.035,.04,.035],dull,BRASS,10,5,0);
  tube([-3.03,2.05,tz],[-2.97,2.08,tz],.022,.034,bakelite,IRON,9,true);
  tube([-3.06,1.91,tz+.125],[-3.06,2.09,tz+.125],.02,.02,bakelite,IRON,8,true);
  wire([[-3.13,2.1,tz+.1],[-3.06,2.1,tz+.135]],.005,steel);
  tube([-3.09,1.98,tz-.1],[-3.09,1.98,tz-.15],.008,.008,steel,IRON,5);
  const coil=[],top=[-3.07,1.84,tz+.03],end=[-3.0,.96,tz+.07];
  for(let i=0;i<=264;i++){
    const t=i/264,a=i/6*TAU,p=lerp(top,end,t);
    p[0]+=.06*sin(t*PI);
    coil.push([p[0]+.012*cos(a),p[1],p[2]+.012*sin(a)]);
  }
  wire(coil,.004,bakelite,IRON,4);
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
  for(const x of [-3.0,-1.6])box(x,1.6,-5.45,.05,.18,.12,rust,IRON);
  batch=actors.barredLeaf.stream;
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
  [[0,1.36,0],[.235,.1,.12],false],
  [[0,1.12,0],[.2,.27,.125],false],
  [[0,.62,0],[.205,.48,.13],false],
  [[0,.2,0],[.17,.2,.11],false],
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
    batch=head?actors.watcherHead.stream:actors.watcher.stream;
    lump(c,r,dark,SHADOW_FIG,16,10,0);
  }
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
  const dy=.24*up*(1-over)+(-.78)*over+.24*sin(PI*over)*.5,dx=1.35*over,dz=.07*over+.04*up*(1-over);
  actors.barredBar.model=new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, dx,dy,dz,1]);
  const shut=angle<.004;
  actors.barredLight.drawInMain=actors.barredLight.drawInMirror=actors.barredLight.drawInRoomMirror=shut;
  for(const a of thresholdParts)a.drawInMain=a.drawInMirror=a.drawInRoomMirror=a.shut===shut;
}
