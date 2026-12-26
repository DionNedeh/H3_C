'use strict';
// The dread director. It keeps track of where the viewer is, how often they have been
// inside and come back out, and how uneasy the place has grown, and it moves the figure
// in the windows. Nothing moves while it could be seen: every change waits until the
// places it leaves and the places it goes are both out of sight.
// Nothing here draws a random number, so the presets and ?still stay exactly as they were.

// Zones, from PLAN.md section 4.1. The side clearing counts as trail.
function zoneAt(x,z){
  if(z<-.32&&z>=-5.57&&abs(x)<=3.28)return 'INTERIOR';
  if(z>=-.32&&z<=.05&&abs(x)<=.65)return 'THRESHOLD';
  if(z>.05&&z<=1.85&&abs(x)<=3.45)return 'PORCH';
  if(z>1.85&&z<=3.35&&abs(x)<=1.05)return 'STEPS';
  return 'TRAIL';
}

// The cabin's walls and floors are axis-aligned boxes. The gables and roof are
// sets of half-spaces [a, b], inside where a·p <= b. Every piece is shrunk by 2 cm
// so a sight line that grazes an edge counts as seen. Thin or moving things (curtains, the
// door, furniture, the porch roof) are left out on purpose:
// a missing occluder can only make a change wait longer, never let one be seen.
const SHRINK=.02;
const convex=planes=>planes.map(([a,b])=>[a,b-SHRINK*hypot(...a)]);
function cuboid(x0,x1,y0,y1,z0,z1){
  return [x0+SHRINK,y0+SHRINK,z0+SHRINK,x1-SHRINK,y1-SHRINK,z1-SHRINK];
}
// A wall slab cut round its openings, split the same way wallWithOpening builds it.
// along is 0 for a wall running in x, 2 for one running in z.
function wallPieces(center,along,length,height,depth,openings){
  const L=length/2,H=height/2,cuts=[-L,L],out=[];
  for(const [a,,w] of openings)cuts.push(clamp(a-w/2,-L,L),clamp(a+w/2,-L,L));
  cuts.sort((p,q)=>p-q);
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i],mid=(a+b)/2;
    if(b-a<1e-4)continue;
    let spans=[[-H,H]];
    for(const [oa,ob,w,h] of openings)if(abs(mid-oa)<w/2)
      spans=spans.flatMap(([s,e])=>[[s,min(e,ob-h/2)],[max(s,ob+h/2),e]]).filter(([s,e])=>e-s>1e-4);
    for(const [s,e] of spans){
      const y0=center[1]+s,y1=center[1]+e,d=depth/2;
      out.push(along===0?cuboid(center[0]+a,center[0]+b,y0,y1,center[2]-d,center[2]+d)
                        :cuboid(center[0]-d,center[0]+d,y0,y1,center[2]+a,center[2]+b));
    }
  }
  return out;
}
const cabinSolids=(()=>{
  const out=[],slopes=[];
  const open=(id,c,axis)=>{const o=windows[id];return [o.p[axis]-c,o.p[1]-2.37,o.w,o.h]};
  for(const d of [-1,1]){
    out.push(...wallPieces([2.082*d,2.37,-.19],0,2.984,3.34,.24,[open(d<0?1:2,2.082*d,0)]));
    out.push(...wallPieces([3.39*d,2.37,-2.87],2,5.65,3.34,.22,d<0?[open(6,-2.87,2)]:[open(4,-2.87,2),open(5,-2.87,2)]));
    // The door jambs.
    out.push(cuboid(d*.657-.0725,d*.657+.0725,.774,3.164,-.088,.132));
    out.push(cuboid(d*.581-.0275,d*.581+.0275,.784,3.154,-.168,.022));
  }
  out.push(cuboid(-.645,.645,3.14,4.08,-.235,-.065));          // over the door
  out.push(cuboid(-3.485,3.485,.615,4.025,-5.69,-5.57));       // the back wall
  // Gables: boards from y = 4 up to 7.127 - 0.857|x|. The front one is cut round Window 3.
  const gable=(z0,z1,extra=[])=>convex([[[0,-1,0],-4],[[.857,1,0],7.127],[[-.857,1,0],7.127],[Z,z1],[[0,0,-1],-z0],...extra]);
  const o=windows[3],a=o.w/2,y0=o.p[1]-o.h/2,y1=o.p[1]+o.h/2;
  slopes.push(gable(-5.786,-5.671));
  slopes.push(gable(-.0455,.0695,[[X,-a]]),gable(-.0455,.0695,[[[-1,0,0],-a]]));
  slopes.push(gable(-.0455,.0695,[[X,a],[[-1,0,0],a],[Y,y0]]),gable(-.0455,.0695,[[X,a],[[-1,0,0],a],[[0,-1,0],-y1]]));
  // The roof deck on each side, as roof() lays it.
  const len=hypot(4.059,3.516),peak=[0,7.198,-2.87];
  for(const d of [-1,1]){
    const down=norm([d*4.059,-3.516,0]);
    let n=norm(cross(Z,down));if(n[1]<0)n=mul(n,-1);
    const c=at(peak,down,len/2);
    slopes.push(convex([[n,dot(n,c)+.054],[mul(n,-1),.054-dot(n,c)],[down,dot(down,c)+len/2],[mul(down,-1),len/2-dot(down,c)],
      [Z,-2.87+3.48],[[0,0,-1],2.87+3.48]]));
  }
  // The boards nailed over Window 5 inside, each one alone so the gaps stay open.
  for(let i=0;i<7;i++){const y=1.42+i*.205;out.push(cuboid(3.22,3.25,y-.0975,y+.0975,-4.96,-3.82))}
  out.push(cuboid(-3.27,3.19,3.6,3.65,-2,-.33));              // the loft floor
  out.push(cuboid(-3.28,3.28,.74,.8,-5.57,-.31));              // the room's floor
  out.push(cuboid(-3.5,3.5,.01,.61,-5.675,-.045));             // the footing under it
  out.push(cuboid(-3.6,3.6,.71,.785,-.25,2.05));               // the porch deck
  return {boxes:out,slopes};
})();
// Does the open segment a-b pass through any solid piece of the cabin?
function segmentHitsCabinWall(a,b){
  const d=sub(b,a);
  // Clip both planes of each box axis at once. Keep the same nearly
  // parallel test and open ends as for the general half-spaces below.
  boxes:for(const box of cabinSolids.boxes){
    let t0=1e-4,t1=1-1e-4;
    for(let i=0;i<3;i++){
      const den=d[i],lo=box[i]-a[i],hi=box[i+3]-a[i];
      if(abs(den)<1e-9){
        if(lo>0||hi<0)continue boxes;
      }else{
        t0=max(t0,(den>0?lo:hi)/den);
        t1=min(t1,(den>0?hi:lo)/den);
        if(t0>t1)continue boxes;
      }
    }
    return true;
  }
  outer:for(const solid of cabinSolids.slopes){
    let t0=1e-4,t1=1-1e-4;
    for(let i=0;i<solid.length;i++){
      const plane=solid[i],n=plane[0];
      const den=dot(n,d),num=plane[1]-dot(n,a);
      if(abs(den)<1e-9){if(num<0)continue outer;}
      else if(den>0)t1=min(t1,num/den);
      else t0=max(t0,num/den);
      if(t0>t1)continue outer;
    }
    return true;
  }
  return false;
}
// The camera as the renderer sees it this frame, with a margin round the frustum.
function sightOf(eye,forward,fov,aspect){
  const right=norm(cross(forward,Y)),up=cross(right,forward),t=Math.tan(fov/2);
  return {eye,forward,right,up,tv:t*1.1+.04,th:t*aspect*1.1+.04,inside:inRoom(eye[0],eye[2])};
}
function inView(p,s,height=p[1]){
  const x=p[0]-s.eye[0],y=height-s.eye[1],z=p[2]-s.eye[2];
  const f=s.forward,r=s.right,u=s.up,depth=x*f[0]+y*f[1]+z*f[2];
  return depth>.01&&abs(x*r[0]+y*r[1]+z*r[2])<=depth*s.th&&abs(x*u[0]+y*u[1]+z*u[2])<=depth*s.tv;
}
// PLAN.md's sightline rule: a point counts as observed if it is in the frustum and no wall
// stands between it and the eye. It is also observed if it could show in a reflection: the
// puddles while the viewer is outside, or the back-wall mirror while they are in the room.
// Some things show in only one of these, so a test can ask about some passes alone.
const MAIN=1,PUDDLE=2,ROOM=4,EVERY=7;
const seenDirect=(p,s)=>inView(p,s)&&!segmentHitsCabinWall(s.eye,p);
function seenInRoomMirror(p,s){
  const e=s.eye;
  if(!s.inside||e[2]<=mirrorZ)return false;
  const z=2*mirrorZ-p[2],t=(mirrorZ-e[2])/(z-e[2]);
  const x=mix(e[0],p[0],t),y=mix(e[1],p[1],t);
  return abs(x-mirrorAt[0])<.31&&abs(y-mirrorAt[1])<.41&&inView([x,y,mix(e[2],z,t)],s);
}
function seenInPuddle(p,s){
  const e=s.eye;
  if(s.inside||e[1]<=0||p[1]<=0)return false;
  const t=e[1]/(e[1]+p[1]),g=[mix(e[0],p[0],t),mix(e[1],-p[1],t),mix(e[2],p[2],t)];
  return g[0]>-12&&g[0]<13&&g[2]>-5&&g[2]<19&&inView(g,s)&&!segmentHitsCabinWall(e,g)&&!segmentHitsCabinWall(g,p);
}
function isPointObserved(p,s,passes=EVERY){
  return !!(passes&MAIN&&seenDirect(p,s)||passes&ROOM&&seenInRoomMirror(p,s)||passes&PUDDLE&&seenInPuddle(p,s));
}
const anyObserved=(points,s,passes=EVERY)=>points.some(p=>isPointObserved(p,s,passes));

