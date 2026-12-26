'use strict';
// Phase 8: the far side's anomalies (PLAN-FAR-SIDE.md section 7).
// The director changes the scenery only out of sight. The procession is
// an animated encounter with a visible beginning and end, once per walk.
//   The lamps along the paths go out behind the viewer and are lit again ahead.
//   A figure stands once, far off in the village lane. Once it has been seen it is gone the
//   first moment it is out of view, and it never waits for anyone to come close.
//   Boot prints appear in the frost along the way the viewer has just come, stopping two
//   strides behind where they stood.
//   The ruin's doorway shows the room empty and dark, once a visit, until it has been seen so.
//   The halt's signal shows its other aspect while no one is looking at it.
// Nothing here draws a random number at load (the figure is built inside farBuild from its
// own seed), nothing changes while time stands still (?still, a pause), and a camera cut
// puts everything back as it was built, so the presets and ?still stay exactly as they were.
// The renderer reads farDirectorUniforms each frame; lighting.js marks the shader parts.

// The viewer's eye stands this far above their feet (main.js).
const FAR_EYE=1.42;

// ---- Seeing. The front's frustum test (anomalies.js), with the far side's own ways to be
// seen: straight on from the far side, in its still water, or through the open doorway.
// Nothing on the far side hides anything here: a missing occluder only makes a change wait.
function farSightOf(c){
  // The hooks get the eye and the view direction; the angle of view and the picture's shape
  // come from the camera main.js has just shown, unless a later phase passes them in.
  const view=c.fov?c:shown;
  return sightOf(c.eye,c.forward,view.fov,view.aspect);
}
// Whether the line from a to b passes through the open doorway, with a little margin.
function farThroughDoorway(a,b){
  const za=a[2]-PORTAL.z,zb=b[2]-PORTAL.z;
  if(za*zb>=0)return false;
  const t=za/(za-zb),x=mix(a[0],b[0],t),y=mix(a[1],b[1],t),m=.06;
  return x>PORTAL.x0-m&&x<PORTAL.x1+m&&y>PORTAL.y0-m&&y<PORTAL.y1+m;
}
// Its image in the far side's water, flipped about the surface, wherever that may show.
function farSeenInWater(p,s){
  const L=far.waterLevel,e=s.eye;
  return L!==null&&e[1]>L&&p[1]>=L&&inView(p,s,2*L-p[1]);
}
function farSeen(p,s){
  if(far.region===1)return inView(p,s)||farSeenInWater(p,s);
  return far.door>0&&inView(p,s)&&farThroughDoorway(s.eye,p);
}
const farAnySeen=(points,s)=>points.some(p=>farSeen(p,s));

// ---- The viewer's own way across the far side: a point every 30 cm walked this visit,
// whether they stood on the open ground there, and how far they had come.
const farTrail={crumbs:[],arc:0,heading:null};
function farTrailStep(e){
  const T=farTrail.crumbs,last=T[T.length-1];
  if(last){
    const step=hypot(e[0]-last.x,e[2]-last.z);
    if(step<.3)return;
    if(step>3)T.length=0;else farTrail.arc+=step;
  }
  const ground=abs(e[1]-FAR_EYE-farGround(e[0],e[2]))<.3;
  T.push({x:e[0],z:e[2],s:farTrail.arc,ground});
  while(T.length>400||farTrail.arc-T[0].s>90)T.shift();
  // The heading follows the stored trail, so only a new point can change it.
  farTrail.heading=farHeading();
}
// Where the way passed, at distance s along it, and which way it ran there.
function farTrailAt(s){
  const T=farTrail.crumbs;
  const point=u=>{
    let i=1,last=T.length-1;
    while(i<last){
      const mid=(i+last)>>1;
      if(T[mid].s<u)i=mid+1;else last=mid;
    }
    const a=T[i-1],b=T[i],f=clamp((u-a.s)/((b.s-a.s)||1));
    return [mix(a.x,b.x,f),mix(a.z,b.z,f)];
  };
  const [x,z]=point(s),[ax,az]=point(s-.6),[bx,bz]=point(s+.6),l=hypot(bx-ax,bz-az)||1;
  return {x,z,fx:(bx-ax)/l,fz:(bz-az)/l};
}
// Which way the viewer is walking: over the last six metres of the way.
function farHeading(){
  const T=farTrail.crumbs;
  if(T.length<2)return null;
  const last=T[T.length-1];
  let i=T.length-1;
  while(i>0&&last.s-T[i].s<6)i--;
  return last.s-T[i].s<3?null:norm([last.x-T[i].x,0,last.z-T[i].z]);
}

