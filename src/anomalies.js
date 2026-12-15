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

// What blocks a line of sight: the cabin's walls, gables, roof and floors, each a convex
// piece given as half-spaces [a, b], inside where a·p <= b. Every piece is shrunk by 2 cm
// so a sight line that grazes an edge counts as seen. Thin or moving things (curtains, the
// door, furniture, the porch roof) are left out on purpose:
// a missing occluder can only make a change wait longer, never let one be seen.
const SHRINK=.02;
const convex=planes=>planes.map(([a,b])=>[a,b-SHRINK*hypot(...a)]);
function cuboid(x0,x1,y0,y1,z0,z1){
  return convex([[X,x1],[[-1,0,0],-x0],[Y,y1],[[0,-1,0],-y0],[Z,z1],[[0,0,-1],-z0]]);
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
  const out=[];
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
  out.push(gable(-5.786,-5.671));
  out.push(gable(-.0455,.0695,[[X,-a]]),gable(-.0455,.0695,[[[-1,0,0],-a]]));
  out.push(gable(-.0455,.0695,[[X,a],[[-1,0,0],a],[Y,y0]]),gable(-.0455,.0695,[[X,a],[[-1,0,0],a],[[0,-1,0],-y1]]));
  // The roof deck on each side, as roof() lays it.
  const len=hypot(4.059,3.516),peak=[0,7.198,-2.87];
  for(const d of [-1,1]){
    const down=norm([d*4.059,-3.516,0]);
    let n=norm(cross(Z,down));if(n[1]<0)n=mul(n,-1);
    const c=at(peak,down,len/2);
    out.push(convex([[n,dot(n,c)+.054],[mul(n,-1),.054-dot(n,c)],[down,dot(down,c)+len/2],[mul(down,-1),len/2-dot(down,c)],
      [Z,-2.87+3.48],[[0,0,-1],2.87+3.48]]));
  }
  // The boards nailed over Window 5 inside, each one alone so the gaps stay open.
  for(let i=0;i<7;i++){const y=1.42+i*.205;out.push(cuboid(3.22,3.25,y-.0975,y+.0975,-4.96,-3.82))}
  out.push(cuboid(-3.27,3.19,3.6,3.65,-2,-.33));              // the loft floor
  out.push(cuboid(-3.28,3.28,.74,.8,-5.57,-.31));              // the room's floor
  out.push(cuboid(-3.5,3.5,.01,.61,-5.675,-.045));             // the footing under it
  out.push(cuboid(-3.6,3.6,.71,.785,-.25,2.05));               // the porch deck
  return out;
})();
// Does the open segment a-b pass through any solid piece of the cabin?
function segmentHitsCabinWall(a,b){
  const d=sub(b,a);
  outer:for(const solid of cabinSolids){
    let t0=1e-4,t1=1-1e-4;
    for(const [n,k] of solid){
      const den=dot(n,d),num=k-dot(n,a);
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
  return {eye,forward,right,up,tv:t*1.1+.04,th:t*aspect*1.1+.04};
}
function inView(p,s){
  const r=sub(p,s.eye),z=dot(r,s.forward);
  return z>.01&&abs(dot(r,s.right))<=z*s.th&&abs(dot(r,s.up))<=z*s.tv;
}
// PLAN.md's sightline rule: a point counts as observed if it is in the frustum and no wall
// stands between it and the eye. It is also observed if it could show in a reflection: the
// puddles while the viewer is outside, or the back-wall mirror while they are in the room.
function isPointObserved(p,s){
  const e=s.eye;
  if(inView(p,s)&&!segmentHitsCabinWall(e,p))return true;
  if(inRoom(e[0],e[2])){
    if(e[2]<=mirrorZ)return false;
    const q=[p[0],p[1],2*mirrorZ-p[2]],m=lerp(e,q,(mirrorZ-e[2])/(q[2]-e[2]));
    return abs(m[0]-mirrorAt[0])<.31&&abs(m[1]-mirrorAt[1])<.41&&inView(m,s);
  }
  if(e[1]<=0||p[1]<=0)return false;
  const g=lerp(e,[p[0],-p[1],p[2]],e[1]/(e[1]+p[1]));
  return g[0]>-12&&g[0]<13&&g[2]>-5&&g[2]<19&&inView(g,s)&&!segmentHitsCabinWall(e,g)&&!segmentHitsCabinWall(g,p);
}

// Rigid placements, column-major like everything the renderer takes.
const translation=p=>[1,0,0,0,0,1,0,0,0,0,1,0,p[0],p[1],p[2],1];
function rotation(axis,a){
  const c=cos(a),s=sin(a);
  if(axis===0)return [1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1];
  if(axis===1)return [c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1];
  return [c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1];
}
const transformPoint=(m,p)=>[0,1,2].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);
function inverseRigid(m){
  const r=[m[0],m[4],m[8],0,m[1],m[5],m[9],0,m[2],m[6],m[10],0,0,0,0,1];
  for(let i=0;i<3;i++)r[12+i]=-(r[i]*m[12]+r[4+i]*m[13]+r[8+i]*m[14]);
  return new Float32Array(r);
}

// Where the figure can stand. It faces local +Z; yaw turns that toward +X.
// Window 1: behind the left half of the window, where the painted figure used to be.
// Attic: on the loft behind the gable window, its head bowed toward the porch.
// Window 5: in the gap between the glass and the boards nailed over it inside.
const watcherSpots={
  WINDOW_1:{at:[-2.41,.8,-.52],yaw:0,pitch:0,roll:0,pane:1},
  WINDOW_1_TILT:{at:[-2.41,.8,-.52],yaw:0,pitch:0,roll:-.19,pane:1},
  ATTIC_3:{at:[.25,3.65,-.62],yaw:0,pitch:.26,roll:0,pane:3},
  WINDOW_5:{at:[3.44,.8,-4.6],yaw:PI/2,pitch:0,roll:0,pane:5}
};
// Where it goes each time the viewer comes back out. After the fourth time the cycle repeats.
// REFLECTION_ONLY leaves every window empty; phase 4 shows it in the puddles then.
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
  const body=product(translation(spot.at),product(rotation(1,spot.yaw),translation([0,0,-recede])));
  const turn=product(rotation(0,spot.pitch),rotation(2,spot.roll));
  const head=product(body,product(translation(figureNeck),product(turn,translation(mul(figureNeck,-1)))));
  return {body,head};
}
function poseObserved(pose,s){
  if(!pose)return false;
  for(const [head,points] of figureSamples)for(const p of points)
    if(isPointObserved(transformPoint(head?pose.head:pose.body,p),s))return true;
  return false;
}
// The point on a window's pane straight in front of a head.
function paneInFront(id,p){
  const o=windows[id],axis=o.side?0:2,q=[...p];
  q[axis]=o.p[axis]+.015*(o.side||1);
  return q;
}