// Rigid placements, column-major like everything the renderer takes.
const translation=p=>[1,0,0,0,0,1,0,0,0,0,1,0,p[0],p[1],p[2],1];
function rotation(axis,a){
  const c=cos(a),s=sin(a);
  if(axis===0)return [1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1];
  if(axis===1)return [c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1];
  return [c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1];
}
const transformPoint=(m,p)=>[0,1,2].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);
// Rotation by a about the unit axis k (right-handed), and a placement that turns by a
// about the line through p along k.
function axisRotation(k,a){
  const c=cos(a),s=sin(a),t=1-c,[x,y,z]=k;
  return [t*x*x+c,t*x*y+s*z,t*x*z-s*y,0, t*x*y-s*z,t*y*y+c,t*y*z+s*x,0, t*x*z+s*y,t*y*z-s*x,t*z*z+c,0, 0,0,0,1];
}
function turnOn(p,k,a){
  // Turning about p only changes the translation column of the rotation.
  // Accumulate into Float32 just as product() does, including each rounding.
  const r=axisRotation(k,a),m=new Float32Array(16);
  for(let i=0;i<12;i++)m[i]+=r[i];
  for(let i=0;i<3;i++){
    m[12+i]-=r[i]*p[0];
    m[12+i]-=r[i+4]*p[1];
    m[12+i]-=r[i+8]*p[2];
    m[12+i]+=p[i];
  }
  m[15]=1;
  return m;
}