// ---- Lights. Points over what a light shows on: the glass and the air round it, where its
// halo hangs, and the pool it lights on the ground, out to nearly all its reach, a point
// every 2.5 m. Switching it shows anywhere among them.
const farReach=new WeakMap();
function farLightPoints(l){
  let pts=farReach.get(l);
  if(!pts){
    pts=[l.p,add(l.p,[0,2,0]),add(l.p,[0,-2,0])];
    for(const r of [1.5,3.5])for(let k=0;k<8;k++){
      const a=k*TAU/8;
      pts.push([l.p[0]+cos(a)*r,l.p[1],l.p[2]+sin(a)*r]);
    }
    for(const f of [.12,.25,.4,.55,.7,.82,.95]){
      const r=l.radius*f,n=Math.ceil(TAU*r/2.5);
      for(let k=0;k<n;k++){
        const a=(k+f*3)*TAU/n,x=l.p[0]+cos(a)*r,z=l.p[2]+sin(a)*r;
        pts.push([x,farGround(x,z)+.1,z]);
      }
    }
    farReach.set(l,pts);
  }
  return pts;
}
// The twelve lights the renderer lights with: the nearest by distance less reach (far.js),
// as they are, without skip, or with extra lit too.
const farLitPick=farNearest(12);
function farLitSet(eye,skip=null,extra=null){
  farLitPick.count=0;
  for(let i=0;i<far.lights.length;i++){
    const l=far.lights[i];
    if(l===skip||!(l.gain>0||l===extra))continue;
    const p=l.p;
    farLitPick.offer(hypot(p[0]-eye[0],p[1]-eye[1],p[2]-eye[2])-l.radius,i);
  }
  const lit=[];
  for(let i=0;i<farLitPick.count;i++)lit.push(far.lights[farLitPick.at[i]]);
  return lit;
}
// Switching light l on or off can also change which others are among the twelve: one comes
// in, or one drops out. That must not show either.
function farSwitchUnseen(l,on,s){
  const before=farLitSet(s.eye),after=on?farLitSet(s.eye,null,l):farLitSet(s.eye,l);
  for(const o of before)if(o!==l&&!after.includes(o)&&farAnySeen(farLightPoints(o),s))return false;
  for(const o of after)if(o!==l&&!before.includes(o)&&farAnySeen(farLightPoints(o),s))return false;
  return true;
}

// ---- 1. The lamps along the paths (far-ruin.js lays them: amber, 14 m reach, the glass
// 2.82 m up). The one by the ruin always stays lit. At most eight are out at once.
const farLampColor=[6,3.2,1.4];
const farIsPathLamp=l=>l.radius===14&&l.color.every((c,i)=>c===farLampColor[i])
  &&abs(l.p[1]-farGround(l.p[0],l.p[2])-2.82)<.06;
