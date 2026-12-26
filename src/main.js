'use strict';
const canvas=document.getElementById('night'),options=new URLSearchParams(location.search);
const help=document.getElementById('help');
const viewKeys=document.getElementById('viewKeys');
const touchInput=matchMedia('(pointer:coarse)');
const pauseMenu=document.getElementById('pauseMenu'),viewChoice=document.getElementById('viewChoice');
const fullScreenSwitch=document.getElementById('fullScreenSwitch');
// Unlock once per page, independently of the ritual a preset can restart.
let viewsUnlocked=false,viewNoticeUntil=0;
const cameras=[
  {eye:[5.247,1.306,13.862], focus:[-.427,3.51,-.71],fov:.879},
  {eye:[.437,1.58,7.92], focus:[-.19,2.143,-.61],fov:.827},
  {eye:[1.043,1.142,10.98], focus:[-.515,2.631,-.414],fov:.956},
  // Inside, from beside the hearth: across the table to the door and the left front window.
  {eye:[1.38,2.22,-4.1], focus:[-1.14,1.82,-.99],fov:.956},
  // The far side (region 1), with the barred door standing open behind the viewer. Their
  // eye heights are above the ground where they stand.
  // At the foot of the ruin's back steps: the frost meadow, the path and its lamps south.
  {eye:[-2.05,1.5,-8.6], focus:[1.1,13.5,-38],fov:1.19,region:1},
  // Out in the meadow, looking back at the ruin and the lit doorway in its back wall.
  {eye:[6.2,1.46,-23.5], focus:[-2.2,2.05,-5.8],fov:.74,region:1},
  // The later areas (phase 9). At the end of the boathouse jetty on the Black Mere: the
  // island's dead tree against the low moon, both mirrored in the still water.
  {eye:[-100.3,1.55,-77.6], focus:[-82,-1.45,-124],fov:.9,region:1},
  // In the Hollow Village, on the entry lane: the green, its well and market cross, and the
  // chapel tower dark against the moon.
  {eye:[64.5,1.5,-75.8], focus:[84,7.45,-98],fov:.9,region:1},
  // On the north bank of the ravine, at the foot of the footbridge, its lantern lit over
  // the far end and the halt path going on into the wood.
  {eye:[-1.2,1.5,-202.3], focus:[3,-3.29,-212],fov:.9,region:1}
];
const draw=renderer(canvas,options.has('still'));
// Watches where the viewer goes and what they can see, and moves what waits in the windows.
const director=dreadDirector();
const keys=new Set(),touches=new Map();
const still=options.has('still');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const forceNoFlash=reducedMotion||options.has('noflash');
let reduced=true,entered=false,paused=true;
let sound=null,audible=false,cam,x,z,yaw,pitch,fov,eyeHeight,walk=0;
// Which side of the barred door the viewer stands on (0 the front, 1 the far side), and the
// height of the floor under their feet.
let region=0,feet=0;
let t=0,changed=true,cut=true,subframe=0,prevTime=performance.now();
let scale=1,qualityCounter=0,interval=0;
let framePending=false;
function queueFrame(){
  if(framePending)return;
  framePending=true;
  requestAnimationFrame(frame);
}
// A moment's closer look at something: the view turns toward it and narrows, then eases
// back. w is how far it has turned (0..1); it holds for hold seconds, then lets go.
let look=null;
function lookAt(at,narrow,hold){look={at,narrow,hold,t:0,w:look?look.w:0}}
function letGo(steering=false){
  if(!look)return;
  // Manual steering takes over at the last displayed angle. Otherwise
  // the fading close-up keeps pulling against the mouse until it lets go.
  if(steering&&!look.free&&shown){
    const d=shown.forward;
    yaw=atan2(d[0],-d[2]);pitch=Math.asin(clamp(d[1],-1,1));
    look.free=true;
  }
  look.hold=min(look.hold,look.t);
}
// The barred door's cold light swells when it is tried: seconds since, or -1.
let coldTried=-1;
function selectView(i){
  if(!viewsUnlocked||!cameras[i])return;
  resetPointer();
  viewNoticeUntil=0;
  placeCamera(cameras[i]);
}
function placeCamera(viewpoint){
  cam=viewpoint;
  region=far.region=cam.region||0;
  x=cam.eye[0];z=cam.eye[2];eyeHeight=cam.eye[1];
  // The far side's views stand on its ground, with the barred door left open behind.
  setBarred(region===1);
  feet=region===1?farFloorAt(x,z,1e3):floorAt(x,z);
  if(region===1)eyeHeight+=feet;
  const d=norm(sub(cam.focus,[x,eyeHeight,z]));
  yaw=atan2(d[0],-d[2]);pitch=Math.asin(d[1]);fov=cam.fov;
  changed=cut=true;walk=0;look=null;
  restDoor();
  resetRitual(region===1);
  if(!still)enterCabin();
}
function pan(dx,dy){
  if(!dx&&!dy)return;
  letGo(true);
  // Turn all the way round; look up and down short of straight.
  yaw=(yaw+dx*fov/innerHeight)%TAU;
  pitch=clamp(pitch-dy*fov/innerHeight,-1.555,1.555);
  changed=true;
}
function zoom(f){letGo();fov=clamp(fov*f,.338,1.233);changed=true}
function step(side,forward){
  const dx=forward*sin(yaw)+side*cos(yaw),dz=-forward*cos(yaw)+side*sin(yaw);
  const [a,b]=region===0?walkTo(x,z,dx,dz):farWalkTo(x,z,dx,dz,feet);
  // Through the open doorway the viewer passes from one side to the other. There is no
  // jump: the doorway's two sides meet in the plane of the wall.
  if(far.door>.6&&a>=PORTAL.x0&&a<=PORTAL.x1){
    if(region===0&&z>PORTAL.z&&b<=PORTAL.z){
      region=far.region=1;ritual.crossed=true;
      if(!viewsUnlocked){
        viewsUnlocked=true;viewKeys.hidden=false;viewNoticeUntil=t+4.5;
      }
    }
    else if(region===1&&z<=PORTAL.z&&b>PORTAL.z)region=far.region=0;
  }
  const dist=hypot(x-a,z-b);
  x=a;z=b;walk+=dist;
  if(region===1)ritual.distance+=dist;
  else enterCabin();
  feet=region===0?floorAt(x,z):farFloorAt(x,z,feet);
  eyeHeight=mix(eyeHeight,1.42+feet,clamp(2.8*dist));
  changed=true;
}
placeCamera(cameras[0]);