// Where the figure can stand. It faces local +Z; yaw turns that toward +X.
// Window 1: behind the left half of the window, where the painted figure used to be.
// Attic: on the loft behind the gable window, its head bowed toward the porch.
// Window 5: in the gap between the glass and the boards nailed over it inside.
// Two places show it only in a reflection (draw says which passes draw it): on the porch
// beside the lantern, seen only in the puddles, and in the doorway, seen only in the room's
// mirror. Neither stands behind a pane.
const watcherSpots={
  WINDOW_1:{at:[-2.59,.8,-.52],yaw:0,pitch:0,roll:0,pane:1,draw:EVERY},
  WINDOW_1_TILT:{at:[-2.59,.8,-.52],yaw:0,pitch:0,roll:-.19,pane:1,draw:EVERY},
  ATTIC_3:{at:[.25,3.65,-.62],yaw:0,pitch:.26,roll:0,pane:3,draw:EVERY},
  WINDOW_5:{at:[3.44,.8,-4.6],yaw:PI/2,pitch:0,roll:0,pane:5,draw:EVERY},
  REFLECTION_ONLY:{at:[-1.42,.827,.78],yaw:0,pitch:.12,roll:0,pane:0,draw:PUDDLE},
  MIRROR_DOORWAY:{at:[-.1,.8,-.22],yaw:PI,pitch:.05,roll:.08,pane:0,draw:ROOM}
};
const insideStates=new Set(['ABSENT_INSIDE','MIRROR_DOORWAY']);
// Where it goes each time the viewer comes back out. After the fourth time the cycle repeats.
// REFLECTION_ONLY leaves every window empty and stands it on the porch, in the puddles only.
const exteriorSequence=['WINDOW_1_TILT','ATTIC_3','WINDOW_5','REFLECTION_ONLY'];
const watcherOutside=returns=>returns?exteriorSequence[(returns-1)%exteriorSequence.length]:'WINDOW_1';
// Points over the figure's surface that the sightline test checks: each part's center,
// the ends of its three axes and eight points between.
const figureSamples=(()=>{
  const dirs=[X,Y,Z,mul(X,-1),mul(Y,-1),mul(Z,-1)];
  for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1])dirs.push(norm([a,b,c]));
  return figureParts.map(([c,r,head])=>[head,[c,...dirs.map(d=>add(c,[d[0]*r[0],d[1]*r[1],d[2]*r[2]]))]]);
})();
function watcherPose(spot,recede=0){
  if(!recede&&spot.pose)return spot.pose;
  const body=product(translation(spot.at),product(rotation(1,spot.yaw),translation([0,0,-recede])));
  const turn=product(rotation(0,spot.pitch),rotation(2,spot.roll));
  const head=product(body,product(translation(figureNeck),product(turn,translation(mul(figureNeck,-1)))));
  const pose={body,head,samples:[]};
  if(!recede)spot.pose=pose;
  return pose;
}
function poseObserved(pose,s,passes=EVERY){
  if(!pose)return false;
  // A pose has fixed matrices. Transform only the points a sight test reaches,
  // and keep them for later views of the same pose.
  let i=0;
  for(const [head,points] of figureSamples)for(const p of points){
    pose.samples[i]??=transformPoint(head?pose.head:pose.body,p);
    if(isPointObserved(pose.samples[i],s,passes))return true;
    i++;
  }
  return false;
}
// The point on a window's pane straight in front of a head.
function paneInFront(id,p){
  const o=windows[id],axis=o.side?0:2,q=[...p];
  q[axis]=o.p[axis]+.015*(o.side||1);
  return q;
}