const farLampsOut={lamps:null,wait:0,dark:[]};
const farDarkData=new Float32Array(32);
// Repack the eight dark slots in original lamp order only when a lamp changes.
function packDarkLamps(){
  const {lamps,dark}=farLampsOut;
  dark.length=0;farDarkData.fill(0);
  for(const m of lamps)if(m.dark){
    const offset=4*dark.length;
    farDarkData.set(m.light.p,offset);farDarkData[offset+3]=.3;
    dark.push(m);
  }
}
const relightPick=farNearest(8),dimPick=farNearest(4);
function farLampsUpdate(c,s){
  const L=farLampsOut;
  if(!L.lamps)L.lamps=far.lights.filter(l=>farIsPathLamp(l)&&l.gain>0&&hypot(l.p[0]+.85,l.p[2]+6.9)>1)
    .map(light=>({light,gain:light.gain,dark:false,out:0}));
  L.wait-=c.dt;
  for(const m of L.dark)m.out+=c.dt;
  if(c.region!==1||!c.heading||L.wait>0)return false;
  const canDim=c.visit>=30&&c.walked>=35&&L.dark.length<8;
  if(!L.dark.length&&!canDim){L.wait=.25;return false}
  // Only the nearest four eligible lit lamps get a sight test. Keep those
  // and the eligible dark lamps in stable distance order without a full sort.
  const e=c.eye,h=c.heading;
  relightPick.count=dimPick.count=0;
  for(let i=0;i<L.lamps.length;i++){
    const m=L.lamps[i];
    if(m.dark?m.out<8:!canDim)continue;
    const p=m.light.p,dx=p[0]-e[0],dz=p[2]-e[2],d=hypot(dx,dz);
    const along=(dx*h[0]+dz*h[2])/(d||1);
    if(m.dark){
      if(along>.35&&d<110||d>120)relightPick.offer(d,i);
    }else if(d>=16&&d<=90&&along<=-.3)dimPick.offer(d,i);
  }
  // Lit again: one that has been out a while and lies ahead, or one left far behind.
  for(let i=0;i<relightPick.count;i++){
    const m=L.lamps[relightPick.at[i]];
    if(farAnySeen(farLightPoints(m.light),s)||!farSwitchUnseen(m.light,true,s))continue;
    m.light.gain=m.gain;m.dark=false;m.out=0;L.wait=1.2;
    packDarkLamps();
    return true;
  }
  // Out: the nearest lit lamp the viewer is walking away from, once they have been here
  // a while and walked some way.
  L.wait=.25;
  for(let i=0;i<dimPick.count;i++){
    const m=L.lamps[dimPick.at[i]];
    if(farAnySeen(farLightPoints(m.light),s)||!farSwitchUnseen(m.light,false,s))continue;
    m.light.gain=0;m.dark=true;m.out=0;L.wait=2.2;
    packDarkLamps();
    return true;
  }
  return false;
}

// ---- 2. The figure in the village lane. The same silhouette at reduced
// tessellation, in dark cloth that takes frost on its shoulders.
actors.farFigure=new Actor();
Object.assign(actors.farFigure,{region:1,castShadow:false,drawInMain:false,drawInMirror:false,drawInRoomMirror:false});
farArea('director',{build(){
  const cloth=tint(0x0e0c10);
  for(const head of [false,true])watcherForm(head,(p,n)=>{
    actors.farFigure.stream.vertex(p,n,p[0],p[1],cloth,CLOTH);
  },false);
}});
// Points over the figure: each part's middle and the ends of its width and height.
const farFigurePoints=figureParts.flatMap(([c,r])=>[c,add(c,[r[0],0,0]),add(c,[-r[0],0,0]),add(c,[0,r[1],0]),add(c,[0,-r[1],0])]);
// Where it may stand: along the lane from the end of the village path toward the middle of
// the village, on open ground, clear of whatever the village has built there.
function farFigureSpots(){
  const a=farPaths.village[farPaths.village.length-1],b=farSites.village;
  const dx=b[0]-a[0],dz=b[2]-a[1],l=hypot(dx,dz),spots=[];
  for(const t of [.4,.55,.7,.85,1])for(const o of [0,1.8,-1.8]){
    const x=a[0]+dx*t-dz/l*o,z=a[1]+dz*t+dx/l*o;
    const y=farFloorAt(x,z,farGround(x,z)+.4);
    if(farStandable(x,z,y))spots.push([x,y,z]);
  }
  return spots;
}
// state: 0 waiting to stand, 1 standing, 2 seen and gone for good.
const farFigure={state:0,spots:null,at:null,points:null,seen:0,stood:0,rest:0};
function farFigureHide(){actors.farFigure.drawInMain=actors.farFigure.drawInMirror=false}
function farFigureUpdate(c,s){
  const F=farFigure;
  if(F.state===2)return false;
  if(F.state===1){
    F.stood+=c.dt;
    const seen=farAnySeen(F.points,s),d=hypot(F.at[0]-c.eye[0],F.at[2]-c.eye[2]);
    if(seen)F.seen+=c.dt;
    // Seen long enough to be sure of, it goes the moment it is out of view. Unseen, it does
    // not wait for anyone to come within 48 m, nor stand there for good.
    if(seen||F.seen<.4&&d>=48&&F.stood<150)return false;
    farFigureHide();
    F.state=F.seen>=.4?2:0;F.rest=40;
    return true;
  }
  F.rest-=c.dt;
  if(c.region!==1||c.visit<45||F.rest>0)return false;
  const v=farSites.village,dv=hypot(v[0]-c.eye[0],v[2]-c.eye[2]);
  if(dv<85||dv>170)return false;
  if(!F.spots)F.spots=farFigureSpots();
  F.rest=1;
  for(const p of F.spots){
    if(hypot(p[0]-c.eye[0],p[2]-c.eye[2])<75)continue;
    // It stands facing the viewer.
    const model=product(translation(p),rotation(1,atan2(c.eye[0]-p[0],c.eye[2]-p[2])));
    const points=farFigurePoints.map(q=>transformPoint(model,q));
    if(farAnySeen(points,s))continue;
    actors.farFigure.model=model;
    actors.farFigure.drawInMain=actors.farFigure.drawInMirror=true;
    Object.assign(F,{state:1,at:p,points,seen:0,stood:0});
    return true;
  }
  return false;
}

