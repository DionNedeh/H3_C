import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Exercise the actual input, walking and gate code without a WebGL context.
// The floor at the far end of the sill is enough for the crossing tests.
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const scripts=[...read('template.html').matchAll(/<script src="(.*?)"/g)].map(m=>m[1]);
function exercise(search){
  const events={},window={addEventListener:(name,fn)=>events[name]=fn};
  const element=()=>({hidden:true,style:{},classList:{toggle(){}},lastElementChild:{},addEventListener(){}});
  const context={document:{getElementById:element,addEventListener:(name,fn)=>events[name]=fn},window,URLSearchParams,location:{search},
    matchMedia:()=>({matches:false}),performance,assert,events,innerWidth:1024,innerHeight:640,devicePixelRatio:1,
    statusBox:element(),requestAnimationFrame(){}};
  const source=scripts.map(file=>file==='render.js'?
    'function renderer(){barredActors();return ()=>{}}':read(file)).join('\n');
  runInNewContext(source+'\n('+test.toString()+')()',context);
}
function test(){
  const key=key=>{events.keydown({key});events.keyup({key})};
  const advance=(seconds)=>{for(let i=0;i<Math.round(seconds*60);i++)frame(prevTime+1000/60)};
  function lockedViews(){
    const before=[x,z,yaw,pitch,region,ritual.age,far.door];
    for(let k=1;k<=9;k++)key(String(k));
    assert.deepEqual([x,z,yaw,pitch,region,ritual.age,far.door],before);
    assert(!viewsUnlocked&&viewKeys.hidden);
  }
  lockedViews();assert.equal(cam,cameras[0]);
  const mouse=(movementX,movementY)=>events.mousemove({movementX,movementY});
  document.pointerLockElement=canvas;events.pointerlockchange();
  const initial=yaw;
  mouse(540,-375);advance(1/60);assert.equal(yaw,initial);
  mouse(8,0);mouse(12,0);advance(1/60);
  assert(abs(yaw-initial-20*fov/innerHeight)<1e-6);
  const angle=yaw;
  mouse(2000,0);mouse(NaN,0);advance(1/60);assert.equal(yaw,angle);
  for(let k=0;k<10;k++)mouse(64,48);
  advance(1/60);assert(abs(yaw-angle)<=.235);
  mouse(40,0);events.blur();const before=yaw;
  advance(1/60);assert.equal(yaw,before);
  lookAt([x-1,eyeHeight,z-1],.5,Infinity);advance(1.5);
  const direction=shown.forward;
  mouse(0,0);advance(1/60);assert(look.hold===Infinity);
  mouse(2,0);advance(1/60);assert(dot(direction,shown.forward)>.9999);
  advance(1.5);assert(dot(direction,shown.forward)>.9999);
  document.pointerLockElement=null;events.pointerlockchange();
  const from=[-1.52,2.24,-3.45],ray=[from,norm(sub(journalAt,from))];
  assert.equal(reachFor(...ray),'journal');reach(ray);assert.equal(look.at,journalAt);
  reach(ray);assert.equal(look.hold,0);
  // Read birth times from the generated quad vertices before GPU upload.
  const births=[],upload=Stream.prototype.upload;
  Stream.prototype.upload=function(){
    const data=this.merged();
    for(let i=9;i<data.length;i+=72)births.push(data[i]);
  };
  wallEyes(null,()=>{});
  Stream.prototype.upload=upload;
  assert.equal(births.filter(t=>t<3.6).length,1);
  assert.equal(births.filter(t=>t<5.3).length,2);
  assert.equal(births.length,160);assert(births.at(-1)+.48<peakAt);
  assert(births.filter(t=>t>10).length>births.length/2);
  wakeBats(-.63,1.5,0,1);
  assert(roosts.some(b=>b.start===1));
  assert(roosts.every(b=>b.alert||b.start<0));
  x=0;z=.9;yaw=pitch=0;eyeHeight=2.22;
  advance(1);
  keys.add('w');advance(1.1);keys.clear();
  assert(sealed()&&doorSwing.angle===0);
  lockedViews();
  keys.add('s');advance(1);keys.clear();
  assert(z<-.31);
  touch('door');assert.equal(doorSwing.pushed,null);
  key('p');const age=ritual.age;advance(.5);assert.equal(ritual.age,age);key('p');
  // Pass the table on the right, then face the barred door.
  const go=(a,b)=>{
    for(let i=0;i<750&&hypot(x-a,z-b)>.045;i++){
      const d=hypot(x-a,z-b);step((a-x)*.045/d,(z-b)*.045/d);
    }
    assert(hypot(x-a,z-b)<=.045,'stopped at '+[x,z]+' going to '+[a,b]);
  };
  go(0,-1.35);go(1.18,-1.35);go(1.18,-4.16);go(-2.3,-4.16);
  pitch=-.25;advance(.05);
  assert.equal(reachFor(shown.eye,shown.forward),null);
  key('e');reach([shown.eye,shown.forward]);assert(!barredSwing.want);
  let flashes=0,bright=false;
  while(!canLift()&&ritual.age<16){
    advance(1/60);
    if(director.scene.scar>0&&!bright)flashes++;
    bright=director.scene.scar>0;
  }
  assert.equal(flashes,reduced?0:1);assert(!bright);
  lockedViews();
  assert.equal(reachFor(shown.eye,shown.forward),'barred');
  assert(!promptBox.hidden);
  yaw=PI;advance(.05);assert(!mark.hidden);yaw=0;advance(.05);
  key('e');advance(.1);key('e');advance(4);
  assert.equal(far.door,1);
  lockedViews();
  go(-2.3,-6);assert.equal(region,1);assert(!sealed());
  assert(viewsUnlocked&&!viewKeys.hidden);
  go(-2.3,-4.19);assert.equal(region,0);assert(canLift());
  advance(1);assert(doorSwing.angle>1);
  go(-2.3,-6);go(-2.3,-31);
  advance(.07);assert.equal(director.scene.scar>0,!reduced);
  advance(1);assert.equal(director.scene.scar,0);
  advance(6);assert.equal(director.scene.eclipse,1);
  go(-2.3,-29);go(-2.3,-32);advance(.08);assert.equal(director.scene.scar,0);
  document.pointerLockElement=canvas;events.pointerlockchange();mouse(20,12);
  key('4');assert(sealed()&&!canLift());assert(roosts.every(b=>b.start<0));
  assert.equal(motionX,0);assert.equal(motionY,0);
  key('1');assert(!sealed()&&!canLift());
  key('5');assert.equal(far.door,1);assert.equal(region,1);
}
exercise('?view=9');exercise('?noflash&view=4');
console.log('Mouse, close-up, locked views, cabin, crossing, return and flash checks passed.');