// The props that shift when no one is looking, phase 4.
// The rocker rolls on its rockers about their center of curvature, 1.22 m above the deck.
const rockerRadius=1.22,rockerCenter=add(rockerAt,[0,.044+rockerRadius,0]);
const rockerLocal=(x,y,z)=>add(rockerAt,add(add(mul(rockerSide,x),[0,y,0]),mul(rockerAhead,z)));
const rockerSamples=[rockerLocal(0,.5,0)];
for(const x of [-.52,0,.52])for(const y of [.05,.6,1.25])for(const z of [-.58,.58])rockerSamples.push(rockerLocal(x,y,z));
function rockerPose(theta,yaw){
  const roll=product(translation(mul(rockerAhead,rockerRadius*theta)),turnOn(rockerCenter,rockerSide,theta));
  return product(turnAbout(rockerAt,yaw),roll);
}
// Its baked shadow follows only once the deck round it is out of sight too.
const rockerShadowSamples=[...rockerSamples,...[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[rockerAt[0]+a*1.1,.83,rockerAt[2]+b*1.1])];
// The stool turns from the hearth to the doorway.
const stoolTurn=-1.39;
const stoolSamples=[stoolAt,add(stoolAt,[0,.45,0])];
for(const a of [0,stoolTurn])for(const [x,y,z] of [[-.19,.435,-.14],[.19,.435,-.14],[-.19,.435,.14],[.19,.435,.14],[-.18,0,-.12],[.18,0,.12]])
  stoolSamples.push(add(stoolAt,[x*cos(a)-z*sin(a),y,x*sin(a)+z*cos(a)]));
// The clock: how far its hands have run (radians of the minute hand, clockwise), and the
// jumps it makes after it has been watched, in minutes. A little uneven, never random.
const clockJumps=[23,31,-19,27,34,-22,18,29,-35,25];
const halfSwing=k=>.93+.16*(Math.sin(k*12.9898+.7)*43758.5453%1+1)%1;
const pendulumBob=add(pendulumPivot,[0,-.38,0]);
const clockSamples=[pendulumBob,add(pendulumBob,[0,0,.05]),add(pendulumBob,[0,0,-.05])];
for(const y of [-.13,0,.13])for(const z of [-.13,0,.13])clockSamples.push(add(clockFace,[.004,y,z]));
// Points on the front door's leaf at a given swing angle (0 is shut).
function doorSamples(angle){
  const out=[],axis=doorAxis(angle);
  for(const f of [.05,.5,.95])for(const y of [.85,1.95,3.05])
    out.push([axis[0]-cos(angle)*doorSwing.length*f,y,axis[2]-sin(angle)*doorSwing.length*f]);
  return out;
}
const doorShut=turnAbout(doorHinge,-doorRest);
// The seams: upright in the side clearing, and low under the barred door.
const seamAAt=seamRiftAt,seamBAt=[-2.3,.84,-5.44];
const seamASamples=[-1.3,-.65,0,.65,1.3].map(y=>add(seamAAt,[0,y,0]));
const seamBSamples=[-.55,0,.55].map(x=>add(seamBAt,[x,0,0]));
const birdSamples=()=>birdCenters.flatMap(c=>[c,add(c,[0,.15,0]),add(c,[0,-.1,0]),
  ...[-.09,.06,.2].flatMap(y=>[0,1,2,3,4,5,6,7].map(i=>add(c,[.28*cos(i*PI/4),y,.28*sin(i*PI/4)])))]);