// ---- 3. Boot prints in the frost, along the last twenty metres of the viewer's own way,
// ending two strides behind where they stood. The terrain shader presses them into the rime
// (farPrinted in lighting.js). At most three trails a visit, one at a time.
function farFrostAt(x,z){
  const n=FIELD.n,C=far.cover;
  const i=clamp(Math.round((x-FIELD.x0)/FIELD.step),0,n-1),j=clamp(Math.round((z-FIELD.z0)/FIELD.step),0,n-1),k=(j*n+i)*4;
  return C[k]/255*(1-.6*C[k+3]/255)*(1-.7*C[k+1]/255);
}
const farNoPrints=[1e5,1e5,-1e5,-1e5];
const farPrintState={list:null,box:farNoPrints,count:0,rest:0};
function farPrintsUpdate(c,s){
  const P=farPrintState;
  P.rest-=c.dt;
  if(P.list){
    // Gone again once the viewer is well away and none is in view.
    for(const p of P.list)if(hypot(p.x-c.eye[0],p.z-c.eye[2])<60)return false;
    if(P.list.some(p=>farAnySeen(p.points,s)))return false;
    Object.assign(P,{list:null,box:farNoPrints,rest:90});
    return true;
  }
  if(c.region!==1||c.visit<40||c.walked<40||P.rest>0||P.count>=3)return false;
  const T=farTrail.crumbs,end=farTrail.arc-2.4,start=end-20.5;
  if(!T.length||T[0].s>start-1)return false;
  if(T.some(q=>q.s>=start-1&&q.s<=end+1&&!q.ground))return false;
  P.rest=.5;
  const list=[];
  let frosty=0;
  for(let k=0;k<28;k++){
    const at=end-k*.75;
    if(at<start)break;
    // Right and left in turn, a hand's width either side of the way.
    const q=farTrailAt(at),w=k%2?-1:1,x=q.x-q.fz*.1*w,z=q.z+q.fx*.1*w,y=farGround(x,z)+.03;
    if(farFrostAt(x,z)>.3)frosty++;
    list.push({x,z,a:atan2(q.fz,q.fx),w,points:[[x,y,z],[x+q.fx*.16,y,z+q.fz*.16],[x-q.fx*.16,y,z-q.fz*.16]]});
  }
  if(frosty<list.length*.6||list.some(p=>farAnySeen(p.points,s)))return false;
  P.list=list;P.count++;
  P.box=[min(...list.map(p=>p.x))-.3,min(...list.map(p=>p.z))-.3,max(...list.map(p=>p.x))+.3,max(...list.map(p=>p.z))+.3];
  return true;
}