// Things in the cabin that answer when the viewer reaches for them, with E, a click while
// the mouse is captured, or a tap that doesn't drag. The prompt uses the same ray.
const REACH=2.1;
// How far along the ray o + d·t (d of unit length) it first meets a plane or a sphere.
function rayPlane(o,d,p,n){
  const den=dot(d,n),t=abs(den)<1e-6?-1:dot(sub(p,o),n)/den;
  return t>0?t:Infinity;
}
function raySphere(o,d,c,r){
  const oc=sub(o,c),b=dot(oc,d),q=dot(oc,oc)-r*r,disc=b*b-q;
  if(disc<0)return Infinity;
  const t=-b-sqrt(disc);
  return t>0?t:q<0?0:Infinity;
}
// The same point at the hit, for the flat things, to check it lands on them.
const landing=(o,d,t,inside)=>t<Infinity&&inside(at(o,d,t))?t:Infinity;
const touchables={
  // The front door's leaf, wherever it has swung to.
  door(o,d){
    const a=doorSwing.angle,axis=doorAxis(a),along=[-cos(a),0,-sin(a)],n=[sin(a),0,-cos(a)];
    return landing(o,d,rayPlane(o,d,axis,n),p=>{
      const s=dot(sub(p,axis),along);
      return s>=0&&s<=doorSwing.length&&p[1]>=.84&&p[1]<=3.11;
    });
  },
  // The severed telephone (its receiver and box).
  handset:(o,d)=>raySphere(o,d,HANDSET,.2),
  // The barred door at the back, from the room side only.
  barred:(o,d)=>d[2]>=0?Infinity:landing(o,d,rayPlane(o,d,[0,0,-5.47],Z),
    p=>p[0]>=-2.86&&p[0]<=-1.74&&p[1]>=.8&&p[1]<=2.96),
  // The sketch on the table, from above.
  sketch:(o,d)=>d[1]>=0?Infinity:landing(o,d,rayPlane(o,d,sketchAt,Y),
    p=>hypot(p[0]-sketchAt[0],p[2]-sketchAt[2])<.24),
  journal(o,d){
    const t=rayPlane(o,d,journalAt,Y);
    if(d[1]>=0||t>REACH||raySphere(o,d,tableLamp,.092)<t)return Infinity;
    const offset=sub(at(o,d,t),journalAt);
    return abs(dot(offset,journalRight))<.134&&abs(dot(offset,journalDown))<.16?t:Infinity;
  }
};
// The nearest thing within reach along a ray, or null. All of them are in the room.
function reachFor(o,d){
  // Even at the tip of its swing the front door stays behind z = 0,
  // and the other targets are deeper inside. No trail ray can reach them.
  if(region!==0||o[2]>REACH)return null;
  let best=null,near=REACH;
  for(const name in touchables){
    if(!available(name))continue;
    const hit=touchables[name];
    const t=hit(o,d);
    if(t<=near){near=t;best=name}
  }
  return best;
}
// Where a sound from p sits for the viewer, left (-1) to right (1), as sound.js pans it.
function panOf(p){
  const dx=p[0]-x,dz=p[2]-z,dist=hypot(dx,dz)||1e-3;
  return clamp((dx*cos(yaw)+dz*sin(yaw))/dist,-1,1)*.85;
}
function play(name,p,gain=1){if(sound)sound.trigger(name,panOf(p),gain)}
function touch(name){
  if(!available(name))return;
  changed=true;
  if(name==='door'){pushDoor(x,z);play('hinge',[doorHinge[0]-.5,0,doorHinge[2]-.4])}
  // Lifting the receiver: lean in to it for a couple of seconds while the line answers.
  if(name==='handset'){lookAt(HANDSET,.22,2.2);play('handset',HANDSET)}
  // The bar comes up and the door swings in; reached for again, it swings shut and the
  // bar drops back. The cold light under it swells as it starts to open.
  if(name==='barred'){
    barredSwing.want=!barredSwing.want;
    if(barredSwing.want)coldTried=0;
  }
  // Lean over the sketch and stay there until the viewer moves or reaches again.
  if(name==='sketch')lookAt(sketchAt,.5,Infinity);
  if(name==='journal')lookAt(journalAt,.62,Infinity);
}
// What was drawn last, so a click or the cursor can be traced into the scene.
let shown=null;
function rayThrough(cx,cy){
  const {eye,forward,fov:angle,aspect}=shown,f=Math.tan(angle/2);
  const right=norm(cross(forward,Y)),up=cross(right,forward);
  const u=(2*cx/innerWidth-1)*f*aspect,v=(1-2*cy/innerHeight)*f;
  return [eye,norm(at(at(forward,right,u),up,v))];
}
// Reaching: a held look lets go; otherwise whatever is in reach along the ray answers.
function reach(ray){
  if(paused)return;
  if(look&&look.t<look.hold){letGo();changed=true;return}
  const name=ray&&reachFor(...ray);
  if(name)touch(name);
}
// Mouse look, as in a game: a click captures the mouse, moving it turns the view, and Esc
// lets it go. While it is captured a click reaches for what is straight ahead, as E does;
// the click that captures it only captures it. Touch and pens drag to look and tap to
// reach, and so does a mouse wherever the page cannot capture it.
let press=null,locked=false;
let motionX=0,motionY=0,freshLock=true;
// Keep the thumb on the movement pad separate from the fingers that
// look, pinch and reach on the canvas. Both hands can act at once.
const stride=document.getElementById('stride'),audioSwitch=document.getElementById('audioSwitch');
let finger=null,stickX=0,stickY=0;
function releaseStride(){
  finger=null;stickX=stickY=0;
  stride.lastElementChild.style.transform='';
}
function moveStride(e){
  if(e.pointerId!==finger)return;
  const rect=stride.getBoundingClientRect();
  const a=e.clientX-rect.left-rect.width*.5,b=e.clientY-rect.top-rect.height*.5;
  const r=hypot(a,b),amount=clamp((r-5)/34)/max(1,r);
  stickX=a*amount;stickY=-b*amount;
  stride.lastElementChild.style.transform='translate('+stickX*31+'px,'+(-stickY*31)+'px)';
}
// Pointer lock can take effect before pointerlockchange arrives. Only
// track a drag if the browser accepted capture for this active pointer.
function captureDrag(target,id){
  if(document.pointerLockElement)return false;
  try{target.setPointerCapture(id);return true}
  catch(err){
    if(err.name==='InvalidStateError'||err.name==='NotFoundError')return false;
    throw err;
  }
}
stride.addEventListener('pointerdown',e=>{
  if(!entered||paused||finger!==null||!captureDrag(stride,e.pointerId))return;
  finger=e.pointerId;moveStride(e);
});
stride.addEventListener('pointermove',moveStride);
for(const event of ['pointerup','pointercancel','lostpointercapture'])
  stride.addEventListener(event,e=>{if(finger===e.pointerId)releaseStride()});
