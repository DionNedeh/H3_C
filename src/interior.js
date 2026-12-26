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
function boardTop(x,z){
  const {joint,tops}=roomPlanks[floor((x+3.28)/plankWidth)];
  return tops[z<joint?0:1];
}
// The clock's dial center (its hands turn about the x axis through it) and the pendulum's pivot.
const clockFace=[-3.0485,2.93,-3.85],pendulumPivot=[-3.0425,2.82,-3.85];
const stoolAt=[.62,.8,-3.45];
for(const name of ['stool','clockHour','clockMinute','pendulum'])actors[name]=new Actor();
// box, with the grain along whichever side is longest. A plain box always runs it along x,
// which left sawn ends showing down the whole length of the boards that run front to back.
// It draws the same two numbers.
function roomTimber(x,y,z,a,b,c,col){
  const u=[a,0,0],v=[0,b,0],w=[0,0,c],o=[x,y,z];
  if(a>=b&&a>=c)block(o,u,v,w,col);
  else if(b>c)block(o,v,u,w,col);
  else block(o,w,v,u,col);
}
// A turned or blown body about the vertical line through o, smooth along its height as well
// as round it. points are [radius, height] from the bottom up and are joined by a curve; a
// third element makes a sharp arris there. Draws no numbers. paint may be a function of
// height, and wear stretches the patina so a small casting does not carry metre-wide stains.
function roomLathe(o,points,k,paint,m=BRASS,steps=1,wear=.3){
  const runs=[[points[0]]],big=max(...points.map(p=>p[0]));
  for(let i=1;i<points.length;i++){
    runs.at(-1).push(points[i]);
    if(points[i][2]&&i<points.length-1)runs.push([points[i]]);
  }
  let run=0;
  closedDepth++;
  for(const line of runs){
    const rows=[line[0]],last=line.length-1;
    for(let i=1;i<=last;i++){
      const [a,b,c,d]=[max(0,i-2),i-1,i,min(last,i+1)].map(j=>line[j]),n=last>1?steps:1;
      for(let j=1;j<=n;j++){
        const t=j/n;
        rows.push([0,1].map(q=>j===n?c[q]:max(q?-9:.0006,.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t
          +(3*b[q]-a[q]-3*c[q]+d[q])*t*t*t))));
      }
    }
    const slope=rows.map((p,j)=>{
      const q=rows[max(0,j-1)],r=rows[min(rows.length-1,j+1)],l=hypot(r[0]-q[0],r[1]-q[1])||1;
      return [(r[1]-q[1])/l,(q[0]-r[0])/l];
    });
    for(let j=1;j<rows.length;j++){
      const next=run+hypot(rows[j][0]-rows[j-1][0],rows[j][1]-rows[j-1][1]);
      const put=(e,i)=>{
        const [r,y]=rows[e],[nr,ny]=slope[e],a=i/k*TAU,c=cos(a),s=sin(a);
        V([o[0]+r*c,o[1]+y,o[2]+r*s],[nr*c,ny,nr*s],a*big*wear,(e===j?next:run)*wear,typeof paint==='function'?paint(y):paint,m);
      };
      for(let i=0;i<k;i++){
        if(rows[j-1][0]>0){put(j-1,i);put(j,i+1);put(j-1,i+1)}
        if(rows[j][0]>0){put(j-1,i);put(j,i);put(j,i+1)}
      }
      run=next;
    }
  }
  closedDepth--;
}
// A bar bent along a path with unbroken sides, for anything a run of short tubes would show
// the joints of. radius is a number or a function of [0..1] along it.
function roomPipe(path,radius,col,m=BRASS,K=8,caps=false,wear=.4){
  const n=path.length-1,size=typeof radius==='function'?radius:()=>radius,ring=[];
  let side=null,run=0;
  for(let i=0;i<=n;i++){
    const d=norm(sub(path[min(n,i+1)],path[max(0,i-1)]));
    side=norm(side?sub(side,mul(d,dot(side,d))):cross(d,abs(d[1])<.9?Y:Z));
    const up=cross(side,d),r=size(i/n);
    if(i)run+=hypot(...sub(path[i],path[i-1]));
    ring.push({d,run,r,p:Array.from({length:K+1},(_,j)=>{
      const a=j/K*TAU,q=add(mul(side,cos(a)),mul(up,sin(a)));
      return [at(path[i],q,r),q];
    })});
  }
  const put=(i,j)=>{const g=ring[i],[p,q]=g.p[j];V(p,q,g.run*wear,j/K*TAU*g.r*wear,col,m)};
  closedDepth++;
  for(let i=1;i<=n;i++)for(let j=0;j<K;j++){
    if(ring[i].r){put(i-1,j);put(i,j);put(i,j+1)}
    if(ring[i-1].r){put(i-1,j);put(i,j+1);put(i-1,j+1)}
  }
  if(caps)for(const [i,s] of [[0,-1],[n,1]]){
    const g=ring[i],N=mul(g.d,s);
    if(g.r)for(let j=0;j<K;j++)for(const q of [path[i],g.p[s>0?j+1:j][0],g.p[s>0?j:j+1][0]])V(q,N,q[0]*wear,q[2]*wear,col,m);
  }
  closedDepth--;
}
// A soft surface from p(u, v): cloth, ash, a bed of coals. The normals come from the shape
// itself, so folds shade round. us and vs are the stations across it, out faces the side
// that shows, and paint gives the colour at a station and, for a whole strip, the material.
function roomSheet(p,us,vs,out,paint,m=CLOTH,w=1,h=1){
  const e=.004;
  const rows=vs.map(v=>us.map(u=>{
    let n=cross(sub(p(u+e,v),p(u-e,v)),sub(p(u,v+e),p(u,v-e)));
    n=norm(n);
    return [p(u,v),dot(n,typeof out==='function'?out(u,v):out)<0?mul(n,-1):n,u,v];
  }));
  const colour=typeof paint==='function'?paint:()=>paint,stuff=typeof m==='function'?m:()=>m;
  for(let j=1;j<vs.length;j++)for(let i=1;i<us.length;i++){
    const q=[rows[j-1][i-1],rows[j-1][i],rows[j][i],rows[j][i-1]],mat=stuff(i,j);
    const flat=cross(sub(q[1][0],q[0][0]),sub(q[2][0],q[0][0]));
    const order=dot(flat,q[0][1])<0?[0,2,1,0,3,2]:[0,1,2,0,2,3];
    for(const k of order){const [a,n,u,v]=q[k];V(a,n,u*w,v*h,colour(u,v,i,j),mat)}
  }
}
// A small carved boss standing on a face: half an egg, smooth, for running ornament. u and v
// are its half axes on the face and n stands out of it.
function roomBoss(c,u,v,n,col,m=BRASS,k=8,rings=2){
  const spot=(j,i)=>{
    const a=i/k*TAU,t=j/rings*PI/2,r=cos(t);
    const p=add(at(c,u,r*cos(a)),add(mul(v,r*sin(a)),mul(n,sin(t))));
    const lu=hypot(...u),lv=hypot(...v),ln=hypot(...n);
    return [p,norm(add(add(mul(u,r*cos(a)/lu**2),mul(v,r*sin(a)/lv**2)),mul(n,sin(t)/ln**2)))];
  };
  const flip=dot(cross(u,v),n)<0,put=(j,i)=>{const [p,q]=spot(j,i);V(p,q,c[0]*.3+p[1]*.2,c[2]*.3,col,m)};
  for(let j=0;j<rings;j++)for(let i=0;i<k;i++){
    const [a,b]=flip?[i+1,i]:[i,i+1];
    put(j,a);put(j,b);put(j+1,b);
    if(j<rings-1){put(j,a);put(j+1,b);put(j+1,a)}
  }
}
// One petal laid along a path on a face, with a raised midrib. half is a list of half widths
// at the points of the path, and out stands from the face.
function roomLeaf(path,half,out,rise,col,m=BRASS){
  const n=path.length-1,side=path.map((_,i)=>norm(cross(out,sub(path[min(n,i+1)],path[max(0,i-1)]))));
  const mid=path.map((p,i)=>at(p,out,half[i]?rise:0)),rim=d=>path.map((p,i)=>at(p,side[i],d*half[i]));
  for(const d of [-1,1]){
    const e=rim(d),hue=mul(col,d<0?.72:1);
    for(let i=1;i<=n;i++)for(const [a,b,c] of [half[i-1]?[mid[i-1],e[i-1],e[i]]:[],half[i]?[mid[i-1],e[i],mid[i]]:[]]){
      if(!a)continue;
      let q=norm(cross(sub(b,a),sub(c,a)));
      const line=dot(q,out)<0?[a,c,b]:[a,b,c];
      if(line[1]===c)q=mul(q,-1);
      for(const v of line)V(v,q,dot(sub(v,path[0]),X)+dot(sub(v,path[0]),Z),v[1],hue,m);
    }
  }
}
// A round dish hung flat against a wall, its bottom toward the room. profile is [radius,
// height off the wall] from the rim inward.
function roomDish(c,profile,k,col,m=BRASS,out=Z){
  const row=v=>{const j=clamp(floor(v),0,profile.length-2),t=v-j;return [0,1].map(i=>mix(profile[j][i],profile[j+1][i],t))};
  const right=cross(Y,out),radial=u=>at(mul(right,cos(u*TAU)),Y,sin(u*TAU));
  roomSheet((u,v)=>{const [r,h]=row(v);return at(at(c,radial(u),r),out,h)},
    roomSteps(k),profile.map((_,i)=>i),(u,v)=>v?at(out,radial(u),.4):radial(u),
    (u,v)=>mul(col,.8+.2*sin(u*TAU*2+v)*sin(v*1.7)),m,.02,.012);
}
const roomSteps=(n,a=0,b=1)=>Array.from({length:n+1},(_,i)=>mix(a,b,i/n));
// The room is only ever seen from the height of someone standing in it, or in through its
// windows, its two doors and its mirror. Everything built into the room goes through here on
// its way to the solid mesh. A closed body leaves out the faces that look away from all of
// those places, and nothing is kept that the loft's own floor always hides.
const roomSight=[];
{
  const gate=(c,u,v)=>{for(const s of [-1,1])for(const h of [-1,1])roomSight.push(at(at(c,u,s),v,h))};
  for(const z of [-5.36,-.4])gate([0,1.91,z],[3.06,0,0],[0,.55,0]);
  gate([-2.3,1.89,-5.54],[.54,0,0],[0,1.08,0]);gate([...mirrorAt,mirrorZ],[.3,0,0],[0,.4,0]);
  gate([0,1.98,-.31],[.6,0,0],[0,1.16,0]);
  for(const o of windows.slice(1))gate(o.p,o.side?[0,0,o.w/2]:[o.w/2,0,0],[0,o.h/2,0]);
}
const room={
  tri:[],only:null,
  vertex(...v){
    const t=this.tri;
    if(t.push(v)<3)return;
    const [a,b,c]=[t[0][0],t[1][0],t[2][0]],low=p=>p[1]>3.645&&p[2]>-2&&p[1]<3.65+.19*(p[2]+2.01);
    if(!(this.only&&!this.only(v[1]))&&!(low(a)&&low(b)&&low(c))&&(!closedDepth||this.shows(a,b,c,v[1])))
      for(const q of t)solid.vertex(...q);
    t.length=0;
  },
  shows(a,b,c,n){
    let f=norm(cross(sub(b,a),sub(c,a)));
    if(dot(f,n)<0)f=mul(f,-1);
    if(f[1]>.95&&a[1]>2.46)return false;
    // The loft shuts out every view of its back from the front door and the windows below,
    // and the inside of the firebox shows only to someone out in the room in front of it.
    const fire=a[0]>2.16&&a[1]<1.62&&abs(a[2]+3.565)<.4,n0=fire||a[1]>3.7&&a[1]<4.65?8:roomSight.length;
    for(let i=0;i<n0;i++){
      const e=roomSight[i];
      if(f[0]*((fire?min(1.9,e[0]):e[0])-a[0])+f[1]*(e[1]-a[1])+f[2]*(e[2]-a[2])>1e-5)return true;
    }
    // The mirror and the open barred door look at the loft from farther back.
    return n0===8&&!fire&&f[2]<-.05;
  }
};
// Builds something that shows only the faces whose normal passes the test, for work set
// close against its neighbours. It draws the same numbers as the whole of it would.
function showing(test,build){const was=room.only;room.only=test;build();room.only=was}
function interior(){
  batch=room;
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
      for(const [g0,g1,y0,y1] of gaps)if(y+.1>y0&&y-.1<y1){
        // Notch the upper and lower courses right to the reveal. Taking
        // out the whole row left a strip of bare wall above the casing.
        const lo=max(y-.098,y1),hi=min(y+.098,y0);
        for(const [s,t] of [[y-.098,hi],[lo,y+.098]])if(t-s>.002)
          aside(seed,()=>showing(f=>dot(f,n)>.5||abs(f[1])>.5,()=>block(at(at(at(a,u,(g0+g1)/2),Y,(s+t)/2),n,.009),
            mul(u,g1-g0-.005),mul(Y,t-s),mul(n,.018),plank)));
        pieces=pieces.flatMap(([s,e])=>[[s,min(e,g0)],[max(s,g1),e]]).filter(([s,e])=>e-s>.03);
      }
      for(const [s,e] of pieces){
        const col=mul(plank,rnd(.6,1.25)),start=seed;
        let parts=[[s,e]];
        for(const [g0,g1,y0,y1] of holes)if(y+.1>y0&&y-.1<y1)
          parts=parts.flatMap(([p,q])=>[[p,min(q,g0)],[max(p,g1),q]]).filter(([p,q])=>q-p>.03);
        if(!parts.length){skip(2);continue}
        parts.forEach(([p,q],i)=>{
          // Its edges are shut in by the rows above and below, and its ends too, except where
          // it stops short at an opening.
          const shut=e=>e<.01||e>len-.01||abs(e-joint)<.01;
          const piece=()=>showing(f=>abs(f[1])<.5&&!(dot(f,u)<-.5&&shut(p))&&!(dot(f,u)>.5&&shut(q)),()=>block(at(at(at(a,u,(p+q)/2),Y,y),n,.009),mul(u,q-p-.005),mul(Y,.196),mul(n,.018),col));
          // The left piece of a cut board keeps the grain it had while
          // the door was shut. Only the sawn end gets fresh coordinates.
          const target=batch,cut=p-s;
          if(cut)batch={vertex(P,N,x,y,c,m){target.vertex(P,N,m===WOOD?x+cut:x,y,c,m)}};
          if(i)aside(start,piece);else piece();
          batch=target;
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
    seed=end;batch=room;
  }
  a=[R,0,F];u=[0,0,-1];
  sheathe(a,[R,0,B],[-1,0,0],[gap(4,a,u),gap(5,a,u)]);
  a=[-R,0,F];
  sheathe(a,[-R,0,B],X,[gap(6,a,u)]);
  // Corner posts, studs, wall plates and baseboards.
  const frame=mul(oak,.42);
  for(const x of [-3.215,3.215])for(const z of [-.375,-5.505])post(x,2.375,z,.13,3.15,.13,frame);
  // The two inner curtain finials seat in the uprights, leaving unbroken
  // planks between the doorway and each window reveal.
  for(const x of [-1.34,1.34])post(x,2.375,-.373,.064,3.15,.09,frame);
  for(const [z,t] of [[-1.106,.064],[-2.75,.09],[-5.064,.09]])post(3.217,2.375,z,.09,3.15,t,frame);
  for(const z of [-.95,-2.15,-3.85,-4.95])post(-3.217,2.375,z,.09,3.15,.09,frame);
  for(const x of [-1.25,1.35,2.55])post(x,2.375,-5.507,.09,3.15,.09,frame);
  box(0,3.95,-.375,6.56,.12,.13,frame);box(0,3.95,-5.505,6.56,.12,.13,frame);
  for(const d of [-1,1]){
    roomTimber(3.215*d,3.95,-2.94,.13,.12,5,frame);
    box(1.87*d,.87,-.335,2.56,.14,.025,soot);
  }
  box(-3.1,.87,-5.545,.3,.14,.025,soot);box(.8,.87,-5.545,4.9,.14,.025,soot);
  roomTimber(-3.255,.87,-2.94,.025,.14,5.2,soot);roomTimber(3.255,.87,-1.65,.025,.14,2.6,soot);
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
  aside(88073,parlourPanels);
  aside(88074,clockCabinet);
  aside(88075,loftGallery);
  aside(88076,hearthFittings);
  aside(88077,writingTable);
  aside(88078,parlourChandelier);
}

// A five-light chandelier above the writing corner. Snuffed wax,
// tarnished bronze and cut garnets only reflect the room lights.
// The easternmost arm leaves the mirror's view of the loft clear.
function parlourChandelier(){
  const stem=[-1.083,3.362,-2.7],bronze=tint(0xb78655),ink=tint(0x38231d);
  const wax=tint(0xe4c491),glass=tint(0x902038);
  const p=h=>at(stem,Y,h);
  // Collar over the truss, a wrought drop rod and the central boss.
  box(...p(.664),.062,.193,.129,steel,IRON);
  for(const d of [-1,1]){
    tube(at(p(.667),Z,.062*d),at(p(.667),Z,.076*d),.018,.011,bronze,BRASS,7,true);
  }
  roomLathe(stem,[[0,-.052],[.034,-.044],[.063,-.02],[.077,.018],[.062,.044,1],[.083,.076],[.083,.09,1],
    [.05,.108],[.02,.14],[.018,.17],[.042,.232],[.0175,.264,1],[.011,.29],[.011,.495],
    [.048,.56],[.049,.588]],12,bronze);
  const jewel=(foot,scale)=>{
    lathe(foot,[[0,-scale],[scale*.27,-scale*.279],[.13*scale,0]],6,glass,GARNET);
  };
  jewel(p(-.029),.12);
  for(let i=0;i<5;i++){
    const a=i*TAU/5+.31;
    const arm=(r,h)=>at(p(h),dir(a),r);
    const cup=arm(.34,.158);
    const scroll=[arm(.064,.023),arm(.13,.092),arm(.226,.104),arm(.314,.06),
      arm(.36,.069),arm(.367,.117),arm(.341,.154)];
    // One long S from the boss to the cup, thinning as it goes, with a leaf-spring over it.
    const bend=(line,n)=>Array.from({length:n+1},(_,j)=>{
      const f=j/n*(line.length-1),k=min(line.length-2,floor(f)),t=f-k;
      const [a,b,c,d]=[max(0,k-1),k,k+1,min(line.length-1,k+2)].map(m=>line[m]);
      return a.map((_,m)=>.5*(2*b[m]+(c[m]-a[m])*t+(2*a[m]-5*b[m]+4*c[m]-d[m])*t*t+(3*b[m]-a[m]-3*c[m]+d[m])*t*t*t));
    });
    roomPipe(bend(scroll,11),t=>.0155-.0055*t,bronze,BRASS,6);
    roomPipe(bend([arm(.031,.237),arm(.119,.133),arm(.202,.111)],3),.0075,steel,IRON,4);
    // A festoon of small brass beads between the arms. One of the
    // pendants has gone missing, leaving only the hook on its chain.
    const next=at(p(.104),dir(a+TAU/5),.226),start=scroll[2];
    const q=t=>at(lerp(start,next,t),Y,-.083*sin(t*PI));
    for(let j=0;j<8;j++){
      if(j===2||j===6)lathe(q(j/8),[[0,-.019],[.014,0],[0,.019]],6,agedGold,BRASS);
    }
    roomPipe(Array.from({length:7},(_,j)=>q(j/6)),.0042,agedGold,BRASS,3);
    const hook=q(.5);
    tube(hook,at(hook,Y,-.026),.009,.007,bronze,BRASS,5);
    if(i!==3){
      jewel(at(hook,Y,-.022),.084);
      // Each stone is crimped into the end of the hook.
      roomLathe(at(hook,Y,-.028),[[.014,0],[.015,.004],[.007,.01]],6,bronze);
    }
    roomLathe(cup,[[0,-.045],[.018,-.04],[.05,-.024],[.071,-.008],[.0765,.006,1],[.036,.008],[.042,.057]],11,bronze);
    // A curled lip with its wick just off centre and old wax
    // running over the holder.
    const height=rnd(.117,.241),top=at(cup,Y,height);
    tube(at(cup,Y,.047),top,.035,.029,wax,CLOTH,12,true);
    tube(top,add(top,[.005,.021,-.002]),.004,.002,ink,CLOTH,4);
    for(let k=0;k<3;k++){
      const edge=dir(a+k*2.083);
      tube(at(top,edge,.029),at(at(cup,Y,rnd(.027,.071)),edge,.037),.007,.004,wax,CLOTH,4);
    }
  }
}
function roomJoinery(frame){
  // The deep jambs end at the inner face of the wall. Keep the moulding
  // outside the swing of the door and inside the field of growing eyes.
  for(const d of [-1,1]){
    const x=.642*d;
    post(x,1.985,-.317,.098,2.365,.087,frame);
    post(.613*d,1.98,-.361,.016,2.281,.021,oak);
    roomTimber(x,.917,-.335,.119,.219,.103,mul(oak,.57));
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
    post(0,5.492,z,.132,2.803,.106,frame);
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

// Two folded letters and a broken seal beside the lamp. The envelope
// stays on the bare boards, between the oil reservoir and the edge of
// the table and clear of both inspectable pages.
function writingTable(){
  const linen=tint(0xb1966f),ink=tint(0x674232),gilt=tint(0xbe9457);
  const pos=[-.889,1.56,-2.937];
  const u=dir(.148),v=dir(.148+PI/2),p=(x,z,y)=>at(at(at(pos,u,x),v,z),Y,y);
  block(add(pos,[.004,.003,-.018]),mul(dir(-.13),.243),mul(dir(-.13+PI/2),.167),
    mul(Y,.006),mul(linen,.71),CLOTH);
  block(p(0,0,.009),mul(u,.23),mul(v,.14),mul(Y,.006),mul(linen,.91),CLOTH);
  // A small raised fold along each diagonal, gathered at the seal.
  for(const s of [-1,1]){
    const a=p(.114*s,-.07,.0124),b=p(0,.019,.015),c=p(.114*s,.069,.0124);
    for(const q of s>0?[a,b,c]:[a,c,b])V(q,Y,q[0],q[2],mul(linen,.68),CLOTH);
    const line=p(.112*s,-.067,.014),end=at(b,Y,.0018);
    face(line,end,at(end,v,.003),at(line,v,.003),Y,ink,CLOTH);
    tube(p(.107*s,-.07,.014),p(.107*s,.069,.014),.001,.001,gilt,BRASS,4);
  }
  const flap=[p(-.114,-.07,.013),p(0,.023,.017),p(.114,-.07,.013)];
  for(const q of flap)V(q,Y,q[0],q[2],linen,CLOTH);
  const center=p(0,.012,.014),wax=tint(0x8e1223);
  const stamp=(ang,r,h)=>at(at(center,dir(ang),r),Y,h);
  for(let i=0;i<16;i++){
    const a=TAU*i/16,b=TAU*(i+1)/16;
    const r=t=>.021+.003*cos(t*7)+.001*sin(t*2);
    face(stamp(a,r(a),0),stamp(b,r(b),0),stamp(b,.015,.006),stamp(a,.015,.006),
      norm(dir(a+.196,1)),wax,GARNET);
  }
  // Wax rises in a little lip where the seal went in.
  roomLathe(center,[[.015,.006],[.0145,.008],[.013,.008],[.012,.006,1],[0,.006]],16,wax,GARNET);
  skip(2);
  for(let j=0;j<5;j++){
    const a=TAU*j/5;
    carvedLeaf(at(center,Y,.006),stamp(a,.012,.006),mul(dir(a+PI/2),.0038),.0015,
      Y,mul(wax,.47),GARNET);
  }
  for(const [x,z,r] of [[.042,.084,.006],[.073,.093,.004],[-.092,.115,.008]]){
    tube(p(x,z,-.001),p(x,z,.003),r,r*.69,wax,GARNET,7,true);
    skip(13);
  }
  // The little stamp stands behind the packet. The ebonised handle
  // flares at the foot and has a short fluted brass ferrule.
  const seal=[-.947,1.56,-3.145];
  lathe(seal,[[0,0],[.023,0],[.024,.012],[.019,.023],[.01,.027],[.012,.049],
    [.017,.052],[.014,.059]],10,gilt,BRASS);
  lathe(seal,[[.012,.057],[.017,.071],[.025,.105],[.021,.119],[0,.128]],9,tar,WOOD);
  tube(at(seal,Y,.076),at(seal,Y,.081),.019,.019,gilt,BRASS,10);
  // Raised seams on the visible ends of the tabletop. Keep this strip
  // below the projecting pages.
  for(const d of [-1,1]){
    const x=-.35+.699*d;
    beam([x,1.531,-3.617],[x,1.531,-2.682],.016,.008,mul(trim,.65));
    for(const z of [-3.574,-2.726]){
      roomTimber(x,1.527,z,.013,.044,.093,mul(oak,.64));
      for(const dz of [-.025,.025]){
        const a=[x+.006*d,1.53,z+dz];
        tube(a,at(a,X,.007*d),.007,.005,gilt,BRASS,6,true);
      }
    }
  }
  // A drop handle on each drawer. Their outline follows the low
  // points in the bowed apron. The narrow middle panel carries a lock.
  const front=(w,y,z=-2.715)=>[-.35+w,y,z];
  for(const side of [-1,1]){
    const w=side*.321;
    box(-.35+w,1.463,-2.722,.444,.083,.016,tint(0x4f2622));
    for(const d of [-1,1]){
      box(-.35+w,1.463+.036*d,-2.712,.433,.008,.013,oak);
      const a=front(w+.077*d,1.453);
      tube(a,at(a,Z,.021),.028,.017,gilt,BRASS,8,true);
    }
    const handle=[];
    for(let j=0;j<=12;j++){
      const a=j*PI/12;
      handle.push(front(w+.077*cos(a),1.451-.061*sin(a),-2.701+.018*sin(a)));
    }
    roomPipe(handle,t=>.005+.005*sin(PI*t)**6,gilt,BRASS,6);
    skip(24); // twelve short pieces of wire
  }
  box(-.35,1.455,-2.718,.078,.095,.019,gilt,BRASS);
  tube(front(0,1.468),front(0,1.468,-2.705),.013,.012,tar,IRON,10,true);
  const key=(s,y,w)=>front(s*w,y,-2.706);
  face(key(-1,1.467,.003),key(1,1.467,.003),key(1,1.432,.009),key(-1,1.432,.009),Z,tar,IRON);
  for(const d of [-1,1])for(const s of [-1,1])
    roomBoss(front(.029*d,1.455+.037*s,-2.7085),mul(X,.004),mul(Y,.004),mul(Z,.003),agedGold,BRASS,6,1);
  skip(8); // the slot and the three strips now turned into the cup
}
// A floor over the front of the room at y = 3.65, on joists, a header beam and two posts,
// with a leaning ladder, crates, a bedroll and a small lantern by the attic window.
// The ladder and its return handles share one rake, tangent to the
// outside edge of the loft instead of running through the header.
const ladderAt=(x,y)=>[x,y,-2.75+(y-.8)*.238];
function loft(frame){
  beam([-3.28,3.49,-1.95],[3.28,3.49,-1.95],.22,.16,frame);
  box(0,3.49,-.42,6.56,.16,.1,frame);
  for(const x of [-1.7,1.7])post(x,2.09,-1.95,.14,2.58,.14,frame);
  for(let i=0;i<11;i++)roomTimber(-3.1+.62*i,3.52,-1.18,.07,.16,1.44,frame);
  showing(n=>n[1]<.5,()=>{
    for(let i=0;i<33;i++){
      const x=-3.18+i*.199;
      block([x,3.625,-1.165],[0,0,1.69+rnd(-.03,.03)],[.195,0,0],[0,.05,0],mul(oak,rnd(.3,.58)));
    }
  });
  // The ladder leans on the loft's edge.
  const lean=ladderAt;
  for(const x of [-2.55,-2.05])beam(lean(x,.8),lean(x,4.5),.07,.05,mul(oak,.55));
  for(let y=1.1;y<4.4;y+=.3)beam(lean(-2.55,y),lean(-2.05,y),.04,.04,mul(oak,rnd(.45,.7)));
  aside(8431,()=>loftFittings(lean));
  aside(8433,()=>{
    // The rungs are tenoned right through the stiles and wedged.
    for(let y=1.1;y<4.4;y+=.3)for(const [x,d] of [[-2.55,-1],[-2.05,1]]){
      const a=lean(x+d*.022,y),b=lean(x+d*.041,y);
      beam(a,b,.03,.03,mul(oak,rnd(.6,.85)));
      beam(at(a,X,.004*d),at(b,X,.0025*d),.034,.006,tar);
    }
  });
  aside(8434,spinningWheel);
  skip(2); // A trunk stood here, too far back to be seen from anywhere.
  box(2.75,3.825,-1.5,.45,.35,.4,mul(oak,.42));
  skip(2);
  tube([-1.6,3.78,-1.05],[-.5,3.78,-1.12],.13,.13,tint(0x4a3a2e),CLOTH,9,true);
  aside(53835,()=>{
    const leather=tint(0x4a2820);
    for(const d of [-1,1]){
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
  aside(12154,()=>{
    lathe(at(l,Y,-.212),[[.077,0],[.078,.007],[.067,.015]],10,agedGold,BRASS);
    tube(at(l,Y,-.173),at(l,Y,-.046),.031,.015,tar,IRON,7);
  });
  for(const [y,r,h] of [[-.2,.07,.03],[.07,.08,.02],[.09,.03,.05]])
    tube(add(l,[0,y,0]),add(l,[0,y+h,0]),r,r*.8,steel,IRON,10,true);
  for(let i=0;i<4;i++){const d=dir(i*TAU/4+.4);tube(at(add(l,[0,-.17,0]),d,.06),at(add(l,[0,.07,0]),d,.06),.006,.006,steel,IRON,4)}
  lump(l,[.045,.075,.045],[5.5,2.3,.6],GLOW,9,6,0);
}
// A spinning wheel left by the attic window, clear of the middle of the loft. From the room
// below, only the rim and spokes show over the edge.
function spinningWheel(){
  const wood=tint(0x6b4730),pale=tint(0x8f6a45),c=[.605,4.405,-.86],r=.262,z=c[2];
  roomPipe(Array.from({length:29},(_,i)=>[c[0]+r*cos(i/28*TAU),c[1]+r*sin(i/28*TAU),z]),.0165,wood,WOOD,5);
  for(let i=0;i<10;i++){
    const d=[cos(i/10*TAU+.2),sin(i/10*TAU+.2),0];
    roomPipe([.03,.075,.14,r-.008].map(h=>at(c,d,h)),t=>[.006,.0105,.0095,.005][Math.round(t*3)],pale,WOOD,3);
  }
  tube(at(c,Z,-.03),at(c,Z,.03),.036,.036,wood,WOOD,12,true);
  tube(at(c,Z,-.085),at(c,Z,.085),.009,.009,steel,IRON,6,true);
  // The bench slopes down to the treadle end on three splayed legs.
  const bench=x=>4.045-.13*(x-.45),post=(x,zz,y0,y1,q=.017)=>roomPipe([0,.25,.5,.75,1].map(t=>[x,mix(y0,y1,t),zz]),t=>q*[1,.7,1.15,.7,.9][Math.round(t*4)],wood,WOOD,5);
  beam([.33,bench(.33),z],[1.26,bench(1.26),z],.034,.15,wood);
  for(const d of [-1,1])post(c[0],z+d*.066,bench(c[0])+.01,c[1]+.035);
  for(const [x,d] of [[.4,0],[1.16,-1],[1.16,1]])roomPipe([[x,bench(x)-.01,z+d*.05],[x+(x<1?-.02:.03),3.85,z+d*.085],[x+(x<1?-.05:.07),3.651,z+d*.13]],t=>.019-.006*t,wood,WOOD,5);
  // The flyer, with a little grey wool still on the bobbin and its drive band hanging slack.
  const f=[1.13,4.17,z];
  for(const d of [-1,1])post(f[0],z+d*.072,bench(f[0])+.01,f[1]+.05,.013);
  tube(at(f,Z,-.11),at(f,Z,.09),.005,.005,steel,IRON,5,true);
  roomPipe([-.045,-.04,-.02,.01,.035,.042].map(d=>at(f,Z,d)),t=>[.026,.021,.031,.034,.024,.026][Math.round(t*5)],tint(0x84796a),CLOTH,9,true);
  // Start and end on the common tangents of the rim and bobbin.
  const axis=norm(sub(f,c)),slope=(r+.012-.026)/hypot(...sub(f,c));
  for(const d of [-1,1]){
    const side=at(mul(axis,slope),cross(Z,axis),d*sqrt(1-slope*slope));
    const a=at(c,side,r+.012),b=at(f,side,.026);
    roomPipe(roomSteps(5).map(t=>at(lerp(a,b,t),Y,-.018*sin(PI*t))),.0024,tint(0x9d8a68),CLOTH,3);
  }
}
// Sweep a curved timber as a single cut, keeping the grain unbroken
// round the bend. Separate straight beams overlapped at every join.
function carvedBend(n,length,w,h,paint,position){
  const s=rnd(0,8),t=rnd(0,8),lip=min(.007,h*.29);
  skip((n-1)*2);
  closedDepth++;
  wornBoard(length,s,t,roomSteps(n).slice(1),f=>{
    const at=(x,y,k)=>[position(f,x,y),x,y,mul(paint,k)];
    return [at(-w,-h,.73),at(w,-h,.73),at(w,h-lip,1),
      at(w-lip,h,1.17),at(-w+lip,h,1.17),at(-w,h-lip,1)];
  });
  closedDepth--;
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
        tube(lean(x,h),lean(x,h+.0125),.047,.047,tint(0x9b7850),CLOTH,6);
      }
    }
    beam(lean(x,4.39),lean(x,4.516),.079,.063,bronze,BRASS);
    aside(49785,()=>{
      // The iron shoe hooks over the floor edge. Its tongue bolts to
      // the top of the nearest plank, clear of the upper handhold.
      const q=lean(x,3.64);
      beam(at(q,Z,.015),[x,3.64,-2.012],.039,.043,steel,IRON);
      beam([x,3.622,-2.026],[x,3.664,-2.026],.018,.046,steel,IRON);
      beam([x,3.657,-2.034],[x,3.657,-1.91],.016,.048,steel,IRON);
      tube([x,3.661,-1.935],[x,3.676,-1.935],.013,.009,bronze,BRASS,6,true);
    });
  }
  for(const d of [-1,1]){
    // Deep-set braces stay on the window side of the loft. Bats hang
    // on the opposite edge of the beam, clear of the curved brackets.
    const x=d*1.7,pt=(y,z)=>[x,y,z];
    roomTimber(x,3.374,-1.145,.113,.124,1.562,wood);
    const bend=(t,u,v)=>{
      const a=t*PI/2,r=.599+v;
      return [x+u,2.744+r*sin(a),-1.288-r*cos(a)];
    };
    carvedBend(8,.599*PI/2,.054,.0405,wood,bend);
    roomPipe(roomSteps(8).map(t=>bend(t,0,-.056)),.034,bronze,BRASS,6);
    beam(pt(2.892,-1.901),pt(3.36,-1.441),.063,.049,wood,WOOD,X);
    for(const y of [1.07,2.665,3.115]){
      box(x,y,-1.95,.164,.036,.164,wood);
      tube(pt(y,-2.027),pt(y,-2.045),.018,.012,bronze,BRASS,7,true);
    }
    // A forged peg, with the back plate bolted to the post.
    box(x,2.594,-2.027,.068,.098,.014,steel,IRON);
    roomPipe([pt(2.6,-2.03),pt(2.555,-2.102),pt(2.561,-2.141),pt(2.611,-2.153)],.011,bronze,BRASS,6);
    lump(pt(2.609,-2.153),[.016,.019,.016],agedGold,BRASS,7,4,0);
  }
  hangingVelvet();
  // A little bunch of dried roses hanging upside down opposite the
  // cloak. Let the heads fall apart at different heights.
  const neck=[1.7,2.523,-2.123],leaf=tint(0x58603d);
  wire([[1.7,2.556,-2.125],neck],.005,agedGold,BRASS,5);
  for(let j=0;j<5;j++){
    const d=dir(j*TAU/5),s=cross(Y,d),p=(x,y)=>at(at(neck,d,x),Y,y);
    const tip=p(.079,rnd(-.354,-.225)),stem=p(-.019,rnd(.052,.106));
    tube(stem,tip,.005,.003,mul(leaf,.58),BARK,5);
    for(const k of [-1,1]){
      const a=lerp(stem,tip,.44+.15*k),end=add(at(at(a,s,.062*k),Y,-.089),mul(d,.029));
      const path=[a,at(lerp(a,end,.36),Y,.021),at(lerp(a,end,.7),Y,.018),end];
      roomLeaf(path,[0,.014,.022,0],norm(cross(d,sub(end,a))),.005,leaf,CLOTH);
    }
    // A green calyx gathers all three loose whorls to the stem.
    const r=rnd(.033,.051);
    roomLathe(tip,[[.10,-.49],[.18,-.12],[.21,.03],[.05,.24]]
      .map(([w,h])=>[r*w,r*h]),6,leaf,CLOTH);
    for(let j=0;j<6;j++){
      const e=dir(j*PI/3),bud=(w,h)=>at(at(tip,e,w*r),Y,h*r);
      roomLeaf([bud(.11,.14),bud(.23,.03),bud(.38,-.1),bud(.52,-.29)],
        [0,.065*r,.048*r,0],norm(add(Y,e)),.027*r,leaf,CLOTH);
    }
    driedRose(tip,r,-1);
  }
  tube(at(neck,Y,-.018),at(neck,Y,.014),.021,.019,agedGold,BRASS,8);
}
// A travelling cloak of wine velvet, gathered over the peg with a short cape at the shoulders.
// The folds run all the way round it and open toward the hem. Its back lies against the post.
function hangingVelvet(){
  const braid=tint(0xb7894d),velvet=tint(0x64172a),peak=2.569;
  const drape=(folds,long,wide,deep,lift,turn)=>{
    const ridge=(a,t)=>{
      const b=folds*a+turn+.75*sin(2*a+turn*2)+t*.55*sin(a*3+1),c=.5+.5*cos(b);
      return mix(c,sqrt(c+.02),.55);
    };
    const p=(u,t)=>{
      const a=u*TAU,open=1-(1-min(1,t/.34))**2;
      const fold=smooth(-.5,.2,cos(a))*(.07+deep*t)*(1-ridge(a,t));
      const r=mix(.013,1,open)*(.79+.21*t)*(1-fold*open);
      const x=wide*r*sin(a),z=-2.093-(.068+lift)*r*cos(a);
      // Soft where it meets the post, so the folds behind are pressed flat.
      return [-1.7+x,peak+lift*.35-t*(long+.02*sin(a*2+turn)-.007*ridge(a,t)*t),z>-2.05?-2.05+.023*(1-exp(-(z+2.05)/.023)):z];
    };
    return {p,shade:(u,t)=>.42+.62*ridge(u*TAU,t)*(.4+.6*smooth(0,.2,t))};
  };
  const skirt=drape(9,1.3,.176,.3,0,.4),cape=drape(7,.5,.165,.15,.011,2.1);
  const out=u=>[sin(u*TAU),.05,-cos(u*TAU)];
  // Every fold on the side toward the room is cut fine enough to hang in a curve. The back,
  // which lies flat against the post, makes do with a few wide strips.
  const round=n=>[...roomSteps(n,-.3,.3),.37,.45,.55,.63,.7];
  const hang=(g,rows,around,gold)=>roomSheet(g.p,round(around),rows,out,
    (u,t,i,j)=>gold.includes(j)?mul(braid,.55+.5*g.shade(u,t)):mul(velvet,g.shade(u,t)),CLOTH,1.1,1.3);
  hang(skirt,[.27,.5,.84,.933,.941,.958,.966,1],43,[4,6]);
  hang(cape,[0,.035,.085,.15,.24,.36,.891,.902,.93,.97,1],34,[7,9]);
  // A loop of the fabric slips back over the top of the peg.
  for(let i=0;i<8;i++){
    const pt=(d,j)=>[-1.7+.011*d,2.563+.018*sin(PI*j/8),-2.126+.026*cos(PI*j/8)];
    face(pt(-1,i),pt(1,i),pt(1,i+1),pt(-1,i+1),[0,sin(PI*(i+.5)/8),cos(PI*(i+.5)/8)],velvet,CLOTH);
  }
  // A small rosette clasp, pitched with the fabric at the shoulder.
  const q=cape.p(.012,.165),rise=sub(cape.p(.012,.16),cape.p(.012,.17));
  const n=norm(cross(rise,sub(cape.p(.013,.165),cape.p(.011,.165))));
  const u=norm(cross(n,Y)),v=cross(u,n);
  const c=at(q,n,.003);
  roomPipe([at(q,n,-.006),c],.02,mul(agedGold,.62),BRASS,14);
  roomBoss(c,mul(u,.02),mul(v,.02),mul(n,.005),mul(agedGold,.68),BRASS,14);
  for(let i=0;i<7;i++){
    const a=i*TAU/7,d=add(mul(u,sin(a)),mul(v,cos(a)));
    carvedLeaf(at(at(c,n,.004),d,.008),at(at(c,n,.0007),d,.019),
      mul(cross(n,d),.0038),.003,n,agedGold);
  }
  roomBoss(at(c,n,.004),mul(u,.008),mul(v,.008),mul(n,.006),claret,GARNET,10);
  // A pair of weighted ends pulls the cords straight.
  for(const [x,l] of [[-.006,.085],[.007,.062]]){
    const cord=[at(c,u,x),...[.26,.6,1].map(t=>{
      const y=q[1]-t*l;
      return [q[0]+x*(.9+t),y,min(c[2],cape.p(.012,(peak-y)/.5)[2])-.006];
    })];
    roomPipe(cord,.0023,mul(braid,.8),CLOTH,5);
    roomLathe(cord[3],[[0,-.015],[.006,-.014],[.004,-.006],[.003,0]],6,mul(braid,.76),CLOTH);
    roomLathe(cord[3],[[.003,0],[.0054,.003],[.005,.006],[.002,.009]],6,agedGold);
  }
}
// The fire. Its light sits in the middle of the firebox at hearthPos and shines out only
// through the opening, so everything in here stops short of the faces that bound it.
function fireplace(cz){
  const p=(x,y,z)=>[x,y,cz+z],sootBlack=tint(0x15110f),brick=tint(0x54301f),iron=tint(0x2a2522),plateIron=tint(0x15100e);
  // Firebrick over the rough cheeks and back, black where the smoke climbs and burnt clean
  // low down toward the room.
  const lining=(o,u,n,len,smoke,hidden)=>{
    face(at(o,n,.004),at(at(o,u,len),n,.004),at(at(at(o,u,len),n,.004),Y,.755),at(at(o,n,.004),Y,.755),n,mul(sootBlack,.8),ROCK,len,.755);
    for(let j=0;j<10;j++){
      const y0=j*.0752+.004,y1=min(.752,y0+.069);
      for(let s=j%2?-.11:0;s<len-.02;s+=.22){
        const s0=max(0,s)+.003,s1=min(len,s+.22)-.003,mid=(s0+s1)/2,h=rnd(.013,.019);
        if(s1-s0<.02||hidden&&hidden(mid,(y0+y1)/2))continue;
        const q=(a,b,d)=>at(at(at(o,u,a),Y,b),n,d),e=.0055;
        const burnt=clamp(smoke(mid,(y0+y1)/2)+rnd(-.16,.16)),col=mul(lerp(brick,sootBlack,burnt),rnd(.75,1.2));
        const A=[q(s0,y0,.004),q(s1,y0,.004),q(s1,y1,.004),q(s0,y1,.004)];
        const B=[q(s0+e,y0+e,h),q(s1-e,y0+e,h),q(s1-e,y1-e,h),q(s0+e,y1-e,h)];
        face(...B,n,col,ROCK,s1-s0,.07,rnd(0,5),rnd(0,5));
        // Worn arrises, but none underneath, and none at the ends up where all is soot.
        for(const i of j<6?[1,2,3]:[2]){
          const k=(i+1)%4,m=norm(cross(sub(A[k],A[i]),sub(B[i],A[i])));
          face(A[i],A[k],B[k],B[i],dot(m,n)<0?mul(m,-1):m,mul(col,.8),ROCK,.1,.02);
        }
      }
    }
  };
  for(const d of [-1,1])lining(p(2.268,.862,d*.3835),X,mul(Z,-d),.674,(x,y)=>smooth(.05,.5,y+x*.62));
  lining(p(2.9435,.862,-.383),Z,mul(X,-1),.766,(z,y)=>.55+y,(z,y)=>abs(z-.383)<.2&&y<.46);
  // The cast fireback: a round-headed plate with a beaded rim and a palmette.
  const plate=(z,y,h)=>p(2.924-h,y,z),head=t=>[.255*cos(t),1.3+.17*sin(t)];
  const outline=[[-.255,.9],...Array.from({length:13},(_,i)=>head(PI-i*PI/12)),[.255,.9]];
  for(let i=1;i<outline.length;i++){
    const [a,b]=[outline[i-1],outline[i]];
    if(i>1&&i<outline.length-1)for(const [z,y] of [[0,1.3],b,a])V(plate(z,y,0),mul(X,-1),z,y,plateIron,IRON);
    face(plate(...a,0),plate(...b,0),p(2.945,b[1],b[0]),p(2.945,a[1],a[0]),[0,abs(b[1]-a[1])>.1?0:1,Math.sign(a[0]+b[0])*.7||.1],plateIron,IRON,.1,.02);
  }
  face(plate(-.255,.9,0),plate(.255,.9,0),plate(.255,1.3,0),plate(-.255,1.3,0),mul(X,-1),plateIron,IRON,.51,.4);
  roomPipe(outline.map(([z,y])=>plate(z*.93,y>1.3?1.3+(y-1.3)*.9:y,.004)),.0085,plateIron,IRON,5);
  for(let i=-3;i<=3;i++){
    const a=i*.36,l=.2-.018*abs(i),path=[];
    for(let j=0;j<=4;j++){const t=j/4;path.push(plate(sin(a*(.55+.6*t))*l*t+i*.006,1.1+cos(a*(.55+.6*t))*l*t,.006))}
    roomPipe(path,t=>.006+.012*sin(PI*min(1,t*1.12))*(t>.88?.4:1),plateIron,IRON,4);
  }
  roomBoss(plate(0,1.085,0),[0,0,.036],[0,.024,0],[-.02,0,0],plateIron,IRON,10,2);
  // An iron band inside the mouth, where the facing stones meet the brick.
  const mouth=[[-.372,.862],[-.372,1.473],...Array.from({length:12},(_,i)=>{const a=PI-(i+.5)*PI/12;return [.372*cos(a),1.475+.131*sin(a)]}),[.372,1.473],[.372,.862]];
  for(let i=1;i<mouth.length;i++){
    const [a,b]=[mouth[i-1],mouth[i]],q=([z,y],x,k=1)=>p(x,1.24+(y-1.24)*(k===1?1:1+(k-1)*.9),z*k);
    const n=norm([0,1.24-(a[1]+b[1])/2,-(a[0]+b[0])/2*(i===1||i===mouth.length-1?9:1)]);
    face(q(a,2.226),q(b,2.226),q(b,2.279),q(a,2.279),n,plateIron,IRON,.05,.05);
    face(q(a,2.226),q(b,2.226),q(b,2.226,1.026),q(a,2.226,1.026),mul(X,-1),mul(plateIron,1.6),IRON,.05,.01);
  }
  // Fire dogs: a turned standard on splayed feet, with a billet bar running back over the ash.
  for(const d of [-1,1]){
    const z=d*.262,foot=p(2.196,.86,z);
    beam(p(2.19,.957,z),p(2.86,.957,z),.016,.015,mul(plateIron,.5),IRON);
    beam(p(2.85,.89,z),p(2.85,.949,z),.015,.015,mul(plateIron,.5),IRON);
    for(const e of [-1,1])roomPipe([[0,.075],[.022,.07],[.044,.045],[.06,.012],[.074,.008]].map(([r,h])=>add(foot,[-.3*r,h,e*r])),t=>.011-.003*t,iron,IRON,5);
    roomLathe(foot,[[.013,.045],[.017,.075],[.012,.096],[.0215,.106],[.0215,.114,1],[.0115,.122],[.0105,.19],[.018,.202],[.018,.211,1],[.009,.219],[.0225,.2345]],9,iron,IRON,1,.5);
    roomLathe(foot,[[.0225,.2345],[.0294,.254],[.0255,.273],[.0085,.2845,1],[.0105,.293],[0,.303]],11,tint(0x93622f));
  }
  fireBed(p);
  // Seat the rough bark on the two dogs. The broken ends rest in the
  // coals, and the upper billet clears the kettle by a centimetre.
  fireLog(p(2.782,1.021,-.33),p(2.77,1.018,.318),.0615,.055,.2);
  fireLog(p(2.372,1.053,-.352),p(2.425,.938,-.05),.05,.043,.75,1);
  fireLog(p(2.392,1.038,.334),p(2.446,.938,.03),.046,.041,.7,1);
  fireLog(p(2.456,1.066,.236),p(2.745,1.1025,-.232),.043,.038,.55);
  // The crane swings on its post in the left cheek. The kettle hangs from its trammel, high
  // enough for the flames to reach under it.
  const black=tint(0x241f1c);
  roomPipe([p(2.33,.89,-.335),p(2.33,1.562,-.335)],.012,black,IRON,8);
  roomPipe([p(2.33,1.52,-.335),p(2.48,1.521,-.13),p(2.6,1.52,.035),p(2.628,1.523,.072),p(2.632,1.535,.077)],.0085,black,IRON,7);
  const k=p(2.615,1.128,.062);
  roomPipe([[0,.402],[.004,.35],[0,.302],[.004,.289],[.016,.286],[.022,.296],[.015,.307]].map(([x,y])=>add(k,[x*.6,y,x])),.0048,black,IRON,6);
  // Its underside is lit by nothing but the coals: dull red where it hangs lowest, gone to
  // plain soot by the time it is as wide as it gets.
  roomLathe(k,[[0,.002],[.05,0],[.085,.013],[.101,.035],[.11,.066]],18,h=>mul([.7,.1,.012],max(0,1-h/.066)**2),GLOW);
  roomLathe(k,[[.11,.066],[.1085,.098],[.0965,.132],[.078,.157],[.0665,.166,1],[.071,.173,1],
    [.066,.175],[.04,.186],[.014,.191,1],[.0135,.204],[0,.215]],18,mul(black,2.2),IRON,1,.8);
  roomPipe(Array.from({length:11},(_,i)=>{const a=PI*i/10;return add(k,[0,.128+.165*sin(a),.108*cos(a)])}),.0045,black,IRON,5);
  // Riveted ears carry the bail beyond the curved sides of the kettle.
  aside(28311,()=>{
    for(const d of [-1,1]){
      const pin=add(k,[0,.128,d*.108]);
      tube(at(pin,Z,-d*.019),pin,.014,.01,black,IRON,7,true);
      tube(at(pin,X,.009),at(pin,X,-.013),.006,.008,tint(0xa17b54),BRASS,7,true);
    }
  });
  roomPipe([add(k,[-.02,.065,-.088]),add(k,[-.03,.075,-.122]),add(k,[-.037,.105,-.148]),add(k,[-.041,.14,-.162]),add(k,[-.044,.154,-.176])],t=>.026-.013*t,black,IRON,8);
}
// A split log: bark at the ends where it has not caught, cracked char between, and pale ash
// along the top. open makes the far end the glowing, burnt-through one.
function fireLog(a,b,ra,rb,char,open=0){
  const axis=sub(b,a),L=hypot(...axis),d=norm(axis),x=norm(cross(d,Y)),y=cross(x,d),K=11,N=7,f=[rnd(0,6),rnd(0,6),rnd(0,6)];
  const bark=mul(tint(0x4d3b2e),rnd(.8,1.1)),coal=tint(0x1d1613),ash=tint(0x6e6660);
  const spot=(i,j)=>{
    const t=i/N,q=j/K*TAU,s=smooth(open?.35:.72,1,open?t:abs(2*t-1));
    let r=mix(ra,rb,t)*(1+.05*sin(3*q+f[0]+4*t)+.035*sin(5*q+f[1]-9*t)+.028*sin(17*t+2*q+f[2]));
    if(open)r*=1-.42*s*s-.09*s*sin(4*q+f[1]);else r*=1-.05*s;
    const lift=open?0:.006*sin(t*5+f[1]);
    return add(at(at(a,d,t*L+(i===N&&open?.012*sin(3*q+f[2]):0)),Y,lift),add(mul(x,r*cos(q)),mul(y,r*sin(q))));
  };
  const point=(i,j)=>{
    const p=spot(i,j),n=norm(cross(sub(spot(min(N,i+1),j),spot(max(0,i-1),j)),sub(spot(i,j+1),spot(i,j-1))));
    return [p,n];
  };
  // Material goes by whole facets: how far along, and whether the flames got round to it.
  const burnt=(i,j)=>{const t=(i-.5)/N,q=(j+.5)/K*TAU;return (open?t:1-abs(2*t-1))+.16*sin(2*q+f[0])+.1*sin(9*t+f[2])>1-char-.1};
  const s=rnd(0,7),w=rnd(0,7);
  // Nobody ever stands low enough to see the underside.
  showing(n=>n[1]>-.55,()=>{for(let i=1;i<=N;i++)for(let j=0;j<K;j++){
    const hot=burnt(i,j),m=hot?EMBER:BARK;
    for(const [e,k] of [[i,j+1],[i-1,j],[i,j],[i-1,j+1],[i-1,j],[i,j+1]]){
      const [p,n]=point(e,k),up=hot?.7*smooth(.45,.98,n[1]):0;
      // Live wood cracks both ways, so its pattern is laid askew and closer than the bark's.
      const l=s+e/N*L,o=w+k/K*TAU*ra;
      V(p,n,hot?l*1.9+o*1.7:l,hot?o*3.1-l*1.6:o,lerp(hot?coal:bark,ash,up),m);
    }
  }});
  // The two ends: a sawn face gone black, or a hollow of live coal.
  for(const [i,g] of [[0,-1],[N,1]]){
    const lit=open&&g>0,c=at(at(a,d,g>0?L:0),d,lit?-.014:0),n=mul(d,g);
    for(let j=0;j<K;j++){
      const [q,r]=g<0?[spot(i,j),spot(i,j+1)]:[spot(i,j+1),spot(i,j)];
      const put=(p,hue,u,v)=>V(p,n,u,v,hue,lit?GLOW:END_GRAIN);
      const col=lit?[1.5,.32,.04]:tint(0x3a2c22);
      const o=(p,k)=>[dot(sub(p,c),x)*k,dot(sub(p,c),y)*k];
      put(c,lit?[3.4,1.1,.2]:col,0,0);put(q,lit?mul(col,.45):mul(col,.4),...o(q,1));put(r,lit?mul(col,.45):mul(col,.4),...o(r,1));
    }
  }
}
// What lies under the logs: a drift of ash over the firebox floor, spilling a little past the
// dogs, and a heap of coals, brightest where they lie deepest.
function fireBed(p){
  // Raked ash lies in soft uneven drifts, and banks up against the brick without a crease.
  const drift=(x,z)=>.5+.27*sin(x*19+z*8+1.3*sin(z*13))+.2*sin(z*27-x*15+1.1*sin(x*21))+.12*sin(x*47+z*39)+.07*sin(z*83-x*61);
  const heap=(x,z)=>exp(-(((x-2.6)/.2)**2+(z/.235)**2)*1.15);
  const ash=(u,v)=>{
    const x=mix(2.205,2.945,u),z=mix(-.379,.379,v),lip=smooth(0,.16,u+.03*sin(z*31));
    return p(x,.8565+lip*(.018+.021*clamp(drift(x,z)))+.024*heap(x,z)+.03*max(0,2*u-1)**2.2+.024*abs(2*v-1)**3.5,z);
  };
  roomSheet(ash,roomSteps(11),roomSteps(13),Y,(u,v)=>{
    const x=mix(2.205,2.945,u),z=mix(-.379,.379,v),k=clamp(drift(x,z)*1.5-.3);
    // Pale on the crests, black in the hollows, and warmed where the coals lie against it.
    return add(mul(lerp(tint(0x120f0e),tint(0x4a433e),k*k),1-.45*abs(2*v-1)**2),mul([.05,.011,.002],heap(x,z)));
  },CLOTH,.7,.7);
  const mound=(x,z)=>.873+.07*heap(x,z)+.007*sin(x*71+z*13)*sin(z*67-x*29);
  const warm=(x,z)=>{
    const k=clamp((heap(x,z)-.42)*1.9)*(.35+.65*smooth(-.6,.75,sin(x*47+z*21)+.7*sin(z*53-x*31)));
    return lerp([.05,.007,.002],[3.1,.86,.12],k*k);
  };
  roomSheet((u,v)=>{const a=v*TAU,r=u*(1+.1*sin(3*a+1)+.06*sin(5*a)),x=2.6+.2*r*cos(a),z=.235*r*sin(a);return p(x,mound(x,z),z)},
    roomSteps(5,.02,1),roomSteps(16),Y,(u,v)=>{const a=v*TAU,r=u*(1+.1*sin(3*a+1)+.06*sin(5*a));return warm(2.6+.2*r*cos(a),.235*r*sin(a))},GLOW);
  // Lumps of charcoal over the heap and down its sides, a few of them alight.
  for(let i=0;i<30;i++){
    const a=rnd(0,TAU),r=sqrt(rnd(.02,1.35)),x=2.6+.2*r*cos(a),z=.235*r*sin(a),q=rnd(.011,.023)*(r>.9?.75:1);
    if(x<2.245||abs(z)>.35)continue;
    const live=rnd()<.34&&r<.85,at0=p(x,max(mound(x,z),.883)+q*.26,z);
    showing(n=>n[1]>-.2,()=>lump(at0,[q*rnd(.8,1.3),q*rnd(.6,.9),q*rnd(.8,1.3)],live?[1.5,.3,.035]:mul(tint(0x2a211c),rnd(.5,1.5)),live?GLOW:EMBER,5,3,.24));
  }
}
// What hangs and stands on either side of the chimney: a rail of copper over the woodbox, and
// on the other side a peeled willow basket of kindling, set forward to where the lamp still
// reaches past the stones. Both keep inside the strip the hearth already closes to walking.
// The broom leans on the wall in the corner behind, past the post, where the lamplight comes
// round the chimney and no eye opens in the boards.
function hearthSides(){
  const copper=tint(0xb06237),iron=tint(0x7d7064),wall=-2.938,y=1.985,rz=wall+.036;
  roomPipe([[2.4,y,wall-.012],[2.402,y,rz-.012],[2.414,y,rz],[3.05,y,rz],[3.062,y,rz-.012],[3.064,y,wall-.012]],.0075,iron,IRON,5);
  for(const x of [2.402,3.062])roomBoss([x,y,wall],[.021,0,0],[0,.028,0],[0,0,.008],iron,IRON,8,1);
  const hung=(x,len,w,col)=>{
    // An S hook over the rail, then the strap handle with its eye.
    roomPipe([[-.004,.006],[.006,.0135],[.0125,.004],[.0045,-.036],[.012,-.044],[.02,-.034]].map(([z,h])=>[x,y+h,rz+z]),.0032,iron,IRON,3);
    const top=[x,y-.04,rz+.004],end=[x+.004,y-.04-len,rz-.004];
    beam(at(top,Y,.012),end,w,.005,col,BRASS,Z,PI/2);
    return end;
  };
  // Hung by the handle with the bottom outward: a rolled rim, sloping sides and a flat base.
  let e=hung(2.545,.17,.024,iron);
  roomDish([e[0],e[1]-.115,wall+.004],[[.131,.003],[.133,.01],[.127,.0145],[.112,.043],[.104,.049],[.092,.0465],[.001,.0465]],20,copper);
  for(const d of [-1,1])tube([e[0],e[1]+.02+d*.012,wall+.03],[e[0],e[1]+.02+d*.012,wall+.04],.005,.003,copper,BRASS,6,true);
  e=hung(2.762,.25,.013,copper);
  roomDish([e[0],e[1]-.034,wall+.012],[[.044,.0],[.043,.01],[.034,.029],[.018,.04],[.001,.0435]],10,copper);
  e=hung(2.945,.13,.02,iron);
  roomDish([e[0],e[1]-.082,wall+.004],[[.094,.002],[.095,.009],[.09,.013],[.079,.034],[.07,.038],[.001,.037]],16,mul(copper,.8));
  // The basket: rods woven round upright stakes, so the light catches every other crossing.
  const c=[2.455,boardTop(2.455,-4.327)-.0001,-4.327],reed=tint(0xcfae78),K=24;
  const side=(u,v)=>{
    const a=u*TAU,f=.86+.2*v-.05*v*v,b=1+.022*cos(a*13+PI*floor(v*6+.5));
    return [c[0]+.185*f*b*cos(a),c[1]+.225*v,c[2]+.094*f*b*sin(a)];
  };
  const about=u=>[cos(u*TAU),0,sin(u*TAU)*2];
  roomSheet(side,roomSteps(K),roomSteps(6),about,(u,v,i,j)=>mul(reed,((i+j)%2?1:.45)*(.62+.38*v)),BARK,.9,.3);
  roomSheet((u,v)=>{const a=u*TAU,k=mix(.92,.8,v);return [c[0]+.185*k*cos(a),c[1]+.22-.07*v,c[2]+.094*k*sin(a)]},roomSteps(12),[0,1],u=>[-cos(u*TAU),0,-sin(u*TAU)*2],mul(reed,.25),BARK,.9,.1);
  face([c[0]-.15,c[1]+.15,c[2]-.077],[c[0]+.15,c[1]+.15,c[2]-.077],[c[0]+.15,c[1]+.15,c[2]+.077],[c[0]-.15,c[1]+.15,c[2]+.077],Y,mul(reed,.1),BARK);
  roomPipe(Array.from({length:19},(_,i)=>{const a=i/18*TAU;return [c[0]+.187*cos(a),c[1]+.228,c[2]+.095*sin(a)]}),.0095,mul(reed,1.1),BARK,4);
  // Split kindling, white inside, stood in it on end.
  for(let i=0;i<9;i++){
    const x=c[0]+rnd(-.11,.11),z=c[2]+rnd(-.05,.05),r=rnd(.009,.016),h=rnd(.17,.3);
    tube([x,c[1]+.14,z],[x+rnd(-.09,.09),c[1]+.14+h,z+rnd(-.05,.025)],r,r*.9,mul(i%3?tint(0xa9875c):tint(0x5d4a3a),rnd(.75,1.15)),i%3?WOOD:BARK,5,true);
  }
  // Birch twigs bound to an ash pole, stood on its handle.
  const foot=[3.09,boardTop(3.09,-4.99)+.001,-4.99],head=[3.155,2.02,-5.06],pt=t=>lerp(foot,head,t),pole=tint(0xc4a578);
  roomPipe([0,.38,.76].map(pt),.0135,pole,WOOD,6,true);
  roomPipe([.7,.73,.79,.88,.97,1.03].map(pt),t=>[.019,.026,.038,.047,.052,.044][Math.round(t*5)],tint(0xa27c56),BARK,10,true);
  // Both bindings follow the taper of the birch.
  for(const [h,r,R] of [[.72,.02365,.026],[.75,.03,.032]])
    roomPipe([h,h+.005,h+.01].map(pt),t=>mix(r,R,t)+(t===.5?.0018:0),tint(0xc2a06c),CLOTH,10);
  skip(4);
  for(let i=0;i<13;i++){
    const a=i/13*TAU,d=[cos(a),0,sin(a)];
    if(d[0]>.8)continue; // The boards are on that side.
    roomPipe([at(pt(.86),d,.042),at(pt(.97),d,.051),at(pt(rnd(1.05,1.1)),d,rnd(.04,.062))],t=>.005-.003*t,mul(tint(0xb08a60),rnd(.6,1.3)),BARK,3);
  }
}
// Bits that fall on a floor beside a fire: bark and splinters by the woodbox, cinders and
// small burns in the boards in front of the fender. Everything lies flat enough to step on.
function hearthLitter(){
  const bark=tint(0x4d3b2e),pale=tint(0x93714e);
  for(let i=0;i<34;i++){
    const near=i<20,x=near?rnd(2.3,3.1):rnd(1.4,2.35),z=near?rnd(-2.32,-2.0)-(rnd()<.3?.02:0):rnd(-2.84,-2.45);
    const a=rnd(0,TAU),l=rnd(.012,.034),w=rnd(.004,.012),h=rnd(.003,.009),y=.8062;
    const d=dir(a),n=dir(a+PI/2),o=[x,y,z],col=mul(i%3?bark:pale,rnd(.6,1.3)),m=i%3?BARK:WOOD;
    // A curl: two strips meeting along a ridge.
    for(const k of [-1,1]){
      const p=[at(at(o,d,-l),Y,h),at(at(o,d,l*.8),Y,h*.7),at(at(o,d,l),n,k*w),at(at(o,d,-l*.9),n,k*w*.8)];
      const q=norm(cross(sub(p[1],p[0]),sub(p[3],p[0])));
      face(...p,q[1]<0?mul(q,-1):q,col,m,l*2,w,rnd(0,5),rnd(0,5));
    }
  }
  for(let i=0;i<9;i++){
    const o=[rnd(1.42,1.7),.8058,rnd(-4.0,-3.1)],r=rnd(.009,.024),f=rnd(0,6),ring=k=>[o[0]+r*1.5*cos(k),o[1],o[2]+r*(1+.25*sin(3*k+f))*sin(k)];
    for(let k=0;k<9;k++)for(const [q,hue] of [[o,.09],[ring((k+1)/9*TAU),.34],[ring(k/9*TAU),.34]])V(q,Y,q[0],q[2],mul(oak,hue),WOOD);
  }
  for(let i=0;i<8;i++)lump([rnd(1.5,1.74),.8085,rnd(-4.05,-3.05)],[rnd(.004,.008),.004,rnd(.004,.007)],tint(0x1d1815),ROCK,4,2,.2);
}
// A pair of old boots left by the wall beside the door, one shaft gone soft.
function wallBoots(){
  const hide=tint(0x3b2a20),sole=tint(0x17110d);
  const boot=(x,z,turn,flop)=>{
    // Seat each sole on its own floorboard. The folded shaft needs
    // a little more room at the rear to stay clear of the wall lining.
    const o=[x,boardTop(x,z)-.0022,z];
    const f=dir(turn),s=dir(turn+PI/2),at3=(a,b,h)=>add(o,add(add(mul(f,a),mul(s,b)),[0,h,0]));
    // Stations from the toe back to the heel, up the shaft and down inside its mouth:
    // [forward, height, tilt of the ring, half width, half thickness].
    const rows=[[.137,.034,0,.006,.005],[.132,.037,0,.029,.02],[.112,.04,.06,.04,.026],[.07,.045,.16,.043,.032],[.025,.06,.5,.038,.043],[-.019,.065,.84,.034,.073],
      [-.03,.13,1.45,.036,.046],[-.034,.19,1.57,.042,.048],[-.034,.262,1.62,.046,.052],[-.034,.264,1.62,.041,.046],[-.034,.2,1.57,.034,.038]];
    const row=v=>{const j=clamp(floor(v),0,rows.length-2),t=v-j;return rows[0].map((_,i)=>mix(rows[j][i],rows[j+1][i],t))};
    const place=(a,w,h,v)=>{
      const sag=flop*smooth(5.5,8,v)**2;
      return at3(a-.05*sag,w+.067*sag,h-.05*abs(sag));
    };
    const p=(u,v)=>{
      const [a,h,q,w,k]=row(v),c=u*TAU,fold=1+.05*sin(h*95+c)*smooth(4,6,v);
      // Turn the top of the foot towards the shin. Turning it back
      // towards the heel twists the leather through itself at the ankle.
      const x=a+k*sin(q)*sin(c)*fold,y=max(.0135,h+k*cos(q)*sin(c)*fold);
      return place(x,w*cos(c)*fold,y,v);
    };
    const spine=v=>{const [a,h]=row(v);return place(a,0,max(.02,h),v)};
    const shade=(u,v)=>mul(hide,v>9.5?.12:v>8.9?.9:v<2.5?1.35:1);
    roomSheet(p,roomSteps(12),roomSteps(8,0,8),(u,v)=>v<.5?f:sub(p(u,v),spine(v)),shade,CLOTH,.6,.12);
    roomSheet(p,roomSteps(12),[9,10],(u,v)=>sub(spine(v),p(u,v)),shade,CLOTH,.6,.12);
    // A crisp top edge and a soft round toe. Keep the slumped rim just
    // inside the curtain post at x = 1.308.
    const toe=at3(.139,0,.034),centre=at(toe,f,-.022),polish=shade(0,0);
    for(let i=0;i<12;i++){
      const a=i/12,b=(i+1)/12;
      face(p(a,8),p(b,8),p(b,9),p(a,9),Y,hide,CLOTH,.025,.006);
      V(toe,f,.3,-.006,polish,CLOTH);
      for(const u of [b,a]){
        const q=p(u,0);
        V(q,norm(sub(q,centre)),u*.6,0,polish,CLOTH);
      }
    }
    // The ankle straps follow the creases between the same two rows
    // of leather. Both buckles face outwards.
    const axis=t=>lerp(spine(6),spine(7),t);
    const band=(i,t)=>{
      const q=lerp(p(i/12,6),p(i/12,7),t);
      return at(q,norm(sub(q,axis(t))),.002);
    };
    for(let i=0;i<12;i++)
      face(band(i,.18),band(i+1,.18),band(i+1,.47),band(i,.47),
        norm(sub(band(i+.5,.325),axis(.325))),sole,CLOTH,.021,.017);
    const j=flop?1:5,c=band(j,.325),u=norm(sub(band(j+1,.325),band(j-1,.325)));
    const buckle=(w,h)=>at(at(c,u,w*.012),Y,h*.01);
    wire([buckle(-1,-1),buckle(1,-1),buckle(1,1),buckle(-1,1),buckle(-1,-1)],.0023,agedGold,BRASS,4);
    const rim=[[.139,0],[.125,.03],[.095,.043],[.04,.039],[-.02,.03],[-.07,.033],[-.086,.018]];
    const line=[...rim,...rim.slice(1).reverse().map(([a,b])=>[a,-b])];
    for(let i=0;i<line.length;i++){
      const a=line[i],b=line[(i+1)%line.length],[A,B,C,D]=[at3(...a,.002),at3(...b,.002),at3(...b,.0165),at3(...a,.0165)];
      const n=norm(cross(sub(B,A),Y)),c=at3(.03,0,.0165);
      face(A,B,C,D,dot(n,sub(A,c))<0?mul(n,-1):n,sole,CLOTH,.04,.014);
      const t=cross(sub(D,c),sub(C,c))[1]>0?[c,D,C]:[c,C,D];
      for(const v of t)V(v,Y,v[0],v[2],sole,CLOTH);
    }
  };
  boot(1.075,-.475,-1.75,0);boot(1.215,-.505,-1.3,1);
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
  const course=(y0,y1,s0,s1,out,place,skip,covered)=>{
    for(let y=y0;y<y1-.05;y+=.152){
      // The last course is cut to height where the chimney steps in.
      const h=min(.152,y1-y);
      for(let s=s0;s<s1-.04;){
        const w=min(s1-s,rnd(.17,.34)),mid=s+w/2;
        // Only soot lies behind the joints, so a stone needs no sides except where a row ends,
        // and none at all where the tiles, the portrait or the arch stand in front of it.
        const end=s<s0+.01||s+w>s1-.05,hidden=covered&&covered(s,s+w,y,y+h);
        if(!skip||!skip(mid,y))showing(n=>!hidden&&(dot(n,out)>.5||end&&abs(n[1])<.5&&dot(n,out)>-.5),
          ()=>place(mid,y+h*.5,w-.014,h-.007,mul(pick(stone),rnd(.5,1.05))));
        s+=w;
      }
    }
  };
  const within=(a,b)=>(z0,z1,y0,y1)=>[z0,z1].every(z=>[y0,y1].every(y=>((z-cz)/a)**2+((y-b[0])/b[1])**2<1));
  const cameo=within(.285,[2.438,.37]),vault=within(.52,[1.475,.255]);
  course(.86,2.95,-4.15,-2.98,[-1,0,0],(z,y,w,h,c)=>{
    // Clip the entire stone to the reveal. A center-only cut left blocks
    // sticking out over the open firebox.
    if(y<1.62){
      const trim=max(0,w*.5+.385-abs(z-cz));
      z+=Math.sign(z-cz)*trim*.5;w-=trim;
    }
    // A tongue of soot up the breast above the opening.
    const soot=(1-smooth(.1,.5,abs(z-cz)))*(1-smooth(1.6,2.15,y));
    box(face-.015,y,z,.05,h,w,mul(c,1-.62*soot),ROCK);
  },(z,y)=>y<1.62&&abs(z-cz)<.39,(z0,z1,y0,y1)=>{
    const lo=min(abs(z0-cz),abs(z1-cz)),hi=max(abs(z0-cz),abs(z1-cz));
    return lo>.347&&hi<.541&&y0>1.913&&y1<2.949||lo>.38&&hi<.513&&y1<1.46||cameo(z0,z1,y0,y1)||y0>1.46&&vault(z0,z1,y0,y1);
  });
  for(const [z,d] of [[-2.98,1],[-4.15,-1]])
    course(.86,2.95,face,3.28,[0,0,d],(x,y,w,h,c)=>box(x,y,z+d*.015,w,h,.05,c,ROCK));
  course(2.95,4.95,-3.95,-3.18,[-1,0,0],(z,y,w,h,c)=>box(face-.015,y,z,.05,h,w,c,ROCK));
  for(const [z,d] of [[-3.18,1],[-3.95,-1]])
    course(2.95,4.4,face,2.95,[0,0,d],(x,y,w,h,c)=>box(x,y,z+d*.015,w,h,.05,c,ROCK));
  // Mantel shelf.
  roomTimber(2.12,1.86,cz,.3,.08,1.38,mul(oak,.6));
  skip(276); // the plain logs, coals, crane and kettle that stood here
  aside(10330,()=>fireplace(cz));
  aside(10334,hearthSides);aside(10335,hearthLitter);aside(10336,wallBoots);
  aside(10331,()=>{
    // The crane pivots in a pair of pintles driven into the left cheek.
    aside(5533,()=>{
      for(const h of [.997,1.466]){
        tube([2.33,h,-3.976],[2.33,h,-3.9],.017,.014,tar,IRON,6);
        tube([2.33,h-.019,-3.9],[2.33,h+.019,-3.9],.023,.023,steel,IRON,8,true);
      }
      beam([2.33,1.36,-3.9],[2.472,1.52,-3.704],.013,.019,tar,IRON);
    });
    hearthArch(cz);
    aside(5531,()=>mantelPortrait(cz));
    // Corbels under the mantel and a worn edge on the shelf.
    roomTimber(1.975,1.821,cz,.04,.036,1.4,frame2());
    for(const d of [-1,1]){
      beam([2.22,1.592,cz+d*.526],[2.02,1.824,cz+d*.526],.076,.067,frame2());
    }
    // Iron retaining rails on the dogs and an ash-darkened hearth curb.
    for(const h of [.931,.982])tube([2.199,h,cz-.262],[2.199,h,cz+.262],.0095,.0095,steel,IRON,8);
    beam([1.766,.854,cz-.53],[1.766,.854,cz+.53],.034,.048,steel,IRON);
    for(const d of [-1,1])beam([1.79,.854,cz+d*.5095],[2.226,.854,cz+d*.5095],.034,.041,steel,IRON);
    // Two stoppered bottles of garnet glass. The large one sits in a brass
    // holder just behind its small companion.
    for(const [x,z,k] of [[2.116,-3.99,1],[2.067,-3.851,.56]]){
      const q=[x,1.90,z];
      const profile=(rows,col,mat)=>roomLathe(q,rows.map(([r,h,e])=>[r*k,h*k,e]),k<1?10:14,col,mat,mat===GARNET&&k===1?2:1);
      profile([[.058,.002],[.074,.024],[.068,.146],[.051,.182],[.019,.217],
        [.017,.278,1],[.024,.286],[.019,.295]],tint(0x621024),GARNET);
      profile([[.08,0],[.081,.018,1],[.0765,.023],[.0785,.037],[.069,.045]],agedGold,BRASS);
      profile([[.0225,.262],[.0275,.271],[.0275,.294,1],[.0105,.304],[.0235,.322],[.0265,.34],[.0165,.359],[.005,.369],[0,.378]],agedGold,BRASS);
    }
    // Gilt page edges and raised bands on two smoke-darkened bindings.
    for(const [x,y,z,w,c] of [[2.078,1.9,-3.137,.297,0x341729],[2.064,1.954,-3.16,.241,0x392a22]]){
      box(x,y+.027,z,.148,.039,w-.019,tint(0xb5945c),CLOTH);
      for(const h of [.004,.05])box(x+.0045,y+h,z,.157,.008,w,tint(c),CLOTH);
      leatherSpine([x-.073,y+.0279,z],Z,w,.0261,.016,tint(c),[-.41,-.28,.28,.41].map(t=>w*t),.007);
    }
  });
}
// Rounded leather spines. The gold bands follow the roll, and the
// leather tucks just inside the corners of the projecting covers.
function leatherSpine(center,axis,w,h,r,col,bands,width){
  const edge=w*.5-.0015,out=cross(axis,Y);
  const point=(a,v,d)=>at(at(at(center,axis,v),out,(r+d)*sin(a)),Y,(h+d)*cos(a));
  const cheek=(a,b,c,d,lift,colour,m)=>{
    const A=point(a,c,lift),B=point(a,d,lift),C=point(b,d,lift),D=point(b,c,lift);
    face(A,B,C,D,norm(cross(sub(A,B),sub(C,B))),colour,m,d-c,.013,c,a*.026);
  };
  for(let i=0;i<6;i++){
    const a=i*PI/6,b=(i+1)*PI/6;
    cheek(a,b,-edge,edge,0,col,CLOTH);
    for(const t of bands)cheek(a,b,t-width/2,t+width/2,.0018,agedGold,BRASS);
    for(const s of [-1,1]){
      const e=edge*s,mid=at(center,axis,e);
      const A=point(a,e,0),B=point(b,e,0);
      for(const p of s>0?[mid,A,B]:[mid,B,A])V(p,mul(axis,s),p[0],p[1],col,CLOTH);
    }
  }
  // The ends turn down into the boards of the cover.
  for(const t of bands)for(const s of [-1,1]){
    const a=at(at(center,axis,t),Y,s*(h+.0018)),b=at(at(a,out,-.006),Y,-.003*s);
    const n=norm(at(mul(Y,s),out,-.5));
    face(at(a,axis,-width/2),at(b,axis,-width/2),at(b,axis,width/2),at(a,axis,width/2),n,agedGold,BRASS);
  }
  skip(2+2*bands.length); // The old square spine and bands.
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
      face(A,B,C,pt(j+1,a),norm(cross(sub(B,A),sub(C,B))),trim[j],j===3?CLOTH:BRASS,TAU/36*.06,.012,a*.06,j*.012);
    }
    if(!(i%2))roomBoss(pt(3,a),[0,0,.014],[0,.014,0],[-.011,0,0],agedGold,BRASS,6,1);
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
  let hair=.024;
  for(const [x,y,r] of [[-.09,.182,.029],[-.112,.143,.026],[-.142,.119,.021],[-.162,.092,.018],
    [-.136,-.002,.015],[-.122,-.023,.011],[-.108,-.036,.008]])
    ellipse(x,y,r,r*1.2,hair+=.00021,ink,CLOTH,10);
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
  roomLathe(atShelf,[[.05,0],[.074,.011],[.087,.02],[.0855,.0235],[.071,.0175],[.045,.0125],[.03,.016,1],
    [.0245,.024],[.028,.033],[.0235,.039],[.0305,.055,1],[.022,.0585]],16,bronze);
  roomLathe(atShelf,[[.0225,.053],[.0232,.086],[.0215,.091],[.0095,.084],[0,.083]],10,wax,CLOTH);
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
    // Smoke has blackened the edge of each stone that faces the fire.
    const s=rnd(0,7),t=rnd(0,7),st=[[0,0],[.18,0],[.18,.15],[0,.15]],turn=dot(cross(sub(row[1],row[0]),sub(row[2],row[0])),N)<0;
    for(const i of turn?[0,2,1,0,3,2]:[0,1,2,0,2,3])
      V(row[i],N,s+st[i][0],t+st[i][1],mul(paint,i%3?1:.2),ROCK);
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
function valance(start,u,n,span,col,outer){
  const count=26;
  const p=(t,f)=>{
    const drop=.049+.139*sin(3*PI*t)**2;
    return at(at(at(start,u,span*t),Y,-drop*f),n,f*(.066+.019*cos(TAU*8*t)));
  };
  const off=1+.01/span,q=(t,f)=>p(t+off,f);
  roomSheet(q,roomSteps(count,-off,-.01/span),[0,.45,.86],n,col,CURTAIN,span,.115);
  roomSheet(q,roomSteps(count,-off,-.01/span),[.86,1],n,tint(0xad7b43),CURTAIN,span,.115);
  for(const d of [-1,1]){
    const q=at(start,u,(d<0?0:span)+d*.042);
    showing(f=>dot(f,n)>-.3,()=>lump(q,[.028,.03,.028],agedGold,BRASS,7,4,0));
    const tip=p(d<0?1/6:5/6,1);
    lathe(at(tip,Y,-.087),[[.019,0],[.009,.047],[.015,.064],[.004,.09]],7,agedGold,BRASS);
  }
  // The other end of the rod sits in the upright. Tie the free end
  // back to the wall with a cast rosette and short iron stand-off.
  const peg=t=>at(at(start,u,outer<0?-.042:span+.042),n,-t);
  tube(peg(.058),peg(.044),.036,.031,agedGold,BRASS,8,true);
  tube(peg(.048),peg(.018),.014,.01,steel,IRON,6);
}
// Planed edges pick out the individual boards in the lamp reflection.
// Keep the writing surface flat and the original grain across it.
function tablePlank(z,col){
  const w=.1165;
  wornBoard(1.4,rnd(0,8),rnd(0,8)-3,[.004,.996,1],t=>{
    const h=t===0||t===1?1.556:1.56;
    const edge=(x,y,c)=>[[-1.05+t*1.4,y,z-x],x,y-1.535,mul(col,c)];
    return [edge(-w,1.51,.68),edge(w,1.51,.68),edge(w,h-.004,.9),
      edge(w-.005,h,1),edge(.005-w,h,1),edge(-w,h-.004,.9)];
  });
}
// A bowed apron below the front edge of the table. Its bevel has a thin
// reflection of the lamp, just visible above the turned legs in the dark.
function tableJoinery(){
  const walnut=mul(oak,.58),brass=tint(0x9f7941);
  for(const x of [-.98,.28])for(const z of [-3.55,-2.75]){
    const p=[x,.805,z];
    // Let the three bands into the turnings. Match their rings so
    // the legs carry all the way through to the square tenons.
    const r=.0445;
    roomLathe(p,[[.043,0],[.051,.024],[.044,.056],[r,.065]],10,walnut,WOOD);
    roomLathe(p,[[r,.078],[.022,.091],[.025,.232],[.041,.341],[r,.372]],10,walnut,WOOD);
    roomLathe(p,[[r,.385],[.022,.414],[.027,.491],[.052,.532],[r,.568]],10,walnut,WOOD);
    roomLathe(p,[[r,.581],[.039,.59]],10,walnut,WOOD);
    for(const h of [.065,.372,.568])tube(at(p,Y,h),at(p,Y,h+.013),r,r,brass,BRASS,10);
    post(x,1.454,z,.086,.134,.086,walnut);
  }
  for(const side of [-1,1]){
    const z=-3.15+side*.424;
    const foot=t=>[-.35+1.179*t,1.371+.051*cos(2*PI*t)-.017*cos(6*PI*t),z];
    for(let i=-8;i<8;i++){
      const a=foot(i/16),b=foot((i+1)/16);
      face(a,b,[b[0],1.509,z],[a[0],1.509,z],mul(Z,side),walnut,WOOD,.074,.119,i*.074+2,1);
    }
    roomPipe(Array.from({length:17},(_,i)=>foot(i/16-.5)),.0135,mul(trim,.69),WOOD,4,false,1);
    for(const x of [-.92,.22])
      tube([x,1.442,z],[x,1.442,z+side*.012],.014,.009,brass,BRASS,7,true);
    beam([-1.046,1.528,z+side*.046],[.346,1.528,z+side*.046],.016,.014,walnut);
  }
}
function stoolSeat(){
  const center=at(stoolAt,Y,.457),velvet=tint(0x691d2d),trim=tint(0xa27542);
  // Four pinched folds run out from the covered button.
  const profile=[[.0001,.027],[.18,.041],[.49,.048],[.72,.046],[.95,.036],[1,.014],[.985,0]];
  const pinch=a=>sin(2*a)**8;
  const point=(i,j)=>{
    const a=TAU*i/24,[r,h]=profile[j],flat=v=>Math.sign(v)*sqrt(abs(v));
    return add(center,[.186*flat(cos(a))*r,h-.013*pinch(a)*(j?1-r:0),.137*flat(sin(a))*r]);
  };
  const at2=(u,v)=>{const j=clamp(floor(v),0,5),i=u*24;return lerp(point(i,j),point(i,j+1),v-j)};
  roomSheet(at2,roomSteps(24),[0,1,2,3,4,5,6],u=>[cos(u*TAU),1,sin(u*TAU)],
    (u,v)=>mul(velvet,v<4?1.13-.36*pinch(u*TAU):1),CLOTH,1.1,.035);
  roomPipe(Array.from({length:25},(_,i)=>at2(i/24,5)),.0042,trim,BRASS,3);
  lump(at(center,Y,.029),[.019,.009,.019],trim,BRASS,8,4,0);
  for(const d of [-1,1]){
    const p=add(stoolAt,[.158*d,.193,0]),q=add(stoolAt,[0,.165,.108*d]);
    tube(at(p,Z,-.108),at(p,Z,.108),.012,.012,oak,WOOD,6);
    tube(at(q,X,-.165),at(q,X,.165),.012,.012,oak,WOOD,6);
  }
}
// The oil lamp: a stepped foot, a full round font, a burner with its pierced gallery and wick
// wheel, a flat flame and a blown chimney. The light itself sits at the tip of the flame.
// The prongs of the gallery lean in to hold the glass, inside the shadow of their own ring,
// so the lamp stands in one clean round shadow.
function oilLamp(L){
  const brass=tint(0xb07c42),dull=tint(0x7a5a36),p=h=>at(L,Y,h);
  roomLathe(L,[[.079,0,1],[.0815,.005],[.078,.0115,1],[.066,.019],[.043,.027],[.0265,.044],
    [.0195,.066],[.0185,.078,1],[.026,.082],[.0265,.089],[.0195,.094,1],[.0235,.1],[.051,.112],[.0665,.1225],
    [.0775,.1385],[.083,.1605],[.0795,.181],[.068,.1995],[.052,.211],[.034,.2205],[.0275,.229]],22,brass,BRASS,1,.22);
  // A scored line round the shoulder of the font, and the filler cap beside the collar.
  roomPipe(Array.from({length:23},(_,i)=>add(p(.176),mul(dir(i/22*TAU),.0812))),.0019,dull,BRASS,3);
  roomLathe(add(p(.2085),[-.043,0,.029]),[[.0125,-.008],[.0125,.004,1],[.004,.0085],[.0035,.013],[0,.0145]],9,brass);
  // Threaded collar, the burner's vented dome and the cup the chimney stands in.
  roomLathe(L,[[.0302,.2275],[.0282,.231],[.0302,.2345],[.0282,.238],[.0302,.2415,1],
    [.0235,.2435,1],[.0235,.248],[.0325,.2545],[.0345,.262],[.0285,.2755,1],[.044,.2835],[.0455,.2905,1],
    [.0415,.2905,1],[.012,.284]],16,brass,BRASS,1,.22);
  for(let i=0;i<12;i++){
    const d=dir((i+.5)*TAU/12),t=cross(Y,d),q=(r,h,w)=>at(at(p(h),d,r),t,w);
    // Air slots round the dome, and a thin sprung leaf at each point of the gallery.
    face(q(.0336,.2555,-.0028),q(.0336,.2555,.0028),q(.0351,.2645,.0028),q(.0351,.2645,-.0028),d,tar,IRON,.01,.01);
    face(q(.0452,.2895,-.0062),q(.0452,.2895,.0062),q(.0402,.302,.0022),q(.0402,.302,-.0022),norm(add(d,[0,.4,0])),brass,BRASS,.01,.012);
  }
  // The wick rides in a flat tube, its charred edge just showing under the flame.
  box(...p(.2925),.031,.02,.0085,dull,BRASS);
  box(...p(.3035),.028,.004,.0055,tint(0x1a1210),CLOTH);
  const axle=h=>add(p(.2625),[h,0,0]);
  roomPipe([axle(.03),axle(.0705)],.0031,dull,BRASS,6);
  roomPipe([axle(.069),axle(.0705),axle(.0735),axle(.075)],t=>t<.01||t>.99?.0125:.0147,brass,BRASS,14,true);
  roomPipe([axle(.075),axle(.0805)],t=>.0045-.002*t,brass,BRASS,7,true);
  // A flat flame, broad across the wick and thin through it: a dim blue foot, a white-hot
  // middle and an amber tip that leans a little in the draught.
  const rows=[[0,.0115,.0024],[.007,.0146,.0046],[.019,.0172,.0072],[.035,.0167,.0082],[.053,.0136,.0072],
    [.072,.0089,.0051],[.09,.0044,.0027],[.106,.0014,.0009],[.116,0,0]];
  const heat=h=>h<.02?lerp([.2,.24,.75],[5.6,3.3,1.15],smooth(.001,.02,h)):lerp([6.8,4.3,1.6],[3.6,1.0,.13],smooth(.034,.108,h));
  const spot=(j,i)=>{
    const [h,w,d]=rows[j],a=i/16*TAU,c=cos(a),s=sin(a),l=j&&j<rows.length-1?(rows[j-1][1]-rows[j+1][1])/(rows[j+1][0]-rows[j-1][0]):j?1:-.3;
    return [add(p(.305+h),[w*c+.0035*(h/.1)**2,.0045*c*c*smooth(.05,.1,h),d*s]),norm([c/max(w,.0009)*.004,l,s/max(d,.0006)*.004]),heat(h)];
  };
  for(let j=1;j<rows.length;j++)for(let i=0;i<16;i++){
    const put=(e,k)=>{const [q,n,c]=spot(e,k);V(q,n,k/16,rows[e][0]*9,c,GLOW)};
    put(j-1,i);put(j,i+1);put(j-1,i+1);
    if(rows[j][1]){put(j-1,i);put(j,i);put(j,i+1)}
  }
  lampChimney(L);
}
// The blown chimney, in a mesh of its own: haunts.js adds its gleams over what is behind it,
// so it never matters which side of the glass is drawn first. u marks the ground lip.
const lampGlass=new Stream();
function lampChimney(L){
  const saved=batch,K=24;
  const shape=[[.2875,.0385],[.301,.0385],[.318,.0415],[.338,.0485],[.36,.0535],[.38,.0543],[.402,.0498],
    [.43,.0422],[.462,.0357],[.502,.0325],[.545,.0322],[.562,.0335],[.572,.0362]];
  const point=(j,i)=>{
    const [h,r]=shape[j],a=i/K*TAU,crimp=smooth(.55,.572,h)*sin(a*8),q=r+.0016*crimp;
    const e=shape[min(j+1,shape.length-1)],b=shape[max(j-1,0)],slope=norm([e[0]-b[0],b[1]-e[1]]);
    return [add(L,[q*cos(a),h+.0024*crimp,q*sin(a)]),[slope[0]*cos(a),slope[1],slope[0]*sin(a)],smooth(.556,.572,h)];
  };
  batch=lampGlass;
  for(let j=1;j<shape.length;j++)for(let i=0;i<K;i++)
    for(const [e,k] of [[j-1,i],[j,i+1],[j-1,i+1],[j-1,i],[j,i],[j,i+1]]){const [q,n,lip]=point(e,k);V(q,n,lip,0,Y,GLASS)}
  batch=saved;
}
// Twin brass gongs, a pierced rosette and the speaking trumpet on the
// cut telephone. The player can look straight down the horn. Turn its
// flared shell, rolled rim and throat together to close the old seams.
function telephoneFace(z,bakelite,brass){
  const gilt=tint(0xd19f5f),shadow=tint(0x0c0908);
  const screw=(p,r)=>{
    const tip=at(p,X,r*.62),a=rnd(0,PI);
    tube(p,tip,r,r*.81,gilt,BRASS,9,true);
    const q=(u,v)=>add(tip,[.00028,r*(u*sin(a)+v*cos(a)),r*(u*cos(a)-v*sin(a))]);
    face(q(-.61,-.1),q(.61,-.1),q(.61,.1),q(-.61,.1),X,tar,IRON);
  };
  for(const d of [-1,1]){
    const bell=[-3.09,2.2,z+d*.055];
    roomDish(bell,[[.039,0],[.043,.004],[.042,.01],[.039,.012],[.038,.031],
      [.034,.044],[.023,.054],[.009,.058]],16,brass,BRASS,X);
    screw(at(bell,X,.056),.011);
    for(const y of [1.878,2.12])screw([-3.031,y,z+d*.071],.008);
    // Inlaid lines stop short of each of the four corner screws.
    box(-3.029,2,z+d*.081,.003,.204,.0035,brass,BRASS);
    box(-3.029,2+d*.127,z,.003,.0035,.105,brass,BRASS);
  }
  // Eight petal-shaped openings through to the dark case.
  const hub=[-3.03,1.949,z];
  roomDish(hub,[[.057,-.001],[.059,.003],[.056,.006],[.052,.006],[.048,.003]],24,gilt,BRASS,X);
  roomDish(hub,[[.019,.003],[.017,.006],[.009,.008]],16,brass,BRASS,X);
  screw(at(hub,X,.006),.01);
  const edge=[[.018,.39],[.028,.136],[.04,.084],[.051,.309]];
  for(let i=0;i<8;i++){
    const p=(r,a)=>add(hub,[.003,r*sin(i*PI/4+a),-r*cos(i*PI/4+a)]);
    for(let j=1;j<edge.length;j++){
      const [r,a]=edge[j-1],[s,b]=edge[j];
      face(p(r,-a),p(s,-b),p(s,b),p(r,a),X,brass,BRASS,s-r,s*b);
    }
  }
  const axis=norm([2,1,0]),up=cross(Z,axis),base=[-3.03,2.05,z];
  const radial=u=>at(mul(Z,cos(u*TAU)),up,sin(u*TAU));
  const point=(h,r,u)=>at(at(base,axis,h),radial(u),r);
  // Distance along the tilted axis, radius, finish of the preceding strip.
  const profile=[[-.015,.024],[.009,.029,brass],[.017,.029,gilt],[.022,.021,brass],
    [.05,.021],[.061,.028],[.075,.032],[.088,.041],[.093,.05],[.097,.052,brass],
    [.101,.051,gilt],[.102,.047,brass],[.096,.0425],[.086,.033],[.077,.02,shadow]];
  roomSheet((u,v)=>{
    const j=clamp(floor(v),0,profile.length-2),a=profile[j],b=profile[j+1];
    return point(mix(a[0],b[0],v-j),mix(a[1],b[1],v-j),u);
  },roomSteps(20),profile.map((_,i)=>i),(u,v)=>v>=10?axis:radial(u),
    (u,v,i,j)=>profile[j][2]||bakelite,(i,j)=>j<=3||j>=9&&j<=11?BRASS:IRON,.12,.008);
  // The dark perforations are set into the small disc at the back.
  tube(at(base,axis,.074),at(base,axis,.078),.022,.022,brass,BRASS,20,true);
  for(let i=0;i<7;i++){
    const c=point(.0783,i?.012:0,i/6);
    for(let j=0;j<6;j++)for(const p of [c,at(c,radial((j+1)/6),.0036),at(c,radial(j/6),.0036)])
      V(p,axis,0,0,shadow,IRON);
  }
}
// The saucer, the dark rolled rim and the fine gilt stripes all
// meet the enamel at their edges. Tea curls up against the inside.
function teaCup(){
  const cup=[mugAt[0],1.56,mugAt[2]],enamel=tint(0xc9c1aa),gilt=tint(0xbe9457),china=tint(0xbfb49c);
  const turn=(profile,c,m)=>roomLathe(cup,profile,20,c,m);
  turn([[.035,0],[.057,.002],[.078,.011],[.082,.016]],china,IRON);
  turn([[.082,.016],[.082,.018],[.08,.019],[.079,.018]],gilt,BRASS);
  turn([[.079,.018],[.074,.014],[.057,.006],[.039,.005]],china,IRON);
  turn([[.039,.005],[.042,.011],[.042,.024]],enamel,IRON);
  for(const [y,end,c] of [[.024,.034,gilt],[.034,.076,gilt],[.076,.086,claret]]){
    turn([[.042,y],[.0425,y+.002],[.042,y+.004]],c,BRASS);
    turn([[.042,y+.004],[.042,end]],enamel,IRON);
  }
  turn([[.042,.086],[.044,.09],[.044,.094],[.041,.096],[.038,.096],[.036,.093]],tint(0x373d3a),IRON);
  turn([[.036,.093],[.036,.081]],enamel,IRON);
  turn([[.036,.081],[.034,.0795],[0,.0795]],tint(0x391809),GARNET);
  const grip=t=>add(cup,[.04+.034*sin(PI*t),.054+.026*cos(PI*t)+.007*sin(PI*t),0]);
  roomPipe(roomSteps(12).map(grip),t=>.005+.004*(2*t-1)**6,enamel,IRON,6);
}
function furnish(soot){
  const bakelite=tint(0x1b1714),brass=tint(0xa0703e),dull=tint(0x6b5233);
  // The plank table, the oil lamp, an enamel mug and an ink sketch.
  for(let i=0;i<4;i++)tablePlank(-3.5025+.235*i,mul(oak,rnd(.55,.85)));
  aside(31011,tableJoinery);skip(8); // Four original square legs.
  for(const z of [-3.55,-2.75])box(-.35,1.455,z,1.26,.1,.04,mul(oak,.45));
  for(const x of [-.98,.28])roomTimber(x,1.455,-3.15,.04,.1,.8,mul(oak,.45));
  const L=[tableLamp[0],1.56,tableLamp[2]];
  aside(22738,()=>oilLamp(L));
  teaCup();skip(6);
  sketchSheet();
  // A plain stool beside it, its long side toward the hearth. It stands in its own stream
  // so it can be found turned another way.
  batch=actors.stool.stream;
  box(.62,1.235,-3.45,.38,.045,.28,mul(oak,.62));
  for(const dx of [-1,1])for(const dz of [-1,1]){
    const a=[.62+.14*dx,1.215,-3.45+.09*dz],b=[.62+.18*dx,.807,-3.45+.12*dz],shoe=lerp(a,b,.928);
    tube(a,shoe,.02,.016,mul(oak,.5),WOOD,6);
    roomPipe([shoe,lerp(shoe,b,.24),b],t=>t?.018:.016,brass,BRASS,6);
  }
  aside(59831,stoolSeat);
  batch=room;
  // The runner has a woven border, just above the tallest floorboard.
  face([-1.75,.805,-3.95],[.95,.805,-3.95],[.95,.805,-2.35],[-1.75,.805,-2.35],Y,tint(0x702134),BROCADE);
  aside(12269,()=>{
    for(const d of [-1,1]){
      const x=-.4+d*1.35;
      // Warp ends left loose past the last row of weaving, combed one way by passing feet.
      for(let i=0;i<72;i++){
        const z=-3.943+i*.0221,h=rnd(.034,.062)*(sin(i*.46)>.93?.4:1),k=.012*sin(i*.26+d)+rnd(-.007,.007);
        const col=mul(tint(0xbb8647),rnd(.36,.8)),a=[x,.8052,z],b=[x+d*h,.8045+.004*(i%3),z+k];
        face(at(a,Z,-.0058),at(b,Z,-.0042),at(b,Z,.0042),at(a,Z,.0058),Y,col,CLOTH);
      }
    }
  });
  // The wall clock, on the stud left of the moonward window.
  // The hands and the pendulum each hang in their own stream, so the clock can run and stop.
  const cx=-3.11,cz=-3.85;
  post(cx,2.75,cz,.12,.86,.34,mul(oak,.5));
  // Keep the back of every clock moulding just in front of the stud.
  // Anything behind it would stay on the wall when the room is bare.
  block([cx+.01,3.21,cz],mul(Z,.38),mul(X,.14),mul(Y,.06),mul(trim,.6));
  {
    const [x,y]=clockFace,ivory=tint(0xd6ccb2);
    // Stop the enamel under the round bezel. Sampling the entire atlas
    // quarter left a square of dark paper visible behind the clock.
    for(let i=0;i<36;i++){
      V(clockFace,X,.75,.25,ivory,PAPER);
      for(const j of [i+1,i]){
        const a=j*TAU/36;
        V([x,y+.125*cos(a),cz-.125*sin(a)],X,.75+.228*sin(a),.25-.228*cos(a),ivory,PAPER);
      }
    }
    const hand=(angle,len,w)=>{
      const atX=x+(len<.1?.004:.009);
      beam([atX,y,cz],[atX,y+cos(angle)*len,cz-sin(angle)*len],w,.004,tar,IRON);
    };
    batch=actors.clockHour.stream;hand(-1.05,.075,.012);
    batch=actors.clockMinute.stream;hand(1.08,.105,.008);
    batch=actors.pendulum.stream;
    // The suspension emerges below the bezel. Hang the bob on the
    // same 38 cm radius tested by the director when the player looks away.
    const bob=at(pendulumPivot,Y,-.38);
    beam(at(pendulumPivot,Y,-.061),at(bob,Y,.027),.006,.004,brass,BRASS);
    tube(at(bob,X,-.002),at(bob,X,.014),.049,.044,dull,BRASS,16,true);
    // A chased sun around the inset garnet, within the turned rim.
    const hub=at(bob,X,.014);
    for(let i=0;i<12;i++){
      const a=i*TAU/12,d=[0,cos(a),sin(a)];
      carvedLeaf(at(hub,d,.026),at(hub,d,.042),mul(cross(X,d),.005),.003,X,agedGold);
    }
    skip(29); // keep the draws of the old flattened bob
    batch=room;
    aside(64473,()=>{
      tube([x,y,cz],[x+.016,y,cz],.014,.01,brass,BRASS,10,true);
      roomTimber(-3.103,2.318,cz,.134,.061,.379,frame2());
      box(-3.107,2.28,cz,.124,.015,.34,brass,BRASS);
      for(const d of [-1,1]){
        const z=cz+d*.147;
        lathe([x,2.346,z],[[.02,0],[.019,.043],[.012,.068],[.012,.376],[.021,.396],[.021,.424]],7,dull,BRASS);
        plumbBeam([-3.108,3.24,cz+d*.185],[-3.108,3.34,cz],.039,.123,frame2());
        tube([x+.001,3.239,cz+d*.17],[x+.001,3.331,cz],.009,.009,dull,BRASS,6);
      }
    });
  }
  // The telephone, on the stud by the front corner. Its cord hangs in coils and stops,
  // cut clean, a hand's width above the floor.
  const tz=-2.15;
  roomTimber(-3.159,2.05,tz,.023,.62,.26,mul(oak,.55));
  box(-3.09,2.0,tz,.12,.3,.2,bakelite,IRON);
  aside(5178,()=>telephoneFace(tz,bakelite,brass));
  skip(86); // Old gongs, trumpet stem and plain receiver.
  wire([[-3.13,2.1,tz+.1],[-3.06,2.1,tz+.135]],.005,steel);
  tube([-3.09,1.98,tz-.1],[-3.09,1.98,tz-.15],.008,.008,steel,IRON,5);
  const coil=[],top=[-3.07,1.84,tz+.03],end=[-3.0,.96,tz+.07];
  for(let i=0;i<=145;i++){
    const t=i/145,a=i/5*TAU,p=lerp(top,end,t);
    p[0]+=.06*sin(t*PI);
    coil.push([p[0]+.012*cos(a),p[1],p[2]+.012*sin(a)]);
  }
  roomPipe(coil,.0042,bakelite,IRON,4);skip(528);
  aside(73028,()=>{
    // Receiver cradle and the missing strain relief over the cut cord.
    tube([-3.07,1.81,tz+.03],[-3.07,1.861,tz+.03],.016,.021,brass,BRASS,8);
    roomLathe([-3.06,1.881,tz+.125],[[.038,.001],[.0435,.006],[.0425,.014],[.029,.034],[.0215,.056],[.019,.12],[.0215,.182],
      [.0285,.203],[.027,.217],[0,.2275]],12,bakelite,IRON);
    for(const y of [1.892,2.075])tube([-3.06,y,tz+.125],[-3.06,y+.008,tz+.125],
      y<2?.045:.031,y<2?.043:.031,brass,BRASS,12);
    for(const d of [-1,1]){
      // The bells have stems and share a clapper.
      tube([-3.15,2.2,tz+d*.055],[-3.033,2.2,tz+d*.055],.013,.011,dull,BRASS,6);
      skip(4); // The two case screws are now in telephoneFace.
    }
    tube([-3.065,2.144,tz],[-3.065,2.2,tz],.006,.005,steel,IRON,5);
    lump([-3.065,2.206,tz],[.014,.014,.014],brass,BRASS,7,4,0);
  });
  const copper=tint(0xa8643a),fray=coil[coil.length-1];
  aside(23071,()=>{
    tube(at(fray,Y,.002),at(fray,Y,-.008),.005,.005,bakelite,IRON,6,true);
    // Static fork and the rolled lip that keeps the receiver on its hook.
    tube([-3.095,2.057,tz+.09],[-3.095,2.057,tz+.157],.007,.007,steel,IRON,6);
    tube([-3.095,2.057,tz+.157],[-3.055,2.057,tz+.157],.007,.007,steel,IRON,6);
    tube([-3.055,2.057,tz+.157],[-3.055,2.079,tz+.157],.007,.009,dull,BRASS,6,true);
  });
  for(let i=0;i<4;i++){const d=dir(i*1.7);tube(fray,add(fray,[d[0]*.012,-.022-.006*i,d[2]*.012]),.0016,.0012,copper,BRASS,4)}
  // The tarnished mirror on the back wall.
  {
    const [mx,my]=mirrorAt,z=-5.525,w=.36,h=.46,t=.07;
    box(mx,my+h-t/2,z,2*w,t,.055,mul(oak,.45));box(mx,my-h+t/2,z,2*w,t,.055,mul(oak,.45));
    for(const d of [-1,1])roomTimber(mx+d*(w-t/2),my,z,t,2*h-2*t,.055,mul(oak,.45));
    const p=(x,y)=>[mx+x,my+y,mirrorZ];
    face(p(-w+t,h-t),p(w-t,h-t),p(w-t,-h+t),p(-w+t,-h+t),Z,[.4,.4,.4],MIRROR_SURF,.5,.5,0,.5);
  }
  // The barred door at the back left: a heavy planked leaf hung on its left edge, barred
  // across from this side. Cold light leaks under it and down its hinge edge. The leaf,
  // the bar and the light are actors, so the door can open onto the far side; each piece
  // draws the same numbers it always did, in the same order.
  barredActors();
  // Leave room around the pintles on both sides. The hinge leaf
  // carries the end grain clear of the barrel through the entire swing.
  post(-2.914,1.865,-5.52,.082,2.13,.07,frame2());post(-1.7,1.865,-5.52,.1,2.13,.07,frame2());
  box(-2.3,2.99,-5.52,1.31,.12,.07,frame2());
  batch=actors.barredLeaf.stream;
  for(let i=0;i<5;i++)post(i?-2.732+i*.216:-2.72,1.87,-5.53,i?.21:.186,2.08,.045,mul(oak,rnd(.32,.5)));
  for(const y of [1.2,2.5])box(-2.3,y,-5.497,1.0,.12,.03,mul(oak,.35));
  beam([-2.75,1.28,-5.495],[-1.85,2.42,-5.495],.1,.031,mul(oak,.33));
  for(const y of [1.15,2.55])box(-2.62,y,-5.48,.434,.04,.012,rust,IRON);
  batch=actors.barredBar.stream;
  box(...barRest,...barSize,mul(oak,.5));
  batch=room;
  // The two outer knuckles belong to the jamb. The middle knuckle
  // follows the moving strap around the real axis of the door.
  aside(77986,()=>{
    for(const y of [1.15,2.55]){
      const p=(dy,x=0,z=0)=>add(barredHinge,[x,y+dy,z]);
      for(const d of [-1,1]){
        tube(p(.039*d),p(.081*d),.023,.023,steel,IRON,8,true);
        tube(p(.081*d),p(.091*d),.021,.014,brass,BRASS,8,true);
        box(...p(.06*d,-.036,.014),.074,.033,.017,rust,IRON);
        tube(p(.06*d,-.056,.022),p(.06*d,-.056,.029),.009,.007,brass,BRASS,6,true);
      }
    }
  });
  for(const x of [-3.0,-1.6]){
    // A U-shaped keeper bears the weight of the bar without cutting it.
    box(x,1.58,-5.537,.09,.259,.036,rust,IRON);
    aside(6129+x*100,()=>{
      barKeeper(x);
      tube([x,1.651,-5.319],[x,1.651,-5.305],.018,.012,brass,BRASS,7,true);
      beam([x,1.48,-5.524],[x,1.555,-5.367],.021,.04,rust,IRON);
    });
  }
  batch=actors.barredLeaf.stream;
  aside(11944,()=>{
    // The bar rises to y=1.97 before drawing clear of the leaf.
    // Mount the whole lock above that sweep, including its lower tip.
    roomTimber(-1.88,2.128,-5.492,.097,.244,.042,frame2());
    for(const y of [1.15,2.55]){
      tube(at(barredHinge,Y,y-.038),at(barredHinge,Y,y+.038),.022,.022,steel,IRON,8,true);
      for(const x of [-2.74,-2.47])tube([x,y,-5.48],[x,y,-5.463],.012,.008,brass,BRASS,6,true);
      for(const d of [-1,1])beam([-2.433,y,-5.476],[-2.36,y+d*.04,-5.476],.017,.012,rust,IRON);
    }
    batEscutcheon();
  });
  box(-1.88,2.13,-5.47,.079,.179,.012,rust,IRON);
  lump([-1.88,2.165,-5.45],[.032,.032,.026],dull,BRASS,8,4,0);
  aside(11945,barredLock);
  batch=actors.barredLight.stream;
  face([-2.84,.8,-5.549],[-1.76,.8,-5.549],[-1.76,.83,-5.549],[-2.84,.83,-5.549],Z,[.5,1.15,1.0],GLOW);
  face([-2.852,.83,-5.548],[-2.842,.83,-5.548],[-2.842,2.88,-5.548],[-2.852,2.88,-5.548],Z,[.22,.5,.45],GLOW);
  batch=room;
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
    aside(65833+id,()=>valance(start,u,n,span,col,id===1?-1:1));
  }
  // Window 5 is half behind the chimney breast, so it was boarded over from inside.
  for(let i=0;i<7;i++)roomTimber(3.243,1.42+i*.205,-4.39+rnd(-.03,.03),.046,.195,1.2,mul(oak,rnd(.3,.45)));
  for(const z of [-4.899,-3.9])post(3.21,2.07,z,.03,1.5,.08,mul(oak,.38));
  // Stop the woodbox short of the stud and the moving curtain.
  // The long sides fit between the ends, clear of their exposed grain.
  for(const z of [-2.42,-2.83])box(2.871,1.0502,z,.542,.5,.04,mul(oak,.45));
  for(const x of [2.62,3.122])roomTimber(x,1.0502,-2.625,.04,.5,.37,mul(oak,.4));
  box(2.871,.83,-2.625,.462,.04,.37,mul(oak,.35));
  // The lower courses read as a single dark mass through the chinks.
  aside(96014,()=>box(2.871,1.025,-2.625,.462,.35,.37,tint(0x2b211a),BARK));
  skip(36);
  aside(96013,()=>{
    // Split laths and two iron straps round the woodbox, with cut ends
    // standing just above the lip in the light from the hearth.
    for(let i=0;i<6;i++)post(2.596,1.053,-2.81+.074*i,.018,.452,.069,mul(oak,rnd(.41,.79)));
    for(const y of [.873,1.237]){
      beam([2.578,y,-2.856],[2.578,y,-2.393],.041,.023,steel,IRON);
      for(const z of [-2.84,-2.41]){
        box(2.8705,y,z,.562,.041,.031,steel,IRON);
        tube([2.58,y,z],[2.559,y,z],.015,.01,brass,BRASS,7,true);
      }
    }
    wire([[2.596,1.145,-2.71],[2.549,1.125,-2.71],[2.549,1.066,-2.68],
      [2.549,1.066,-2.57],[2.549,1.125,-2.54],[2.596,1.145,-2.54]],.011,dull,BRASS,6);
    for(const [y,z,r] of [[1.255,-2.743,.059],[1.253,-2.622,.059],[1.257,-2.507,.06],
      [1.352,-2.681,.061],[1.353,-2.567,.059],[1.451,-2.623,.058]]){
      const a=[rnd(2.65,2.677),y,z],b=[rnd(3.073,3.097),y,z];
      showing(n=>n[1]>-.8,()=>tube(a,b,r,r,tint(0x493729),BARK,9));
      sawnEnd(a,r,-1,oak);
      aside(seed,()=>sawnEnd(b,r,1,mul(oak,.6)));
    }
  });
}
// A single strap of iron bent over at the foot. The bar rests at
// y=1.58 and has cleared the lip by the time it slides forward.
function barKeeper(x){
  // Upper and lower edges of the strip, in the YZ plane.
  const rows=[[1.58,-5.535,1.546,-5.535],[1.58,-5.37,1.546,-5.37],
    [1.586,-5.353,1.554,-5.341],[1.6,-5.344,1.571,-5.321],
    [1.614,-5.344,1.601,-5.314],[1.668,-5.344,1.668,-5.314],[1.676,-5.339,1.676,-5.319]];
  const p=(i,s,j)=>[x+.032*s,rows[i][2*j],rows[i][2*j+1]];
  closedDepth++;
  for(let i=1;i<rows.length;i++){
    for(const s of [-1,1])
      face(p(i-1,s,0),p(i,s,0),p(i,s,1),p(i-1,s,1),mul(X,s),steel,IRON,.055,.034);
    for(const j of [0,1]){
      const a=p(i-1,-1,j),b=p(i,-1,j);
      const n=norm(cross(sub(b,a),mul(X,j?-1:1)));
      face(a,b,p(i,1,j),p(i-1,1,j),n,j?steel:mul(steel,1.34),IRON,hypot(...sub(a,b)),.064);
    }
  }
  const k=rows.length-1;
  face(p(k,-1,0),p(k,1,0),p(k,1,1),p(k,-1,1),Y,steel,IRON,.064,.02);
  closedDepth--;
  skip(4);
}
// Cast bat above the brace of the rear door. The scallops are cut
// through to the boards, and every raised vein terminates on a cusp.
function batEscutcheon(){
  const brass=tint(0xb88348),iron=tint(0x884130),wine=tint(0x85263c);
  for(const d of [-1,1]){
    const p=(x,y,h=0)=>[-2.3+d*x,2.55+y,-5.483+h];
    const wing=[[.046,.053],[.142,.017],[.256,.047],[.374,.106],[.445,.237]];
    const shoulder=p(.174,.258,.007);
    const collar=p(.027,.146),tip=p(.445,.237);
    const triangle=(a,b,c,col)=>{
      const n=norm(cross(sub(b,a),sub(c,a)));
      for(const q of d>0?[a,b,c]:[a,c,b])V(q,mul(n,d),q[0],q[1],col,IRON);
    };
    triangle(shoulder,collar,p(...wing[0]),iron);
    for(let i=1;i<wing.length;i++){
      const a=p(...wing[i-1]),b=p(...wing[i]);
      let prev=a;
      for(let j=1;j<=4;j++){
        const t=j*.25,swell=sin(PI*t);
        const q=add(lerp(a,b,t),[-d*.012*swell,.038*swell,-.008*swell]);
        triangle(shoulder,prev,q,i%2?iron:mul(iron,.72));
        prev=q;
      }
      tube(shoulder,b,.009,.004,brass,BRASS,5);
    }
    wire([p(.019,.139),shoulder,p(.279,.267),tip],.013,brass,BRASS,5);
    triangle(shoulder,tip,p(.279,.267),iron);
    tube(p(.039,.141,-.023),p(.039,.141,.02),.025,.017,brass,BRASS,6,true);
    tube(p(.023,.182),p(.048,.268),.022,0,brass,BRASS,6);
    carvedLeaf(p(.012,.042,.009),p(.052,.137,.009),mul(X,.019),.022,Z,brass);
  }
  const q=(h,z)=>[-2.3,2.55+h,z];
  tube(q(.091,-5.515),q(.091,-5.469),.053,.057,steel,IRON,10,true);
  carvedLeaf(q(.004,-5.47),q(.198,-5.47),mul(X,.055),.032,Z,brass);
  votiveLens(q(.104,-5.439),[.031,.048,.019],wine,GARNET,10,5);
  votiveLens(q(.166,-5.472),[.048,.043,.041],brass,BRASS,9,5);
}

// A pierced keyhole, cast beading and a drop handle. These travel
// with the planks even when the viewer returns from the far side.
function barredLock(){
  const p=(x,y,z=-5.461)=>[-1.88+x,y,z];
  const brass=tint(0xbc915a),ink=tint(0x170f12);
  for(const d of [-1,1]){
    const x=.036*d;
    tube(p(x,2.04),p(x,2.222),.006,.006,brass,BRASS,5);
    for(const h of [2.04,2.222])tube(p(x,h,-5.478),p(x,h,-5.453),.011,.007,brass,BRASS,6,true);
    carvedLeaf(p(0,2.013),p(x,2.043),[0,.011,0],.006,Z,brass);
    carvedLeaf(p(x,2.219),p(0,2.244),[0,.014,0],.008,Z,brass);
  }
  tube(p(0,2.165,-5.47),p(0,2.165,-5.423),.029,.016,brass,BRASS,8,true);
  tube(p(0,2.072,-5.466),p(0,2.072,-5.457),.009,.009,ink,IRON,8,true);
  face(p(-.003,2.069,-5.458),p(.003,2.069,-5.458),p(.008,2.047,-5.463),
    p(-.008,2.047,-5.463),norm([0,-.23,1]),ink,IRON);
  const ring=[];
  for(let i=0;i<=16;i++){
    const a=i*TAU/16;
    ring.push(p(.045*sin(a),2.122+.052*cos(a),-5.438+.006*cos(a)));
  }
  // Bury both ends in the brass pin.
  roomPipe(ring,.008,brass,BRASS,6);
  skip(32);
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
  batch=room;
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
      p[0]-=.007*sweep;p[1]+=.053*p[0]*sweep;
      // Let the swept hair converge at the crown. A full four
      // millimetres of wave folded the narrowest rings inside out.
      p[2]-=.004*sweep*(1-smooth(1.731,1.759,y))*cos(t*5);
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
    // The figure in the windows stands with the front foot tucked
    // in under the sill. The figures outside can take a longer stride.
    const d=detailed&&s>0?-.005:s*.035,x=s*.105;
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
const barRest=[-2.3,1.65,-5.43],barSize=[1.5,.14,.09],barCenter=barRest.slice();
function barredActors(){
  for(const name of ['barredLeaf','barredBar','barredLight'])actors[name]=new Actor();
  // lampVisibility follows the bar as it slides out of the keepers. A baked
  // shadow here would stay across the shut leaf long after the bar fell.
  actors.barredBar.castShadow=actors.barredLight.castShadow=false;
}
// angle turns the leaf into the room about its hinge; lift (0..1) carries the bar out of
// its brackets and lays it on the floor against the wall to the right of the door.
function swingBarred(angle,lift){
  actors.barredLeaf.model=turnAbout(barredHinge,angle);
  const up=smooth(0,.35,lift),over=smooth(.35,1,lift);
  // Pull clear of both keepers before lowering the bar in front of the
  // spent candles. Reverse the same path when it goes back into place.
  const dy=.24*up*(1-over)-.772*over+.24*sin(PI*over)*.5,dx=1.35*over;
  const dz=.047*up+.256*smooth(0,.32,over);
  actors.barredBar.model=new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, dx,dy,dz,1]);
  for(let i=0;i<3;i++)barCenter[i]=barRest[i]+actors.barredBar.model[12+i];
  const shut=angle<.004;
  actors.barredLight.drawInMain=actors.barredLight.drawInMirror=actors.barredLight.drawInRoomMirror=shut;
  for(const a of thresholdParts)a.drawInMain=a.drawInMirror=a.drawInRoomMirror=a.shut===shut;
}

// Thin fields of stamped silk and inlaid timber. There are only six
// millimetres between the boards and the growing eyes on the back wall.
// A panel uses three very shallow planes within that gap. The carved
// elements with real depth live on the studs or outside the eye field.
function parlourPanels(){
  const paint=tint(0x52202e),edge=tint(0x95623f),wood=tint(0x583a2e),inlay=tint(0xa87b50);
  const panel=(origin,right,normal)=>{
    const p=(u,y,h)=>at(at(at(origin,right,u),Y,y),normal,h);
    // A long grain follows the axis of each of the separate rails.
    const strip=(a,b,lo,hi,h,c,m=WOOD)=>{
      const corners=[p(a,lo,h),p(b,lo,h),p(b,hi,h),p(a,hi,h)];
      const w=b-a,l=hi-lo;
      if(l>w)corners.push(corners.shift());
      face(...corners,normal,c,m,max(l,w),min(l,w),.5+a,.8+hi);
    };
    const dado=(a,b,bays,top)=>{
      strip(a,b,.935,top,.0016,tar);
      const span=(b-a)/bays;
      for(let i=0;i<bays;i++){
        const u=mix(a,b,i/bays)+.016,v=u+span-.032;
        strip(u,v,.964,top-.058,.003,wood);
        // A mitred rebate with one catching edge. The thin upper rail
        // continues right through the uprights like a string inlay.
        strip(u,v,.964,.982,.0045,edge);
        strip(u,u+.013,.983,top-.078,.0045,mul(trim,.6));
        strip(v-.021,v,.983,top-.078,.0045,dark);
        strip(u,v,top-.078,top-.058,.0045,dark);
      }
      strip(a,b,top-.044,top-.022,.0033,edge,BRASS);
      strip(a,b,top-.016,top,.0033,mul(trim,.57));
    };
    const silk=(a,b,lo,hi,hue)=>{
      const w=b-a,mid=.5*(a+b);
      // The damask repeats at the same physical scale in every panel.
      // Negate the texture offset to keep the rug's border out of view.
      face(p(a,lo,.0018),p(b,lo,.0018),p(b,hi,.0018),p(a,hi,.0018),
        normal,hue,BROCADE,w*.578,(hi-lo)*.866,-2,-3);
      for(const [left,right] of [[a,a+.034],[b-.034,b]]){
        strip(left,right,lo,hi,.003,wood);
        strip(left+.014,right-.013,lo,hi,.0044,edge,BRASS);
      }
      for(const y of [hi-.02,lo+.02]){
        strip(a+.034,b-.034,y-.014,y+.014,.0031,mul(oak,.57));
      }
      // Blind ogee with a pair of slender, turned-in leaf tips. Draw it
      // as flat bands of marquetry, following the contour at each step.
      for(const d of [-1,1]){
        const line=(i,r)=>{
          const t=i/9;
          return p(mid+d*((w*.5-r)*(1-t)),
            hi-.48+.412*t+.055*sin(TAU*t)-t*(r-.043),.0032);
        };
        for(let i=0;i<9;i++){
          face(line(i,.043),line(i+1,.043),line(i+1,.07),line(i,.07),
            normal,edge,BRASS,w*.066,.023);
        }
        // Under the arch, a lily inlaid in pale wood: a tall middle petal and a pair that turn
        // over and hang, bound by a narrow band.
        const lie=(line,half,k)=>roomLeaf(line.map(([u,y])=>p(mid+d*u*w,hi-y,.0034)),half,normal,.002,mul(inlay,k),WOOD);
        lie([[.012,.395],[.03,.345],[.07,.302],[.118,.285],[.157,.302],[.168,.34],[.15,.372]],[.004,.007,.0115,.0165,.0175,.011,0],.9);
        lie([[.01,.412],[.022,.436],[.05,.458],[.086,.464]],[.004,.008,.0085,0],.75);
      }
      roomLeaf([.396,.36,.31,.25,.19,.14,.1].map(y=>p(mid,hi-y,.0034)),[.006,.0105,.02,.0265,.022,.011,0],normal,.0026,inlay,WOOD);
      roomLeaf([.41,.44,.48,.505].map(y=>p(mid,hi-y,.0034)),[.005,.0095,.0075,0],normal,.002,mul(inlay,.85),WOOD);
      strip(mid-.026,mid+.026,hi-.411,hi-.397,.0066,mul(inlay,.8));
    };
    return {dado,silk};
  };
  const back=panel([0,0,-5.552],X,Z),left=panel([-3.262,0,0],Z,X);
  const front=panel([0,0,-.328],X,mul(Z,-1));
  const right=panel([3.262,0,0],Z,mul(X,-1));
  back.dado(-1.194,1.294,5,1.382);
  back.dado(1.409,2.491,2,1.382);
  back.dado(2.601,3.143,1,1.382);
  back.silk(-1.187,-.238,1.387,3.814,paint);
  back.silk(1.412,2.488,1.387,3.814,mul(paint,.78));
  left.dado(-4.897,-3.903,2,1.34);
  left.dado(-3.798,-2.203,3,1.34);
  left.dado(-2.097,-1.012,2,1.34);
  left.silk(-4.891,-4.079,1.346,3.816,mul(paint,.63));
  left.silk(-2.004,-1.014,1.346,3.356,mul(paint,.89));
  right.dado(-2.685,-.833,4,1.216);
  for(const [a,b] of [[-3.138,-1.088],[1.088,3.138]])front.dado(a,b,4,1.128);
  // The back wall's dark upright stiles are already clear of the eye
  // openings. Stop the larger collar mouldings above and below them.
  for(const x of [-1.25,1.35,2.55]){
    for(const [y,w,h] of [[1.39,.109,.057],[3.813,.117,.054],[3.87,.153,.056]]){
      box(x,y,-5.497,w,h,.106,wood);
      box(x,y+.011,-5.444,w-.01,.009,.013,edge,BRASS);
    }
    for(const d of [-1,1]){
      const a=[x+.031*d,1.42,-5.463];
      tube(a,[a[0],3.787,a[2]],.008,.008,edge,BRASS,4);
    }
  }
  // A bead along the top of the baseboards and a shoe where they meet the floor.
  const skirting=(a,b,n)=>{
    for(const [y,w,h,k] of [[.945,.013,.014,.5],[.816,.017,.03,.3]]){
      const q=p=>at(at(p,Y,y),n,.0245+w*.5);
      beam(q(a),q(b),h,w,mul(oak,k));
    }
  };
  for(const [a,b] of [[-3.15,-.725],[.725,3.15]])skirting([a,0,-.3225],[b,0,-.3225],mul(Z,-1));
  skirting([-3.2425,0,-.45],[-3.2425,0,-5.44],X);skirting([3.2425,0,-.45],[3.2425,0,-2.37],mul(X,-1));
  skirting([-1.62,0,-5.5575],[3.15,0,-5.5575],Z);
  // Moldings under the plates pick up the raking light from the lamp.
  for(const [a,b] of [[-3.144,-1.289],[-1.209,1.31],[1.393,2.506],[2.592,3.155]]){
    beam([a,3.894,-5.495],[b,3.894,-5.495],.058,.109,wood);
    beam([a,3.929,-5.432],[b,3.929,-5.432],.026,.028,edge,BRASS);
  }
  // A narrow lip below the mirror bridges the two bays. It deliberately
  // ends well below the silver to avoid changing the reflected image.
  box(.25,1.646,-5.511,.543,.042,.084,wood);
  for(const d of [-1,1]){
    const x=.25+d*.227;
    beam([x,1.615,-5.54],[x,1.685,-5.459],.041,.038,edge);
  }
}

// The clock is still small and mechanical. The carved pediment and the
// two side columns only attach to the case, leaving the dial and entire
// swing of the pendulum exposed.
function clockCabinet(){
  const walnut=tint(0x50302b),gilt=tint(0xc68d55);
  const p=(u,y,x=-3.047)=>[x,y,-3.85+u];
  // Ebonised backing to set off the moving rod, thin enough to
  // leave the bob and the graduation marks clear of one another.
  const rail=[[.109,2.347],[.109,2.649],[.106,2.671],[.093,2.689],[.06,2.707],[.029,2.743]];
  const panel=(i,s)=>p(s*rail[i][0],rail[i][1],-3.0488),ebony=tint(0x28181a);
  for(let i=1;i<rail.length;i++){
    const a=panel(i-1,-1),b=panel(i,-1),c=panel(i,1),d=panel(i-1,1);
    for(const q of [a,b,c,a,c,d])V(q,X,q[1],q[2],ebony,WOOD);
  }
  // A pressed flower at twelve o'clock.
  const flower=p(0,3.124,-3.05);
  for(let i=0;i<6;i++){
    const a=i*PI/3,d=[0,cos(a),sin(a)];
    carvedLeaf(at(flower,d,.006),at(flower,d,.036),mul(cross(X,d),.008),.005,X,mul(gilt,.8));
  }
  roomBoss(flower,mul(Y,.009),mul(Z,.009),mul(X,.008),gilt);
  for(const d of [-1,1]){
    roomPipe(rail.map(([z,y])=>p(d*z,y,-3.047)),.0034,mul(gilt,.7),BRASS,5);
    const tip=(z,y)=>p(d*z,y,-3.05);
    roomLeaf([tip(.033,3.123),tip(.065,3.116),tip(.114,3.091),tip(.144,3.062)],
      [0,.011,.009,0],X,.004,gilt);
    const z=-3.85+d*.176;
    // A knopped post on a square shoe, with an ebonised shaft.
    const foot=[-3.067,2.329,z];
    lathe(foot,[[.03,0],[.03,.055],[.019,.078],[.023,.107],
      [.014,.142],[.014,.766],[.029,.796],[.033,.836]],7,walnut,WOOD);
    for(const h of [.044,.114,.787,.831]){
      tube(at(foot,Y,h-.006),at(foot,Y,h+.006),.027,.027,gilt,BRASS,7);
    }
    // A narrow plaque over the arch spring, repeated at the foot.
    for(const h of [2.349,3.155]){
      tube(p(d*.18,h,-3.08),p(d*.18,h,-3.034),.019,.009,gilt,BRASS,6,true);
    }
    const finial=[-3.099,3.222,z];
    lathe(finial,[[.025,0],[.03,.043],[.013,.059],[.036,.088],
      [.021,.109],[0,.171]],7,gilt,BRASS);
    // Flank the little gold arch with a pair of cast leaves.
    carvedLeaf(p(0,3.329),p(d*.118,3.263),[0,.014,d*.019],.014,X,gilt);
  }
  // A triangular shadow board seated firmly on the cornice.
  for(const q of [p(-.171,3.237,-3.059),p(0,3.338,-3.059),p(.171,3.237,-3.059)]){
    V(q,X,q[1],q[2],walnut,WOOD);
  }
  lathe(p(0,3.323,-3.105),[[.037,0],[.015,.054],[.043,.087],[.021,.112],
    [.02,.141],[0,.201]],8,walnut,WOOD);
  tube(p(0,3.277,-3.062),p(0,3.277,-3.031),.033,.022,gilt,BRASS,8,true);
  tube(p(0,3.277,-3.031),p(0,3.277,-3.019),.023,.013,claret,GARNET,8,true);
  // Brackets beneath the case. The rounded bottom stops short of the
  // loose pendulum even when viewed from directly underneath.
  for(const d of [-1,1]){
    const u=d*.116;
    beam(p(u,2.256,-3.069),p(u,2.138,-3.155),.034,.044,walnut);
    roomTimber(-3.154,2.21,-3.85+u,.031,.142,.038,walnut);
    tube(p(u,2.183,-3.138),p(u,2.183,-3.119),.013,.008,gilt,BRASS,5,true);
  }
  roomTimber(-3.104,2.261,-3.85,.132,.036,.32,walnut);
  lathe(p(0,2.121,-3.109),[[0,0],[.031,.039],[.02,.062],
    [.044,.087],[.051,.128]],8,gilt,BRASS);
  // The ferrule covers the moving rod without touching the rim. The
  // small swing scale behind the bob follows its pivot, not the dial.
  roomTimber(-3.041,2.752,-3.85,.024,.023,.072,walnut);
  tube(p(0,2.752,-3.033),p(0,2.752,-3.026),.01,.008,gilt,BRASS,8,true);
  const scale=(t,r)=>at(pendulumPivot,[0,-cos(t),sin(t)],r);
  const mark=(t,r)=>at(scale(t,r),X,-.006);
  for(let i=-6;i<=6;i++){
    const t=i*.031;
    if(i!==6)tube(mark(t,.454),mark(t+.031,.454),.002,.002,gilt,BRASS,4);
    tube(mark(t,.454),mark(t,i%3?.446:.437),.002,.0016,gilt,BRASS,4);
  }
}

// A gallery across the open side of the loft. Its end post stops short
// of the ladder. Keep an opening in the middle to see the little lamp,
// and leave clear air under the header for all five hanging bats.
function loftGallery(){
  const walnut=tint(0x664532),bronze=tint(0x97673d),railZ=-1.912;
  const p=(x,y,dz=0)=>[x,y,railZ+dz];
  for(const side of [-1,1]){
    const u=x=>side*x;
    for(const x of [.694,1.732]){
      const foot=p(u(x),3.645);
      post(foot[0],3.978,railZ,.083,.667,.081,walnut);
      roomTimber(foot[0],3.742,railZ,.106,.188,.106,mul(walnut,.69));
      for(const h of [.18,.516,.624]){
        box(foot[0],3.645+h,railZ,.111,.019,.111,bronze,BRASS);
      }
      lathe(at(foot,Y,.652),[[.069,0],[.057,.043],[.026,.057],[.064,.102],
        [.052,.146],[0,.206]],7,walnut,WOOD);
    }
    const x=u(1.216);
    box(x,3.725,railZ,.998,.082,.073,walnut);
    box(x,4.215,railZ,1.018,.083,.088,walnut);
    box(x,4.259,railZ,.959,.022,.112,mul(trim,.72));
    box(x,4.173,railZ-.049,.958,.018,.024,bronze,BRASS);
    // Routed splats. The open centres are holes in the mesh, not dark
    // marks on a flat board. Each side is sawn to the same template.
    for(let i=0;i<5;i++){
      const cx=u(.837+i*.187);
      const profile=[[.052,3.762,0],[.072,3.805,.015],[.057,3.889,.03],
        [.034,3.987,.002],[.072,4.071,.027],[.029,4.176,0]];
      for(const d of [-1,1])for(let j=1;j<profile.length;j++){
        const q=(idx,inner,sign)=>{
          const [w,y,gap]=profile[idx];
          return p(cx+d*(inner?gap:w),y,sign*.02);
        };
        // Only the side toward the room can be seen from below.
        face(q(j-1,false,-1),q(j,false,-1),q(j,true,-1),q(j-1,true,-1),mul(Z,-1),walnut,WOOD,.074,.039,i*.24,j*.21);
        for(const inner of [true,false]){
          const a=q(j-1,inner,-1),b=q(j,inner,-1);
          const n=norm(mul(cross(sub(b,a),Z),inner?-d:d));
          face(a,b,q(j,inner,1),q(j-1,inner,1),n,inner?bronze:dark,WOOD,.077,.04);
        }
      }
      box(cx,3.984,railZ,.083,.026,.052,bronze,BRASS);
    }
    // Carved facings on the existing header beam, behind the roosts.
    const end=u(1.698);
    beam(p(end,3.574,-.118),p(0,3.574,-.118),.023,.023,bronze,BRASS);
    beam(p(end,3.462,-.118),p(0,3.462,-.118),.016,.014,mul(bronze,.6),BRASS);
    // Bead and reel cut along the beam, most of its gilding long gone.
    for(let i=0;i<11;i++){
      const gilt=mul(lerp(walnut,agedGold,rnd(.15,.8)),.85),c=p(u(.077+.1545*i),3.518,-.117);
      roomBoss(c,[.049,0,0],[0,.0215,0],[0,0,-.017],gilt,BRASS,8,2);
      for(const d of [-1,1])roomBoss(at(c,X,d*.0625),[.0065,0,0],[0,.0215,0],[0,0,-.012],mul(gilt,.7),BRASS,4,1);
    }
  }
  // A fringed blanket over the right rail. Follow the rounded crown
  // from the shorter hanging end to the longer fringed end.
  const fold=(u,v)=>{
    const x=1.203+.59*(u-.5),wave=.008*cos(u*7*PI+v*.32);
    const crest=(v>=0&&v<=1);
    // Seat the middle fold on the rail rather than leaving a band
    // of daylight under the blanket in the reflection.
    if(crest)return p(x,4.27+.003*sin(PI*v)+wave*.36,.076-.152*v);
    const f=abs(v<0?v:v-1),s=v<0?1:-1;
    const fall=f*(v<0?.289:.527)+f*(.021*sin(3*PI*u)+.025*u);
    return p(x,4.27+wave*(.36+.64*f)-fall,s*(.076+(.061+wave*4)*f));
  };
  const rows=[-1,-.89,-.32,0,.5,1,1.24,1.62,1.928,2];
  const length=v=>v<0?.289*(1+v):v<=1?.289+.152*v:.441+.527*(v-1),wool=mul(claret,.91);
  // Measured along its own length, so the weave does not stretch over the crown.
  const lies=v=>{let k=1;while(length(rows[k])<v-1e-6&&k<rows.length-1)k++;return mix(rows[k-1],rows[k],(v-length(rows[k-1]))/(length(rows[k])-length(rows[k-1])))};
  roomSheet((u,v)=>fold(u,lies(v)),roomSteps(18),rows.map(length),(u,v)=>{const k=lies(v);return k<0?Z:k>1?[0,0,-1]:Y},
    wool,i=>i===1||i===18?CLOTH:BROCADE,.324,1/.968);
  // Knotted tassels along the long end, a few of them pulled out.
  for(let i=0;i<26;i++){
    const h=rnd(.045,.075),k=rnd(-.01,.01);
    if(i===7||i===18||i===19)continue;
    const a=at(fold((i+.5)/26,2),Y,.004),q=[a[0]+k,a[1]-h,a[2]];
    const hue=mul(agedGold,rnd(.5,.8));
    roomPipe([a,lerp(a,q,.25),q],t=>t<.1?.003:t<.8?.0075:.0095,hue,CLOTH,3);
  }
  // A band of stock and iron at the top of the ladder. A handhold
  // follows the rake and returns to the beam at either end.
  for(const d of [-1,1]){
    const x=-2.30+.25*d;
    const rail=(y,z)=>at(ladderAt(x+d*.03,y),Z,z);
    const path=[rail(3.951,0),rail(3.99,-.084),rail(4.303,-.084),rail(4.341,0)];
    wire(path,.016,bronze,BRASS,6);
    for(const y of [3.951,4.341]){
      const q=rail(y,0);
      tube(at(q,X,-.009*d),at(q,X,.016*d),.029,.021,steel,IRON,7,true);
    }
  }
}

// A small run of transfer-printed tiles on the chimney breast. Each
// rosette is eight cream petals in a ring, with a brass pin at the join.
// The worn, darker ones sit beside the smoke-blackened firebox.
function hearthFittings(){
  const center=-3.565,glaze=tint(0x265053),ivory=tint(0xdcb97e);
  const N=mul(X,-1),bronze=tint(0xa77440),wood=tint(0x5c3629);
  const p=(u,y,x)=>[x,y,center+u];
  const tile=(u,y,x,size,light)=>{
    const jade=mul(glaze,light*rnd(.62,1.12)),side=size*.476,worn=rnd(.7,1.05);
    const q=(a,b,f=0)=>p(u+a*size,y+b*size,x-f);
    // Set edge to edge between their beads, so only the glazed faces show.
    showing(n=>n[0]<-.5,()=>box(x+.013,y,center+u,.028,side*2,side*2,mul(jade,.8),ROCK));
    face(q(-.43,-.43,.0022),q(.43,-.43,.0022),q(.43,.43,.0022),q(-.43,.43,.0022),
      N,jade,GARNET,size,size);
    // Printed in cream slip: a rosette in a ring, and a quarter round in each corner that
    // the next tile carries on. The slip lies a hair above the glaze.
    const f=mul(ivory,light*.78*worn);
    const arc=(cx,cy,r0,r1,a0,a1,n)=>{
      for(let i=0;i<n;i++){
        const a=mix(a0,a1,i/n),b=mix(a0,a1,(i+1)/n),e=(r,t)=>q(cx+r*cos(t),cy+r*sin(t),.0036);
        if(r0)face(e(r0,a),e(r1,a),e(r1,b),e(r0,b),N,f,CLOTH,.01,.01,a,r0);
        else for(const v of [e(0,a),e(r1,b),e(r1,a)])V(v,N,a,v[1],f,CLOTH);
      }
    };
    arc(0,0,.313,.338,0,TAU,16);
    for(const cx of [-1,1])for(const cy of [-1,1]){
      const mid=atan2(-cy,-cx);
      arc(cx*.43,cy*.43,.112,.135,mid-PI/4,mid+PI/4,2);
      arc(cx*.43,cy*.43,0,.062,mid-PI/4,mid+PI/4,1);
    }
    for(let i=0;i<8;i++){
      const a=i*PI/4,big=i%2===0,w=big?.075:.045,t=[-sin(a),cos(a)];
      const e=(r,k,h=.004)=>q(r*cos(a)+t[0]*k,r*sin(a)+t[1]*k,h);
      if(big){
        // A petal with its midrib raised, round at the shoulder.
        const rim=[[.05,0],[.165,.95],[.255,.8],[.305,0]].map(([r,k])=>[r,k*w]);
        for(const d of [-1,1])for(let j=1;j<4;j++){
          const b=e(rim[j-1][0],d*rim[j-1][1]),c=e(rim[j][0],d*rim[j][1]),o=e(.195,0,.0062),n=norm(cross(sub(c,b),sub(o,b)));
          for(const v of n[0]<0?[b,c,o]:[c,b,o])V(v,n[0]<0?n:mul(n,-1),v[2],v[1],f,CLOTH);
        }
      }else face(e(.06,0),e(.16,w),e(.226,0),e(.16,-w),N,mul(f,.72),CLOTH,.02,.01);
    }
    roomBoss(q(0,0,.004),[0,0,size*.034],[0,size*.034,0],[-size*.022,0,0],bronze,BRASS,6,1);
  };
  for(const d of [-1,1]){
    const z=center+d*.444;
    // Two narrow tiled fields flank the cameo. A beaded inner edge
    // separates the bright colours from her paper silhouette.
    box(2.202,2.431,z,.025,1.04,.199,mul(tar,.58),ROCK);
    for(let i=0;i<6;i++)tile(.444*d,2.009+.169*i,2.163,.169,.89);
    for(const off of [-.091,.091]){
      const a=[2.172,1.905,z+off];
      tube(a,at(a,Y,1.053),.012,.012,bronze,BRASS,5);
    }
    // A return along the side edge of the projecting stone cap.
    box(2.55,2.975,center+d*.573,.687,.059,.111,wood);
    box(2.529,2.932,center+d*.617,.697,.027,.034,bronze,BRASS);
    // Cast ornaments carry the shelf and mask the ends of the diagonal
    // wooden struts. Their heel rests against the old jamb stones.
    const heel=d*.534;
    const points=[];
    for(let i=0;i<=10;i++){
      const a=i*PI/20;
      points.push(p(heel,1.493+.296*sin(a),1.954+.204*cos(a)));
    }
    roomPipe(points.filter((_,i)=>i%2===0),.022,bronze,BRASS,6);
    for(const off of [-.021,.021]){
      const u=heel+off;
      tube(p(u,1.724,2.09),p(u,1.79,2.002),.013,.014,steel,IRON,5);
    }
    box(2.187,1.153,center+.447*d,.08,.59,.121,mul(tar,.88),ROCK);
    for(let i=0;i<4;i++)tile(.447*d,.937+.145*i,2.134,.124,.52);
    // Heel plates at the two spring points of the arch.
    box(2.155,1.473,center+.452*d,.081,.028,.158,bronze,BRASS);
  }
  roomTimber(2.18,2.974,center,.153,.068,1.274,wood);
  box(2.142,2.932,center,.116,.022,1.207,bronze,BRASS);
  for(let j=-6;j<=6;j++){
    box(2.132,2.901,center+j*.089,.043,.042,.064,mul(wood,j%2?.91:1.21));
  }
  // A little crown above the portrait, cut down to the narrow throat
  // of the chimney and braced on the cornice.
  showing(n=>n[0]<.5,()=>carvedBend(14,.83,.021,.019,wood,(f,x,y)=>{
    const t=1-abs(2*f-1);
    return p(.68*f-.34,3.008+.212*t*t+y*hypot(1,.424*t/.34),2.158+x);
  }));
  for(const d of [-1,1]){
    carvedLeaf(p(d*.205,3.006,2.158),p(d*.061,3.088,2.158),
      [0,.031,-d*.019],.019,N,agedGold);
  }
  tube(p(0,3.008,2.158),p(0,3.27,2.158),.031,.018,bronze,BRASS,7);
  carvedLeaf(p(0,3.074,2.143),p(0,3.292,2.143),[0,0,.061],.032,N,claret,GARNET);
  // Projecting ogee lip, acanthus fan and the small brass catches on
  // the shelf front. Leave the objects on its upper surface untouched.
  box(1.967,1.893,center,.028,.02,1.398,bronze,BRASS);
  roomTimber(1.984,1.791,center,.116,.025,1.252,wood);
  // Egg and dart along the shelf front, rubbed back to the wood on the proudest eggs.
  for(let j=-13;j<=13;j++){
    const u=j*.0497,rub=rnd(.55,1);
    roomBoss(p(u,1.8605,1.9705),[0,0,.0155],[0,.0222,0],[-.0135,0,0],mul(lerp(tint(0x6b4630),agedGold,rub),.85),BRASS,7,2);
    if(j<13)roomBoss(p(u+.0248,1.858,1.9705),[0,0,.0036],[0,.0235,0],[-.0075,0,0],mul(bronze,.8),BRASS,4,1);
  }
  for(const h of [1.8315,1.8872])beam(p(-.686,h,1.9675),p(.686,h,1.9675),.0065,.012,mul(bronze,.85),BRASS);
  // A bed of ironstone in front of the dogs. Tile only the visible
  // apron. The embers, kettle and retaining bars remain in view.
  for(let j=-3;j<=3;j++){
    for(let i=0;i<2;i++){
      const x=1.859+i*.14,u=.139*j;
      const point=(dx,dz)=>p(u+dz,.865,x+dx);
      showing(n=>n[1]>.5,()=>box(x,.86,center+u,.135,.009,.134,(i+j)%2?mul(glaze,.6):mul(wood,.8),ROCK));
      const slip=mul(ivory,.3*rnd(.6,1.1));
      for(let k=0;k<4;k++){
        const a=k*PI/2+PI/4,e=(r,t)=>point(r*cos(t),r*sin(t));
        const w=mul(dir(a+PI/2),.0125),mid=e(.028,a);
        face(e(.012,a),add(mid,w),e(.05,a),sub(mid,w),Y,slip,ROCK,.04,.02);
        for(let b=0;b<2;b++){
          const c0=k*PI/2+b*PI/4,c1=c0+PI/4;
          face(e(.0535,c0),e(.0575,c0),e(.0575,c1),e(.0535,c1),Y,slip,ROCK,.01,.01);
        }
      }
    }
  }
  // A low brass fender closes the apron: a moulded foot, turned bars, a round rail carried
  // back to the stones in one piece, and a ball on each corner. It stays below the fire.
  const brass=tint(0xa9763f),rail=h=>[[2.158,h,center-.481],[1.83,h,center-.481],[1.803,h,center-.476],[1.796,h,center-.452],
    [1.796,h,center+.452],[1.803,h,center+.476],[1.83,h,center+.481],[2.158,h,center+.481]];
  roomPipe(rail(.972),.0105,brass,BRASS,8);
  roomPipe(rail(.8765),.0068,brass,BRASS,5);
  roomPipe(rail(.8665),.0125,steel,IRON,4);
  const bar=(x,u)=>roomPipe([.874,.904,.936,.966].map(h=>p(u,h,x)),t=>t>.2&&t<.8?.0075:.0036,brass,BRASS,3);
  for(let k=-8;k<=8;k++)bar(1.796,k*.0508);
  for(const d of [-1,1]){
    for(let k=0;k<5;k++)bar(1.87+k*.058,d*.481);
    roomLathe(p(d*.4785,.86,1.8),[[.032,0],[.03,.011,1],[.0135,.022],[.0125,.05],[.0165,.094],[.0195,.107],[.0195,.1175,1],
      [.0095,.125],[.0195,.1345],[.0265,.148],[.0245,.165],[.0145,.1765],[0,.184]],10,brass);
  }
  fireIrons();
}

// The stand, scoop, poker and pair of tongs all sit within the stone
// hearth's existing floor space. Leave room to walk around either side.
function fireIrons(){
  const iron=tint(0x3d342d),bronze=tint(0x9b663d);
  const base=[2.051,.86,-3.971];
  const p=(u,h,v=0)=>add(base,[v,h,u]);
  lathe(base,[[0,0],[.071,0],[.069,.014],[.052,.031],[.027,.04],
    [.019,.069],[.012,.586],[.029,.611],[.024,.636],[0,.646]],9,iron);
  tube(p(-.087,.592),p(.088,.592),.009,.009,bronze,BRASS,7,true);
  for(const u of [-.065,0,.065]){
    const rod=h=>p(u,h,-.034);
    const ring=[];
    for(let i=0;i<=10;i++)ring.push(p(u+.021*sin(i*TAU/10),.604+.026*cos(i*TAU/10),-.036));
    roomPipe(ring,.0048,bronze,BRASS,4);
    tube(p(u,.625),p(u,.625,-.048),.007,.007,bronze,BRASS,5,true);
    tube(p(u,.625),p(u,.592),.008,.008,bronze,BRASS,5);
    roomLathe(rod(.468),[[.0135,.002],[.0135,.011,1],[.0085,.018],[.0115,.05],[.0095,.08],[.0155,.097],[.006,.113]],8,bronze);
    const end=u===0?.121:.086;
    tube(rod(.47),rod(end),.006,.005,iron,IRON,6);
    if(u<0){
      tube(rod(end),p(u,end-.023,-.063),.006,0,iron,IRON,6);
    }else if(u>0){
      const point=(w,h)=>p(u+w,h,-.034);
      for(const s of [-1,1]){
        wire([point(0,.312),point(.023*s,.173),point(.02*s,.091),
          point(.009*s,.072)],.004,iron,IRON,4);
      }
    }else{
      const edge=(s,h,k)=>p(.029*s,h,-.035-k);
      face(edge(-1,.051,.02),edge(1,.051,.02),edge(.7,.158,0),edge(-.7,.158,0),
        norm([-1,.187,0]),iron,IRON,.059,.11);
      for(const d of [-1,1]){
        face(edge(d,.051,.02),edge(d,.062,.031),edge(.7*d,.146,.011),
          edge(.7*d,.158,0),mul(Z,d),iron,IRON,.014,.107);
      }
    }
  }
}