// ---- 4. The room seen empty and dark through the ruin's doorway (the furniture boxes are
// farBareBoxes in lighting.js; the table lamp goes out with them). Once a visit, after a
// while away from the doorway, and back as it was the first moment it is out of view after
// being seen so, or after two minutes unseen.
const farDoorwayPoints=[];
for(let u=0;u<5;u++)for(let v=0;v<5;v++)farDoorwayPoints.push([mix(PORTAL.x0,PORTAL.x1,u/4),mix(PORTAL.y0,PORTAL.y1,v/4),PORTAL.z]);
// Points through the room for the front's own test, through its windows and doors: the
// furniture's boxes and a loose grid through the air of the room.
const farRoomPoints=[tableLamp];
for(const [lo,hi] of farBareBoxes){
  for(const u of [0,.5,1])for(const w of [0,.5,1])
    farRoomPoints.push([mix(lo[0],hi[0],u),(lo[1]+hi[1])/2,mix(lo[2],hi[2],w)]);
  // A glance past a window sill can catch just the crown of the logs
  // or a clock finial. Check both ends of each tall fitting as well.
  if(hi[1]-lo[1]>.1)for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])
    farRoomPoints.push([x,y,(lo[2]+hi[2])/2]);
}
for(const x of [-2.9,-1.45,0,1.45,2.9])for(const y of [.9,1.8,2.9])for(const z of [-5.3,-4.2,-3.1,-2,-.9])farRoomPoints.push([x,y,z]);
function farRoomSeen(s){
  const e=s.eye;
  if(far.region===1)return far.door>0&&farDoorwayPoints.some(p=>inView(p,s));
  // Anywhere within the cabin's walls, the room counts as in view.
  if(e[2]<-.2&&e[2]>PORTAL.z-.5&&abs(e[0])<3.4)return true;
  return anyObserved(farRoomPoints,s,EVERY);
}
const farEmpty={on:false,done:false,seen:0,time:0,unseen:0};
function farEmptyUpdate(c,s){
  const R=farEmpty;
  // The three seconds out of view can only matter after 50 seconds on
  // this visit. A room already dark must still be watched on the way back.
  if(!R.on&&(R.done||c.region!==1))return false;
  const seen=farRoomSeen(s);
  if(R.on){
    R.time+=c.dt;
    if(seen)R.seen+=c.dt;
    if(seen||R.seen<.8&&R.time<120)return false;
    R.on=false;R.done=true;
    return true;
  }
  R.unseen=seen?0:R.unseen+c.dt;
  if(c.visit<50||R.unseen<3)return false;
  if(hypot(c.eye[0]-(PORTAL.x0+PORTAL.x1)/2,c.eye[2]-PORTAL.z)<16)return false;
  Object.assign(R,{on:true,seen:0,time:0});
  return true;
}

// ---- 5. The halt's signal. far-rail.js may hang it on far.signal: { lamp: its farLight,
// set(aspect) }, aspect 0 as built and 1 the other. Without that, the director takes the
// most strongly red or green light within 40 m of the halt, swaps its red and green, and
// tints the lamp glass round it the same way (farSignal in lighting.js).
const farSignalState={ready:false,mode:0,light:null,color:null,at:null,points:null,aspect:0,seen:0,unseen:0,rest:0};
function farSignalFind(){
  const S=farSignalState,h=farSites.halt,hook=far.signal;
  S.ready=true;
  if(hook&&typeof hook.set==='function'){
    S.mode=1;S.light=hook.lamp||null;
    S.at=S.light?S.light.p:hook.at||[h[0],farGround(h[0],h[2]),h[2]];
  }else{
    let best=null,most=.35;
    for(const l of far.lights){
      const [r,g,b]=l.color,sum=r+g+b;
      if(!(sum>0)||hypot(l.p[0]-h[0],l.p[2]-h[2])>40||l.color.every((x,i)=>x===farLampColor[i]))continue;
      if(abs(r-g)/sum>most){best=l;most=abs(r-g)/sum}
    }
    if(!best)return;
    S.mode=2;S.light=best;S.color=best.color.slice();S.at=best.p;
  }
  // What it reaches, and a column round the post where an arm may turn.
  S.points=S.light?[...farLightPoints(S.light)]:[];
  const g=farGround(S.at[0],S.at[2]);
  for(const y of [0,1.5,3,4.5,6,7.5])for(let k=0;k<6;k++){
    const a=k*TAU/6;
    S.points.push([S.at[0]+cos(a)*1.6,g+y,S.at[2]+sin(a)*1.6]);
  }
}
function farSignalSet(aspect){
  const S=farSignalState,o=S.color;
  S.aspect=aspect;
  if(S.mode===1)far.signal.set(aspect);
  else if(S.mode===2)S.light.color=aspect?[o[1],o[0],o[2]]:o.slice();
}
function farSignalUpdate(c,s){
  const S=farSignalState,h=farSites.halt;
  if(!S.ready)farSignalFind();
  if(!S.mode)return false;
  S.rest-=c.dt;
  if(c.region!==1||hypot(c.eye[0]-h[0],c.eye[2]-h[2])>170)return false;
  if(farAnySeen(S.points,s)){S.seen+=c.dt;S.unseen=0;return false}
  S.unseen+=c.dt;
  // It changes only after it has been looked at, while no one looks, and not too often.
  if(S.seen<1.2||S.unseen<3||S.rest>0)return false;
  farSignalSet(1-S.aspect);S.seen=0;S.rest=25;
  return true;
}

