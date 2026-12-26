'use strict';
// Walking: where the viewer may stand, what they bump into, the floor under them,
// the front door, which swings open as they come near, and the barred door at the back,
// which opens only when they reach for it. Walking on the far side is in far.js.
// Distances are for the viewer's center; the body is a circle of radius BODY.
const BODY=.26;
// Places the viewer can be. Each test takes a point and says whether it is inside.
const rect=(x0,x1,z0,z1)=>(x,z)=>x>=x0&&x<=x1&&z>=z0&&z<=z1;
const walkZones=[
  // The trail, from the steps out to where the woods close in.
  (x,z)=>z>=1.9&&z<=15.146&&abs(x-trail(z)*smooth(3.45,7.741,z))<=.719+1.092*smooth(3.435,4.988,z),
  rect(-3.16,3.16,.40,1.53),   // the porch, inside its railings
  rect(-.72,.72,1.5,1.95),     // the gap in the porch rail at the top of the steps
  rect(-.30,.30,-.62,.45),     // the doorway
  rect(-3.02,3.02,-5.31,-.57), // the room
  rect(1.42,4.4,2.2,3.95),     // the yard right of the steps
  rect(.5,1.8,3.72,4.4),       // round the foot of the right handrail, back to the trail
  rect(3.86,5.75,-4.6,3.7),    // the clearing down the right side of the cabin
  rect(5.6,6.55,-3.4,-1),      // round the far side of the dead tree there
  // Over the barred door's sill while it stands open.
  (x,z)=>far.door>.6&&farDoorway(x,z)
];
// Things in the way, as circles [x, z, radius] and boxes [x0, x1, z0, z1].
const solidCircles=[
  [lamp[0],lamp[2],.16],[2.61,.907,.5],[3.71,2.0,.12],
  [5.46,-2.19,.36],[6.106,1.34,.42],[5.87,2.574,.12],[6.435,4.308,.2],
  // Inside: the stool and the two posts under the loft.
  [.62,-3.45,.24],[-1.7,-1.95,.09],[1.7,-1.95,.09],
  // The cairns along the trail.
  ...cairnSpots
];
const solidBoxes=[
  [-3.082,-1.334,-.2,.33],[1.332,3.08,-.2,.33],
  [3.4,3.89,-2.679,-1.101],[3.4,3.89,-5.117,-3.663],[3.5,4.56,-3.66,-1.49],
  // Inside: the hearth and its stone, the table, the ladder and the woodbox.
  [1.72,3.3,-4.2,-2.93],[-1.08,.38,-3.65,-2.65],[-2.62,-1.98,-2.95,-1.9],[2.55,3.25,-2.9,-2.3]
];
// Distance from point p to the segment a-b, in the ground plane.
function segmentDistance(px,pz,ax,az,bx,bz){
  const dx=bx-ax,dz=bz-az,t=clamp(((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz||1));
  return hypot(px-ax-dx*t,pz-az-dz*t);
}
// pushed is null while the door follows the viewer, or 'open' / 'rest' once they have
// pushed it themselves; it holds there until they walk away from it.
const doorSwing={angle:doorRest,open:doorRest+.86,length:1.11,pushed:null};
// The barred door: angle about its hinge (0 shut, open swung into the room), lift of the
// bar (0 in its brackets, 1 down on the floor), and want, whether it is opening.
const BARRED_OPEN=1.48,BARRED_LENGTH=1.08;
const barredSwing={angle:0,lift:0,want:false};
function barredTip(angle){return [barredHinge[0]+cos(angle)*BARRED_LENGTH,barredHinge[2]+sin(angle)*BARRED_LENGTH]}
function doorTip(angle,axis=doorAxis(angle)){
  return [axis[0]-cos(angle)*doorSwing.length,axis[2]-sin(angle)*doorSwing.length];
}
// The posts of each fence, left and right, in order from the cabin outward.
let fences=null;
const fenceLines=()=>fences??=[-1,1].map(d=>fencePosts.filter(p=>p[2]===d).sort((p,q)=>p[1]-q[1]));
function blocked(x,z,doorAngle=doorSwing.angle,barredAngle=barredSwing.angle){
  for(const [cx,cz,r] of solidCircles)if(hypot(x-cx,z-cz)<r+BODY)return true;
  for(const [x0,x1,z0,z1] of solidBoxes)if(x>x0-BODY&&x<x1+BODY&&z>z0-BODY&&z<z1+BODY)return true;
  // Posts are sorted by z. A rail can only reach as far as its two
  // endpoints, and it has slightly less clearance than a post.
  const pad=.1+BODY;
  for(const line of fenceLines())for(let i=0;i<line.length;i++){
    const p=line[i],next=line[i+1],dz=z-p[1];
    if(dz < -pad)break;
    if(dz<=pad&&hypot(x-p[0],dz)<pad)return true;
    if(next&&z-next[1]<=pad&&segmentDistance(x,z,p[0],p[1],next[0],next[1])<.08+BODY)return true;
  }
  if(barredAngle>.004){
    const [bx,bz]=barredTip(barredAngle);
    if(segmentDistance(x,z,barredHinge[0],barredHinge[2],bx,bz)<.05+BODY)return true;
  }
  const axis=doorAxis(doorAngle),[tx,tz]=doorTip(doorAngle,axis);
  return segmentDistance(x,z,axis[0],axis[2],tx,tz)<.06+BODY;
}
const standable=(x,z)=>walkZones.some(inside=>inside(x,z))&&!blocked(x,z);
// Move by (dx, dz), sliding along whatever stops the full step.
function walkTo(x,z,dx,dz){
  const a=x+dx,b=z+dz;
  if(standable(a,b))return [a,b];
  if(standable(a,z))return [a,z];
  if(standable(x,b))return [x,b];
  return [x,z];
}
// Floor height under the viewer: the ground, the steps up to the porch, or the boards.
function floorAt(x,z){
  if(z<-.31&&abs(x)<3.28)return .8;
  if(abs(x)<1.05&&z<3.566)return mix(max(0,ground(x,z)),.827,clamp((3.566-z)/1.546));
  if(z<1.95&&abs(x)<3.6)return .827;
  return max(0,ground(x,z));
}
// The door swings wide while the viewer is close or inside, and back when they leave.
// It never swings into them.
const doorDistance=(x,z)=>hypot(x*.8,z-.2);
function doorWants(x,z){
  if(sealed())return 0;
  if(doorSwing.pushed)return doorSwing.pushed==='open'?doorSwing.open:doorRest;
  return doorDistance(x,z)<1.6||z<-.1&&abs(x)<3.28?doorSwing.open:doorRest;
}
// A push sends the door the other way from where it was going: wide if it was settling
// ajar, back to ajar if it was opening for them.
function pushDoor(x,z){
  doorSwing.pushed=doorWants(x,z)===doorSwing.open?'rest':'open';
}
function swingDoorToward(x,z,dt){
  if(doorSwing.pushed&&doorDistance(x,z)>2.8&&!(z<-.1&&abs(x)<3.28))doorSwing.pushed=null;
  const want=doorWants(x,z);
  const next=doorSwing.angle+(want-doorSwing.angle)*(1-exp(-dt*3.2));
  if(abs(next-doorSwing.angle)<1e-5)return false;
  if(blocked(x,z,next)&&!blocked(x,z,doorSwing.angle))return false;
  doorSwing.angle=next;swingDoor(next);
  return true;
}
function restDoor(){doorSwing.angle=doorRest;doorSwing.pushed=null;swingDoor(doorRest)}
// The barred door set at once, open or shut, as a preset view finds it.
function setBarred(open){
  barredSwing.want=open;barredSwing.angle=open?BARRED_OPEN:0;barredSwing.lift=open?1:0;
  swingBarred(barredSwing.angle,barredSwing.lift);far.door=open?1:0;
}
// Moves the barred door a step toward what was asked: the bar comes up and down first,
// then the door swings; shutting is the same the other way. It never swings into the
// viewer. Returns which part moved ('bar', 'door') or null, and calls ready(stage) as each
// stage begins, for the sound.
function moveBarred(x,z,dt,viewerHere,ready){
  const b=barredSwing,step=(from,to)=>{
    const next=from+(to-from)*(1-exp(-dt*2.4));
    return abs(to-next)<.004?to:next;
  };
  let moved=null;
  if(b.want){
    if(b.lift<1){if(b.lift===0)ready('lift');b.lift=min(1,b.lift+dt/1.25);moved='bar'}
    else if(b.angle<BARRED_OPEN){
      if(b.angle===0)ready('swing');
      const next=step(b.angle,BARRED_OPEN);
      if(!(viewerHere&&blocked(x,z,doorSwing.angle,next)&&!blocked(x,z,doorSwing.angle,b.angle))){b.angle=next;moved='door'}
    }
  }else if(b.angle>0){
    if(b.angle===BARRED_OPEN)ready('close');
    const next=step(b.angle,0);
    if(!(viewerHere&&blocked(x,z,doorSwing.angle,next)&&!blocked(x,z,doorSwing.angle,b.angle))){b.angle=next;moved='door'}
  }else if(b.lift>0){
    b.lift=max(0,b.lift-dt/1.0);moved='bar';
    if(b.lift===0)ready('drop');
  }
  if(moved){swingBarred(b.angle,b.lift);far.door=b.angle/BARRED_OPEN}
  return moved;
}