function resetPointer(){
  press=null;touches.clear();releaseStride();
  motionX=motionY=0;freshLock=true;
}
// Discard isolated cursor warps, including a recenter on capture. Integrate
// small samples once per frame, bounding the turn as a vector (in radians).
function queueMotion(dx,dy){
  if(!Number.isFinite(dx)||!Number.isFinite(dy)||(!dx&&!dy))return;
  const limit=innerHeight*(freshLock?.045:.16)/fov;
  freshLock=false;
  if(dx*dx+dy*dy>limit*limit)return;
  motionX+=dx;motionY+=dy;
}
function applyMotion(){
  if(!motionX&&!motionY)return;
  const scale=min(1,.235*innerHeight/(fov*hypot(motionX,motionY)));
  pan(motionX*scale,motionY*scale);
  motionX=motionY=0;
}
const canLock=!still&&typeof canvas.requestPointerLock==='function';
function capture(){
  try{const pending=canvas.requestPointerLock();if(pending&&pending.catch)pending.catch(()=>{})}catch(err){}
}
document.addEventListener('pointerlockchange',()=>{
  locked=document.pointerLockElement===canvas;
  resetPointer();changed=true;
});
document.addEventListener('mousemove',e=>{
  if(locked&&!document.hidden&&document.pointerLockElement===canvas)queueMotion(e.movementX,e.movementY);
});
canvas.addEventListener('pointerdown',e=>{
  if(!entered)return;
  if(e.pointerType==='mouse'&&canLock){
    if(locked){if(e.button===0&&shown)reach([shown.eye,shown.forward]);return}
    // If the capture fails, this press still drags to look.
    capture();
  }
  if(!captureDrag(canvas,e.pointerId))return;
  touches.set(e.pointerId,[e.clientX,e.clientY]);
  press=touches.size===1&&e.button===0&&!(e.pointerType==='mouse'&&canLock)?{id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,far:0}:null;
});
canvas.addEventListener('pointerup',e=>{
  if(press&&press.id===e.pointerId&&press.far<7&&e.timeStamp-press.at<450&&shown&&!still){
    if(touchInput.matches&&document.body.classList.contains('clean'))document.body.classList.remove('clean');
    else reach(rayThrough(e.clientX,e.clientY));
  }
  press=null;
});
canvas.addEventListener('pointermove',e=>{
  if(locked)return;
  if(press&&press.id===e.pointerId)press.far=max(press.far,hypot(e.clientX-press.x,e.clientY-press.y));
  if(!touches.has(e.pointerId))return;
  if(press&&press.far<7)return;
  const next=[e.clientX,e.clientY],old=touches.get(e.pointerId);
  if(touches.size===1){
    const dx=next[0]-old[0],dy=next[1]-old[1];
    if(e.pointerType==='mouse')queueMotion(dx,dy);
    else pan(dx,dy);
  }
  else{
    const other=Array.from(touches.entries()).find(([id])=>id!==e.pointerId)[1];
    const gap=p=>hypot(p[0]-other[0],p[1]-other[1]);
    zoom((gap(old)+6)/(gap(next)+6));
  }
  touches.set(e.pointerId,next);
});
for(let evt of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(evt,e=>touches.delete(e.pointerId));
canvas.addEventListener('pointercancel',()=>{press=null});
canvas.addEventListener('wheel',e=>{
  if(!entered)return;
  e.preventDefault();zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?.035:.001),-.29,.29)));
},{passive:false});
function syncAudio(){
  if(sound)sound.setAudible(audible&&!document.hidden&&!pauseMenu.open);
}
function toggleAudio(){
  if(!entered||!window.AudioContext)return;
  if(!sound){
    sound=ambience();
    for(const hook of far.onSound)hook(sound);
  }
  audible=!audible;syncAudio();
  audioSwitch.textContent=audible?'Sound on':'Sound off';
  audioSwitch.setAttribute('aria-pressed',String(audible));
}
audioSwitch.addEventListener('click',toggleAudio);
function toggleFullscreen(){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else if(document.fullscreenEnabled)document.documentElement.requestFullscreen().catch(()=>{});
}
function fullscreenLabel(){
  fullScreenSwitch.hidden=!document.fullscreenEnabled;
  fullScreenSwitch.textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen';
}
document.addEventListener('fullscreenchange',fullscreenLabel);
fullScreenSwitch.addEventListener('click',toggleFullscreen);
// Pause also serves as the touch controls guide. A native dialog keeps focus
// inside the menu and stops taps on its backdrop from reaching the scene.
function setPaused(value){
  if(!entered)return;
  keys.clear();resetPointer();
  paused=value;changed=cut=true;
  if(paused&&touchInput.matches){
    help.hidden=true;
    viewChoice.hidden=!viewsUnlocked;viewChoice.value='';
    fullscreenLabel();
    pauseMenu.showModal();
  }else if(pauseMenu.open){
    pauseMenu.close();
    prevTime=performance.now();
    queueFrame();
  }
  syncAudio();
}
document.getElementById('pauseGame').addEventListener('click',()=>setPaused(true));
function resumeGame(){
  if(viewChoice.value)selectView(Number(viewChoice.value)-1);
  setPaused(false);
}
document.getElementById('resumeGame').addEventListener('click',resumeGame);
pauseMenu.addEventListener('cancel',e=>{e.preventDefault();setPaused(false)});
document.getElementById('hideControls').addEventListener('click',()=>{
  document.body.classList.remove('arrive');
  document.body.classList.add('clean');
  resumeGame();
});
promptBox.addEventListener('click',()=>{if(shown)reach([shown.eye,shown.forward])});
const keyboardLabel=canvas.getAttribute('aria-label');
function inputLabels(){
  const touch=touchInput.matches;
  if(touch)help.hidden=true;
  canvas.setAttribute('aria-label',touch?'The cabin at night. Swipe to look, drag the circle to walk, tap to interact. Tap Pause for controls.':keyboardLabel);
  document.getElementById('reachKey').textContent=touch?'Tap':'E';
  promptBox.tabIndex=touch?0:-1;
  if(entered&&paused)setPaused(true);
}
inputLabels();
touchInput.addEventListener('change',inputLabels);
// What the sound engine hears each frame: where the viewer is, and what the director
// knows and has just done.
// On the far side the front's rain, roof and room fall silent (far: true).
const listener=walking=>({x,z,yaw,walk,walking,dread:director.dread,visits:director.interiorVisits,
  events:region===0?director.events:[],watchingClock:director.watchingClock,rockerSwing:director.rockerSwing,
  seamNear:director.seamNear,slit:director.scene.seamB[3]>0,hush:director.hush,far:region===1,door:far.door});
