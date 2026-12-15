'use strict';
const canvas=document.getElementById('night'),options=new URLSearchParams(location.search);
const help=document.getElementById('help');
const cameras=[
  {eye:[5.247,1.306,13.862], focus:[-.427,2.584,-.71],fov:.772},
  {eye:[.437,1.58,7.92], focus:[-.19,2.143,-.61],fov:.827},
  {eye:[1.043,1.142,10.98], focus:[-.515,2.631,-.414],fov:.956}
];
const draw=renderer(canvas);
// Watches where the viewer goes and what they can see, and moves what waits in the windows.
const director=dreadDirector();
const keys=new Set(),touches=new Map();
const still=options.has('still');
let paused=still||matchMedia('(prefers-reduced-motion: reduce)').matches;
let sound=null,audible=false,cam,x,z,yaw,pitch,fov,eyeHeight,walk=0;
let t=0,changed=true,cut=true,subframe=0,prevTime=performance.now();
let scale=1,qualityCounter=0,interval=0;
function selectView(i){
  cam=cameras[i]||cameras[0];
  x=cam.eye[0];z=cam.eye[2];eyeHeight=cam.eye[1];
  const d=norm(sub(cam.focus,cam.eye));
  yaw=atan2(d[0],-d[2]);pitch=Math.asin(d[1]);fov=cam.fov;
  changed=cut=true;walk=0;
  restDoor();
}
function pan(dx,dy){
  // Turn all the way round; look up and down short of straight.
  yaw=(yaw+dx*fov/innerHeight)%TAU;
  pitch=clamp(pitch-dy*fov/innerHeight,-1.25,1.25);
  changed=true;
}
function zoom(f){fov=clamp(fov*f,.338,1.233);changed=true}
function step(side,forward){
  const [a,b]=walkTo(x,z,forward*sin(yaw)+side*cos(yaw),-forward*cos(yaw)+side*sin(yaw));
  const dist=hypot(x-a,z-b);
  x=a;z=b;walk+=dist;
  eyeHeight=mix(eyeHeight,1.42+floorAt(x,z),clamp(2.8*dist));
  changed=true;
}
selectView(Number(options.get('view'))-1);
canvas.addEventListener('pointerdown',e=>{
  canvas.setPointerCapture(e.pointerId);
  touches.set(e.pointerId,[e.clientX,e.clientY]);
});
canvas.addEventListener('pointermove',e=>{
  if(!touches.has(e.pointerId))return;
  const next=[e.clientX,e.clientY],old=touches.get(e.pointerId);
  if(touches.size===1)pan(next[0]-old[0],next[1]-old[1]);
  else{
    const other=Array.from(touches.entries()).find(([id])=>id!==e.pointerId)[1];
    const gap=p=>hypot(p[0]-other[0],p[1]-other[1]);
    zoom((gap(old)+6)/(gap(next)+6));
  }
  touches.set(e.pointerId,next);
});
for(let evt of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(evt,e=>touches.delete(e.pointerId));
canvas.addEventListener('wheel',e=>{
  e.preventDefault();zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?.035:.001),-.29,.29)));
},{passive:false});
function syncAudio(){
  if(sound)sound.setAudible(audible&&!document.hidden);
}
// What the sound engine hears each frame: where the viewer is, and what the director
// knows and has just done.
const listener=walking=>({x,z,yaw,walk,walking,dread:director.dread,visits:director.interiorVisits,
  events:director.events,watchingClock:director.watchingClock,rockerSwing:director.rockerSwing,
  seamNear:director.seamNear,slit:director.scene.seamB[3]>0,hush:director.hush});
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  const key=e.key.toLowerCase();
  if(key.startsWith('arrow'))e.preventDefault();
  if(e.repeat)return;
  keys.add(key);
  if(['1','2','3'].includes(key))selectView(+key-1);
  if(key==='h')help.hidden=!help.hidden;
  if(key==='p'){paused=!paused;changed=cut=true}
  if(key==='m'){
    if(!sound&&window.AudioContext)sound=ambience();
    audible=!audible;syncAudio();
  }
  if(key==='f'){
    if(document.fullscreenElement)document.exitFullscreen();
    else if(document.fullscreenEnabled)document.documentElement.requestFullscreen().catch(()=>{});
  }
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{keys.clear();touches.clear()});
window.addEventListener('resize',()=>{cut=changed=true});
document.addEventListener('visibilitychange',()=>{
  syncAudio();prevTime=performance.now();cut=changed=true;
});
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();statusBox.hidden=false;statusBox.textContent='Graphics interrupted. Restoring the forest…';
});
canvas.addEventListener('webglcontextrestored',()=>location.reload());

function frame(now){
  const delta=max(.0001,(now-prevTime)/1000),dt=min(.071,delta);
  prevTime=now;
  let forward=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'));
  let side=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
  const walking=side!==0||forward!==0;
  if(walking){
    const speed=dt*(keys.has('shift')?2.75:1.67)/hypot(side,forward);
    step(side*speed,forward*speed);
  }
  if(swingDoorToward(x,z,dt))changed=true;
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
  const aspect=innerWidth/innerHeight;
  const eye=[x,eyeHeight+(walking&&!paused?.018*sin(walk*9.84):0),z];
  const forwardDir=[sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)];
  const viewAngle=min(1.88,2*Math.atan(Math.tan(fov/2)*max(1,.969/aspect)));
  if(director.update({eye,forward:forwardDir,fov:viewAngle,aspect,zoom:fov,dt:paused?0:dt,cut}))changed=true;
  // Sound follows the director, so this frame's events (a tick, a creak) play now.
  if(sound)sound.update(listener(walking),dt);
  if(changed)subframe=0;
  if(!paused||changed||subframe<10){
    let ratio=still?1:min(devicePixelRatio||1,sqrt(2880000/(innerWidth*innerHeight)))*(paused?1:scale);
    const w=max(1,Math.round(innerWidth*ratio)),h=max(1,Math.round(innerHeight*ratio));
    const shot={eye,focus:add(eye,forwardDir),fov:viewAngle};
    if(still){
      let samples=clamp(floor(+options.get('samples')||12),1,32);
      for(let i=0;i<samples;i++)draw(shot,0,w,h,true,i===0,director.scene);
    }else draw(shot,t,w,h,paused&&!changed,cut||(paused&&changed),director.scene);
    subframe++;changed=false;cut=false;
    statusBox.hidden=true;
  }
  if(!still)requestAnimationFrame(frame);
}
frame(prevTime);