// The steam over the mug, and points over every window pane, front and back, for the
// glimpse through the glass.
const vaporSamples=[0,.09,.18,.27].map(y=>add(mugAt,[0,y,0]));
const paneSamples=windows.slice(1).flatMap(o=>{
  const u=o.side?Z:X,n=o.side?mul(X,o.side):Z,c=at(o.p,n,.015);
  return [[0,0],[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>at(at(c,u,a*o.w*.48),Y,b*o.h*.48));
});
const spireSamples=()=>[2,8,14,20,26,32,38].flatMap(y=>[add(spireAt,[0,y,0]),add(spireAt,[1.4,y,0]),add(spireAt,[-1.4,y,0])]);

function dreadDirector(){
  const d={
    zone:'TRAIL',prevZone:'TRAIL',interiorVisits:0,exteriorReturns:0,dread:0,
    watcherState:'WINDOW_1',watcherSeenOutside:false,
    stormBreathTimer:-1,hush:0,
    // For the sound engine: what happened this frame, whether the clock is being watched,
    // and how close the viewer stands to the seam in the clearing (0 far, 1 at it).
    events:[],watchingClock:false,seamNear:0,rockerSwing:0,
    // What the renderer needs each frame.
    scene:{breath:[0,0,0,0],ring:[0,0,0,0],rainLag:0,stormFlow:1,
      dustLag:0,lampDim:0,coldPulse:0,dread:0,presence:0,seamA:[...seamAAt,0],seamB:[...seamBAt,0],vapor:1,glimpse:0,
      bake:{lunar:0,porch:0,room:0}},
    update
  };
  let side='out',settled=false,dwell=0,recede=0,ringSeen=false,ringAge=0,doorwayDismissed=false;
  // Their positions are final once the renderer has built the scenery.
  const presencePoints=presenceSamples(),presenceCenter=add(presenceAt,[0,1.3,0]);
  const birdPoints=birdSamples(),spirePoints=spireSamples();
  let pose;
  function show(){
    const spot=watcherSpots[d.watcherState];
    pose=spot?watcherPose(spot,recede):null;
    for(const [a,m] of [[actors.watcher,pose&&pose.body],[actors.watcherHead,pose&&pose.head]]){
      a.drawInMain=!!m&&!!(spot.draw&MAIN);
      a.drawInMirror=!!m&&!!(spot.draw&PUDDLE);
      a.drawInRoomMirror=!!m&&!!(spot.draw&ROOM);
      if(m)a.model=m;
    }
    const sc=d.scene;
    if(pose&&spot.pane){
      sc.breath=[...paneInFront(spot.pane,transformPoint(pose.head,figureParts[0][0])),1];
    }else{
      sc.breath=[0,-50,0,0];
    }
  }
  show();
  // The rocker: how far it leans, how much it swings, where in the swing, which way it faces.
  const rock={theta:0,amp:0,phase:0,yaw:0,baked:0,bakeWait:0};
  // The clock.
  const clock={run:0,amp:0,u:0,k:0,half:halfSwing(0),theta:0,held:false,watched:false,jumps:0};
  let stoolTurned=false,doorLie=false,birdState='trail',spireOn=false;
  const presence={state:'hidden',level:0,stare:0,gone:-1,dist:0};
  let seamAOn=false,seamBOn=false,steaming=true;
  // The dust's held breath: t runs through one episode, -1 between them.
  // After one ends it rests a while before it can come again.
  const still={t:-1,level:0,wait:0,rest:0};
  const holdDust=()=>{if(still.t<0&&still.rest<=0)still.t=0};
  function setBirds(state){
    birdState=state;
    for(const [a,on] of [[actors.birds,state==='trail'],[actors.birdsTurned,state==='door']])
      a.drawInMain=a.drawInMirror=a.drawInRoomMirror=on;
  }
  // cam: {eye, forward, fov (vertical, as drawn), aspect, zoom (the viewer's own fov), dt, cut}
  function update(cam){
    const {eye,dt}=cam,x=eye[0],z=eye[2],s=sightOf(eye,cam.forward,cam.fov,cam.aspect);
    const unseen=(points,passes=EVERY)=>cam.cut||!anyObserved(points,s,passes);
    d.events=[];
    const zone=zoneAt(x,z);
    if(zone!==d.zone){d.prevZone=d.zone;d.zone=zone}
    // Which side of the door the viewer is on, with room to hesitate in the doorway.
    if(z<-.15&&(zone==='THRESHOLD'||zone==='INTERIOR'))side='in';
    else if(z>.15&&zone!=='INTERIOR')side='out';
    if(zone==='INTERIOR'&&z<-.85&&!settled){settled=true;d.interiorVisits++;doorwayDismissed=false}
    if(settled&&(zone==='PORCH'||zone==='STEPS'||zone==='TRAIL')){settled=false;d.exteriorReturns++}
    let moved=false;
    // Inside, on every other visit from the third, the room's mirror shows it in the doorway
    // behind the viewer, until they turn and look there.
    const doorwayFigure=d.watcherState==='MIRROR_DOORWAY'
      ||d.interiorVisits>=3&&d.interiorVisits%2===1&&d.dread>.35&&z<-1.3;
    if(d.watcherState==='MIRROR_DOORWAY'&&pose){
      const chest=transformPoint(pose.body,[0,1.3,0]);
      if(seenDirect(chest,s)||hypot(x-chest[0],z-chest[2])<1.1)doorwayDismissed=true;
    }
    const want=side==='in'?(doorwayFigure&&!doorwayDismissed?'MIRROR_DOORWAY':'ABSENT_INSIDE')
      :watcherOutside(d.exteriorReturns);
    if(want!==d.watcherState){
      const was=watcherSpots[d.watcherState],goes=watcherSpots[want];
      const next=goes&&watcherPose(goes);
      if(cam.cut||!poseObserved(pose,s,was?was.draw:EVERY)&&!poseObserved(next,s,goes?goes.draw:EVERY)){
        if(was&&was.pane===1&&want==='ABSENT_INSIDE'){
          // A faint ring of breath is left on the inside of the glass.
          d.scene.ring=[...d.scene.breath.slice(0,3),1];ringSeen=false;ringAge=0;
        }
        if(insideStates.has(d.watcherState)&&!insideStates.has(want))d.stormBreathTimer=0;
        d.watcherState=want;recede=0;show();moved=true;
      }
    }
    const spot=watcherSpots[d.watcherState];
    // Once seen outside, only a close look or an existing retreat at the
    // left window needs the full set of sight lines again.
    const trackWindow=spot&&spot.pane===1&&(cam.zoom<.55||recede>0);
    const trackOutside=spot&&!d.watcherSeenOutside&&side==='out'&&zone!=='THRESHOLD'&&(spot.draw&MAIN);
    const watched=(trackWindow||trackOutside)&&poseObserved(pose,s,spot.draw);
    if(watched&&trackOutside)d.watcherSeenOutside=true;
    // Zoomed straight in on it, it sinks a few centimetres further into the dark.
    // It comes forward again only while no one is looking.
    if(trackWindow){
      let next=recede;
      if(watched&&cam.zoom<.55){
        const head=transformPoint(pose.head,figureParts[0][0]);
        if(dot(norm(sub(head,eye)),cam.forward)>cos(.09))next=recede+(.08-recede)*(1-exp(-dt/2.5));
      }
      else if(!watched)next=0;
      if(abs(next-recede)>1e-5){recede=next;show();moved=true}
    }
    // The ring fades over eight seconds once it has been seen, or goes unseen in time.
    const ring=d.scene.ring;
    if(ring[3]>0){
      const seen=side==='in'&&isPointObserved(ring,s);
      if(seen)ringSeen=true;
      ringAge+=dt;
      if(ringSeen)ring[3]=max(0,ring[3]-dt/8);
      else if(ringAge>45&&!seen)ring[3]=0;
    }
    // The rain holds its breath for a moment as the figure takes its place again.
    if(d.stormBreathTimer>=0){
      d.stormBreathTimer+=dt;
      const h=d.stormBreathTimer;
      d.hush=smooth(0,.25,h)*(1-smooth(1.5,2,h));
      if(h>=2){d.stormBreathTimer=-1;d.hush=0}
    }
    d.scene.stormFlow=1-.94*d.hush;
    // The rain falls on the scene's clock, held back by however long it has hung still.
    d.scene.rainLag+=dt*(1-d.scene.stormFlow);

    // The room's mirror: on every second visit it shows the front door shut behind the viewer.
    const lie=side==='in'&&d.interiorVisits>=2&&d.interiorVisits%2===0;
    if(lie!==doorLie&&unseen([...doorSamples(doorSwing.angle),...doorSamples(0)],ROOM)){
      doorLie=lie;actors.door.roomModel=lie?doorShut:null;moved=true;
    }
    // The far spire stands in the puddles from the first visit on.
    if(d.interiorVisits>=1&&!spireOn&&unseen(spirePoints,PUDDLE)){
      spireOn=true;actors.reflectionSpire.drawInMirror=true;moved=true;
    }

    // The rocker. Once the viewer has been inside it rocks and turns toward the doorway
    // whenever it is well out of view; near the edge of view it settles in a moment, and
    // while it can be seen it does not move at all.
    // The rocker rests until the first visit. The wider view includes every
    // point in the displayed view, so a miss there rules out both observations.
    const nearView=d.interiorVisits>=1&&!cam.cut&&anyObserved(rockerSamples,sightOf(eye,cam.forward,min(cam.fov+.35,2.6),cam.aspect));
    const rockerSeen=(nearView||cam.cut)&&anyObserved(rockerSamples,s);
    if(cam.cut&&rockerSeen)rock.amp=0;
    const free=d.interiorVisits>=1&&!nearView;
    rock.amp+=((free?.085:0)-rock.amp)*(1-exp(-dt/(free?1.5:.05)));
    if(rock.amp<1e-4&&!free)rock.amp=0;
    if(free)rock.yaw+=(.244+.14*clamp(d.dread)-rock.yaw)*(1-exp(-dt/1.2));
    if(cam.cut||!rockerSeen){
      const before=cos(rock.phase);
      if(rock.amp>0)rock.phase+=dt*TAU/2.6;
      if(rock.amp>.02&&Math.sign(cos(rock.phase))!==Math.sign(before))d.events.push('creak');
      const theta=rock.amp*sin(rock.phase);
      if(abs(theta-rock.theta)>1e-6||abs(rock.yaw-(rock.shown??0))>1e-6){
        rock.theta=theta;rock.shown=rock.yaw;
        actors.rocker.model=rockerPose(theta,rock.yaw);moved=true;
      }
    }
    d.rockerSwing=rock.amp;
    // Its shadow on the deck catches up while neither it nor the deck round it is in view.
    rock.bakeWait+=dt;
    if(abs(rock.yaw-rock.baked)>.004&&rock.bakeWait>.4&&unseen(rockerShadowSamples)){
      rock.baked=rock.yaw;rock.bakeWait=0;
      actors.rocker.shadowModel=rockerPose(0,rock.yaw);d.scene.bake.porch++;
    }

    // The clock runs, a little unevenly, while no one looks at it. Looked at squarely,
    // its pendulum comes to rest and its hands stop; once it is out of sight again the
    // minute hand has jumped, and it runs on.
    const gazing=dot(norm(sub(clockFace,eye)),cam.forward)>cos(.384)&&isPointObserved(clockFace,s);
    if(gazing){clock.held=true;clock.watched=true}
    d.watchingClock=gazing;
    if(clock.watched&&!gazing&&unseen(clockSamples)){
      clock.run+=clockJumps[clock.jumps++%clockJumps.length]*TAU/60;
      clock.held=clock.watched=false;clock.amp=.11;
      d.events.push('clockJump');
    }
    const handsBefore=clock.run;
    if(!clock.held)clock.run+=dt*TAU/3600;
    clock.amp+=((clock.held?0:.11)-clock.amp)*(1-exp(-dt/(clock.held?.25:1)));
    if(clock.held&&clock.amp<1e-4)clock.amp=0;
    if(clock.amp>0){
      clock.u+=dt/clock.half;
      while(clock.u>=1){clock.u-=1;clock.k++;clock.half=halfSwing(clock.k);if(!clock.held)d.events.push('tick')}
    }
    const swing=clock.amp*cos(PI*clock.u)*(clock.k%2?-1:1);
    if(abs(swing-clock.theta)>1e-6){clock.theta=swing;actors.pendulum.model=turnOn(pendulumPivot,X,swing);moved=true}
    if(clock.run!==handsBefore){
      actors.clockMinute.model=turnOn(clockFace,X,-clock.run);
      actors.clockHour.model=turnOn(clockFace,X,-clock.run/12);
      moved=true;
    }

    // The stool turns toward the doorway once the viewer has been in and out. If they are
    // in the room, the dust stills first and the turn waits for it.
    if(!stoolTurned&&d.exteriorReturns>=1){
      const inside=inRoom(x,z);
      if(inside)holdDust();
      if((!inside||still.level>=.9)&&unseen(stoolSamples)){
        stoolTurned=true;
        actors.stool.model=actors.stool.shadowModel=turnAbout(stoolAt,stoolTurn);
        d.scene.bake.room++;d.scene.bake.lunar++;moved=true;
        d.events.push('stoolTurned');
      }
    }
    // The dust also stills now and then once dread runs high, while the viewer is inside.
    if(inRoom(x,z)&&d.dread>.55){still.wait+=dt;if(still.wait>35){still.wait=0;holdDust()}}
    still.rest-=dt;
    if(still.t>=0){
      still.t+=dt;
      const t=still.t;
      still.level=smooth(0,.8,t)*(1-smooth(3.3,4.5,t));
      if(t>=4.5){still.t=-1;still.level=0;still.rest=12}
    }
    d.scene.dustLag+=dt*.97*still.level;
    d.scene.lampDim=.15*still.level;

    // The birds face the trail at first, turn to the cabin door after the first visit, and
    // after the second return they are gone.
    const birdsWant=d.exteriorReturns>=2?'gone':d.interiorVisits>=1?'door':'trail';
    if(birdsWant!==birdState&&unseen(birdPoints)){
      setBirds(birdsWant);moved=true;
      if(birdsWant==='gone')d.events.push('birdsGone');
    }

    // The shape in the treeline stands there after the first return. A long look, a close
    // look or a walk toward it thins it into the fog; it forms again after the next return.
    const pd=hypot(x-presenceAt[0],z-presenceAt[2]);
    if(presence.state==='hidden'&&d.exteriorReturns>=1&&d.exteriorReturns>presence.gone&&unseen(presencePoints)){
      presence.state='here';presence.level=1;presence.stare=0;d.events.push('presenceHere');
      actors.fogPresence.drawInMain=actors.fogPresence.drawInMirror=true;moved=true;
    }else if(presence.state==='here'){
      const seen=anyObserved(presencePoints,s,MAIN);
      const angle=seen?Math.acos(clamp(dot(norm(sub(presenceCenter,eye)),cam.forward),-1,1)):0;
      presence.stare=seen&&angle<.21?presence.stare+dt:max(0,presence.stare-dt*.5);
      const nearing=seen&&dt>0&&(pd-presence.dist)/dt<-.3;
      if(seen&&(cam.zoom<.55&&angle<.14||presence.stare>2.5||nearing||pd<9)){presence.state='fading';d.events.push('presenceThins')}
    }
    if(presence.state==='fading'){
      presence.level=max(0,presence.level-dt/2.5);moved=true;
      if(presence.level<=0){
        presence.state='hidden';presence.gone=d.exteriorReturns;
        actors.fogPresence.drawInMain=actors.fogPresence.drawInMirror=false;
      }
    }
    presence.dist=pd;
    d.scene.presence=presence.level;

    // The seam in the side clearing opens after the first return, and the slit under the
    // barred door glows while the viewer is inside and uneasy. Each starts and stops unseen.
    const seamStrength=.6+.4*d.dread;
    if(!seamAOn&&d.exteriorReturns>=1&&unseen(seamASamples,MAIN)){
      seamAOn=true;d.scene.seamA[3]=seamStrength;actors.seamRift.drawInMain=true;moved=true;
    }
    if(seamAOn)d.scene.seamA[3]+=(seamStrength-d.scene.seamA[3])*(1-exp(-dt/5));
    d.seamNear=seamAOn?1-smooth(.4,4,hypot(x-seamAAt[0],z-seamAAt[2])):0;
    const slit=side==='in'&&d.dread>.4;
    if(slit!==seamBOn&&unseen(seamBSamples,MAIN)){seamBOn=slit;d.scene.seamB[3]=slit?.8:0;moved=true}

    // The mug is still warm on the first visit. Once the viewer has been back outside it
    // has gone cold, which happens while no one can see it.
    if(steaming&&d.exteriorReturns>=1&&unseen(vaporSamples)){
      steaming=false;d.scene.vapor=0;actors.vapor.drawInMain=actors.vapor.drawInRoomMirror=false;moved=true;
    }
    // From the second visit on, the warped panes show a far spire and low shapes between
    // the trees, faintly. They come while no pane can be seen, and go the same way once
    // the viewer is back outside.
    const glimpse=side==='in'&&d.interiorVisits>=2?1:0;
    if(glimpse!==d.scene.glimpse&&unseen(paneSamples)){d.scene.glimpse=glimpse;moved=true}

    // Dread builds with each visit, with time spent inside, once the figure has been seen,
    // and near the barred door. It settles slowly.
    if(zone==='INTERIOR')dwell+=dt;
    const seam=hypot(x-coldSeam[0],z-coldSeam[2]);
    const target=clamp(.1*min(d.interiorVisits,4)+.07*min(d.exteriorReturns,4)+(d.watcherSeenOutside?.08:0)
      +.25*smooth(0,240,dwell)+.15*(1-smooth(.6,2.4,seam)));
    d.dread+=(target-d.dread)*(1-exp(-dt/6));
    d.scene.dread=d.dread;
    return moved;
  }
  return d;
}