window.addEventListener('keydown',e=>{
  if(!entered||e.ctrlKey||e.altKey||e.metaKey)return;
  const key=e.key.toLowerCase();
  if(pauseMenu.open){
    if(!e.repeat&&e.target!==viewChoice&&(key==='p'||key==='h'))setPaused(false);
    return;
  }
  if(key.startsWith('arrow'))e.preventDefault();
  if(e.repeat)return;
  keys.add(key);
  if(key>='1'&&key<='9'&&key.length===1)selectView(+key-1);
  if(key==='e'&&shown&&!still)reach([shown.eye,shown.forward]);
  if(key==='h'&&touchInput.matches){setPaused(true);return}
  if(key==='h'||key==='i'){
    document.body.classList.remove('arrive');
    if(key==='h'){document.body.classList.remove('clean');help.hidden=!help.hidden}
    else{help.hidden=true;releaseStride();document.body.classList.toggle('clean')}
  }
  if(key==='p')setPaused(!paused);
  if(key==='m')toggleAudio();
  if(key==='f')toggleFullscreen();
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{keys.clear();resetPointer()});
window.addEventListener('focus',resetPointer);
window.addEventListener('resize',()=>{resetPointer();cut=changed=true});
document.addEventListener('visibilitychange',()=>{
  keys.clear();resetPointer();syncAudio();prevTime=performance.now();cut=changed=true;
});
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();showError('Graphics interrupted. Restoring the forest…');
});
canvas.addEventListener('webglcontextrestored',()=>location.reload());