function dreadDirector(){
  const d={
    zone:'TRAIL',prevZone:'TRAIL',interiorVisits:0,exteriorReturns:0,dread:0,
    watcherState:'WINDOW_1',watcherSeenOutside:false,
    stormBreathTimer:-1,hush:0,
    // What the renderer needs each frame.
    scene:{figure:null,figureHead:null,figureOn:0,breath:[0,0,0,0],ring:[0,0,0,0],rainLag:0,stormFlow:1},
    update
  };
  let side='out',settled=false,dwell=0,recede=0,ringSeen=false,ringAge=0;
  let pose=watcherPose(watcherSpots.WINDOW_1);
  function show(){
    const spot=watcherSpots[d.watcherState];
    pose=spot?watcherPose(spot,recede):null;
    for(const [a,m] of [[actors.watcher,pose&&pose.body],[actors.watcherHead,pose&&pose.head]]){
      a.drawInMain=a.drawInMirror=!!m;
      if(m)a.model=m;
    }
    const sc=d.scene;
    sc.figureOn=pose?1:0;
    if(pose){
      sc.figure=inverseRigid(pose.body);sc.figureHead=inverseRigid(pose.head);
      sc.breath=[...paneInFront(spot.pane,transformPoint(pose.head,figureParts[0][0])),1];
    }else{
      sc.figure=sc.figureHead=inverseRigid(translation([0,-50,0]));
      sc.breath=[0,-50,0,0];
    }
  }
  show();
  // cam: {eye, forward, fov (vertical, as drawn), aspect, zoom (the viewer's own fov), dt, cut}
  function update(cam){
    const {eye,dt}=cam,x=eye[0],z=eye[2],s=sightOf(eye,cam.forward,cam.fov,cam.aspect);
    const zone=zoneAt(x,z);
    if(zone!==d.zone){d.prevZone=d.zone;d.zone=zone}
    // Which side of the door the viewer is on, with room to hesitate in the doorway.
    if(z<-.15&&(zone==='THRESHOLD'||zone==='INTERIOR'))side='in';
    else if(z>.15&&zone!=='INTERIOR')side='out';
    if(zone==='INTERIOR'&&z<-.85&&!settled){settled=true;d.interiorVisits++}
    if(settled&&(zone==='PORCH'||zone==='STEPS'||zone==='TRAIL')){settled=false;d.exteriorReturns++}
    let moved=false;
    const want=side==='in'?'ABSENT_INSIDE':watcherOutside(d.exteriorReturns);
    if(want!==d.watcherState){
      const next=watcherSpots[want]&&watcherPose(watcherSpots[want]);
      if(cam.cut||!poseObserved(pose,s)&&!poseObserved(next,s)){
        const was=watcherSpots[d.watcherState];
        if(was&&was.pane===1&&want==='ABSENT_INSIDE'){
          // A faint ring of breath is left on the inside of the glass.
          d.scene.ring=[...d.scene.breath.slice(0,3),1];ringSeen=false;ringAge=0;
        }
        if(d.watcherState==='ABSENT_INSIDE')d.stormBreathTimer=0;
        d.watcherState=want;recede=0;show();moved=true;
      }
    }
    const spot=watcherSpots[d.watcherState];
    const watched=!!pose&&poseObserved(pose,s);
    if(watched&&side==='out'&&zone!=='THRESHOLD')d.watcherSeenOutside=true;
    // Zoomed straight in on it, it sinks a few centimetres further into the dark.
    // It comes forward again only while no one is looking.
    if(spot&&spot.pane===1){
      const head=transformPoint(pose.head,figureParts[0][0]);
      const toward=dot(norm(sub(head,eye)),cam.forward)>cos(.09);
      let next=recede;
      if(watched&&cam.zoom<.55&&toward)next=recede+(.08-recede)*(1-exp(-dt/2.5));
      else if(!watched)next=0;
      if(abs(next-recede)>1e-5){recede=next;show();moved=true}
    }
    // The ring fades over eight seconds once it has been seen, or goes unseen in time.
    const ring=d.scene.ring;
    if(ring[3]>0){
      const seen=isPointObserved(ring,s)&&side==='in';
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
    // Dread builds with each visit, with time spent inside, once the figure has been seen,
    // and near the barred door. It settles slowly.
    if(zone==='INTERIOR')dwell+=dt;
    const seam=hypot(x-coldSeam[0],z-coldSeam[2]);
    const target=clamp(.1*min(d.interiorVisits,4)+.07*min(d.exteriorReturns,4)+(d.watcherSeenOutside?.08:0)
      +.25*smooth(0,240,dwell)+.15*(1-smooth(.6,2.4,seam)));
    d.dread+=(target-d.dread)*(1-exp(-dt/6));
    return moved;
  }
  return d;
}