// ---- Everything back as it was built, on a camera cut. Says whether anything changed.
function farDirectorReset(){
  let changed=false;
  if(resetProcession())changed=true;
  for(const m of farLampsOut.dark){m.light.gain=m.gain;m.dark=false;m.out=0;changed=true}
  farLampsOut.dark.length=0;farDarkData.fill(0);
  farLampsOut.wait=0;
  if(farFigure.state===1){farFigureHide();farFigure.state=0;changed=true}
  farFigure.rest=0;
  if(farPrintState.list)changed=true;
  Object.assign(farPrintState,{list:null,box:farNoPrints,count:0,rest:0});
  if(farEmpty.on)changed=true;
  Object.assign(farEmpty,{on:false,done:false,unseen:0});
  if(farSignalState.aspect){farSignalSet(0);changed=true}
  Object.assign(farSignalState,{seen:0,unseen:0,rest:0});
  farTrail.crumbs.length=0;farTrail.arc=0;farTrail.heading=null;farDirector.visit=0;
  return changed;
}

// ---- The director itself, once a frame. visit is how long the viewer has been on the far
// side this time; the way they have walked since starts with it.
const farDirector={eye:null,region:0,visit:0};
far.onFrame.push(c=>{
  const D=farDirector;
  if(!far.built)return false;
  // A jump of the eye is a camera cut (a preset): nothing is in view across it.
  const cut=D.eye!==null&&hypot(c.eye[0]-D.eye[0],c.eye[1]-D.eye[1],c.eye[2]-D.eye[2])>1.5;
  D.eye=c.eye.slice();
  let changed=false;
  if(cut){changed=farDirectorReset();D.region=c.region}
  if(!(c.dt>0))return changed;
  if(c.region===1){
    if(D.region!==1){
      // A new visit: the way starts again, and the room may show empty once more.
      farTrail.crumbs.length=0;farTrail.arc=0;D.visit=0;
      farEmpty.done=false;farEmpty.unseen=0;farPrintState.count=0;
      resetProcession();
    }
    D.visit+=c.dt;
    farTrailStep(c.eye);
  }
  D.region=c.region;
  // From the front, only anomalies still active from the last visit need
  // a frustum. Their clocks keep running on either side of the doorway.
  const s=c.region===1||farEmpty.on||farFigure.state===1||farPrintState.list?farSightOf(c):null;
  const ctx={eye:c.eye,dt:c.dt,region:c.region,visit:D.visit,walked:farTrail.arc,heading:c.region===1?farTrail.heading:null};
  for(const update of [farLampsUpdate,farFigureUpdate,farPrintsUpdate,farEmptyUpdate,farSignalUpdate,processionUpdate])
    if(update(ctx,s))changed=true;
  return changed;
});

// ---- What the renderer adds to every scene pass (render.js), and the table lamp put out
// while the room shows empty.
const farPrintData=new Float32Array(112);
let lastPrintList=null;
const farNoSignal=[0,0,0,0];
function farDirectorUniforms(lampDim){
  // Once a trail appears its prints never move. Pack it once, then clear
  // the uniform only when the trail disappears or is replaced.
  if(lastPrintList!==farPrintState.list){
    lastPrintList=farPrintState.list;
    farPrintData.fill(0);
    if(lastPrintList)lastPrintList.forEach((p,k)=>farPrintData.set([p.x,p.z,p.a,p.w],4*k));
  }
  const S=farSignalState,tinted=S.mode===2&&S.aspect===1;
  const peak=tinted?max(...S.color)||1:1;
  return {farBare:farEmpty.on?1:0,lampDim:farEmpty.on?1:lampDim,
    'farDark[0]':farDarkData,'farPrints[0]':farPrintData,farPrintBox:farPrintState.box,
    farSignal:tinted?[...S.light.p,.6]:farNoSignal,farSignalTint:tinted?[S.color[1]/peak,S.color[0]/peak,S.color[2]/peak,1]:farNoSignal};
}