function frame(now){
  framePending=false;
  // While the touch guide is open, keep the same frozen scene under it.
  // Closing the dialog restarts the frame loop with a fresh timestamp.
  if(pauseMenu.open)return;
  const delta=max(.0001,(now-prevTime)/1000),dt=min(.071,delta);
  prevTime=now;
  applyMotion();
  const forward=stickY+Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'));
  const side=stickX+Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
  const walking=side!==0||forward!==0;
  if(walking&&!paused){
    letGo();
    const speed=dt*(keys.has('shift')?2.75:1.67)/max(1,hypot(side,forward));
    step(side*speed,forward*speed);
  }
  if(!paused&&region===0&&swingDoorToward(x,z,dt))changed=true;
  const barredMoved=!paused&&moveBarred(x,z,dt,region===0,stage=>{
    if(stage==='lift'||stage==='drop')play('latch',coldSeam);
    else play('hinge',[barredHinge[0]+.5,1.6,barredHinge[2]]);
  });
  if(barredMoved)changed=true;
  if(!paused){
    t+=dt;
    // Adjust the interactive resolution only after a sustained slow interval.
    if(delta<.25){qualityCounter++;interval+=delta}
    if(qualityCounter>=84){
      const avg=interval/qualityCounter;
      if(avg>.045)scale=max(.605,scale*.857);
      if(avg<.021)scale=min(1,scale*1.05);
      qualityCounter=0;interval=0;
    }
  }
  // The director sees the same view the frame will draw, every frame, drawn or not.
  // Read the viewport once before the prompt and guide update the DOM.
  const width=innerWidth,height=innerHeight,aspect=width/height;
  const eye=[x,eyeHeight+(walking&&!paused?.018*sin(walk*9.84):0),z];
  let forwardDir=[sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)],sight=fov;
  // A closer look turns the view toward the thing and narrows it, on the real clock,
  // so it still happens while the scene is paused.
  if(look){
    look.t+=dt;
    const goal=look.t<look.hold?1:0;
    look.w+=(goal-look.w)*(1-exp(-dt*4.5));
    if(!goal&&look.w<.002)look=null;
    else{
      const w=look.w*look.w*(3-2*look.w);
      if(!look.free)forwardDir=norm(lerp(forwardDir,norm(sub(look.at,eye)),w));
      sight=fov*(1-look.narrow*w);
    }
    changed=true;
  }
  // The cold light under the barred door: up in a moment, down over a couple of seconds.
  // Once the door stands open there is no gap under it to shine through.
  if(!paused&&coldTried>=0){
    coldTried+=dt;
    director.scene.coldPulse=(1-exp(-coldTried*14))*exp(-coldTried*1.7);
    if(coldTried>4){coldTried=-1;director.scene.coldPulse=0}
    changed=true;
  }
  if(far.door>0)director.scene.coldPulse=mix(director.scene.coldPulse,-1/2.2,clamp(far.door*3));
  const viewAngle=min(1.88,2*Math.atan(Math.tan(sight/2)*max(1,.969/aspect)));
  shown={eye,forward:forwardDir,fov:viewAngle,aspect};
  // The front's director waits while the viewer is on the far side, and the slit of light
  // under the barred door has nothing to shine through while it stands open.
  if(region===0&&director.update({eye,forward:forwardDir,fov:viewAngle,aspect,zoom:sight,dt:paused?0:dt,cut}))changed=true;
  updateRitual(paused?0:dt);
  if(!paused)wakeBats(x,z,region,t);
  guidance(shown,barredMoved);
  if(far.door>0)director.scene.seamB[3]=0;
  // The far side's own hooks (later phases: its sound and its quiet anomalies).
  const frameState={eye,forward:forwardDir,region,door:far.door,dt:paused?0:dt,t};
  for(const hook of far.onFrame)if(hook(frameState))changed=true;
  // Sound follows the director, so this frame's events (a tick, a creak) play now.
  if(sound)sound.update(listener(walking&&!paused),dt);
  if(changed)subframe=0;
  if(!paused||changed||subframe<10){
    const ratio=still?1:min(devicePixelRatio||1,sqrt(2880000/(width*height)))*(paused?1:scale);
    const w=max(1,Math.round(width*ratio)),h=max(1,Math.round(height*ratio));
    const shot={eye,focus:add(eye,forwardDir),fov:viewAngle};
    if(still){
      const samples=clamp(floor(+options.get('samples')||12),1,32);
      for(let i=0;i<samples;i++)draw(shot,0,w,h,true,i===0,director.scene,i===samples-1);
    }else draw(shot,t,w,h,paused&&!changed,cut||(paused&&changed),director.scene);
    subframe++;changed=false;cut=false;
  }
  if(entered)queueFrame();
}
// One static view behind the warning. No animation loop, director time,
// sound or movement until the player makes an explicit choice.
frame(prevTime);
statusBox.hidden=true;
if(still)entryScreen.hidden=true;
else{
  const gentle=document.getElementById('gentle'),full=document.getElementById('full');
  function begin(skip){
    if(entered)return;
    reduced=forceNoFlash||skip;
    entered=true;paused=false;
    entryScreen.hidden=true;canvas.focus();
    document.getElementById('touchControls').hidden=false;
    document.body.classList.add('arrive');
    prevTime=performance.now();
    queueFrame();
  }
  full.hidden=forceNoFlash;
  gentle.addEventListener('click',()=>begin(true));
  full.addEventListener('click',()=>begin(false));
  choices.hidden=false;
}
