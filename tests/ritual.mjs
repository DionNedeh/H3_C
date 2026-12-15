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
  const context={document:{getElementById:element,addEventListener(){}},window,URLSearchParams,location:{search},
    matchMedia:()=>({matches:false}),performance,assert,events,innerWidth:1024,innerHeight:640,devicePixelRatio:1,
    statusBox:element(),requestAnimationFrame(){}};
  const source=scripts.map(file=>file==='render.js'?
    'function renderer(){barredActors();return ()=>{}}':read(file)).join('\n');
  runInNewContext(source+'\n('+test.toString()+')()',context);
}
function test(){
  const key=key=>{events.keydown({key});events.keyup({key})};
  const advance=(seconds)=>{for(let i=0;i<Math.round(seconds*60);i++)frame(prevTime+1000/60)};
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
  assert(births.length>75&&births.at(-1)+.48<peakAt);
  assert(births.filter(t=>t>10).length>births.length/2);
  wakeBats(-.63,1.5,0,1);
  assert(roosts.some(b=>b.start===1));
  assert(roosts.every(b=>b.alert||b.start<0));
  x=0;z=.9;yaw=pitch=0;eyeHeight=2.22;
  advance(1);
  keys.add('w');advance(1.1);keys.clear();
  assert(sealed()&&doorSwing.angle===0);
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
  assert.equal(reachFor(shown.eye,shown.forward),'barred');
  assert(!promptBox.hidden);
  yaw=PI;advance(.05);assert(!mark.hidden);yaw=0;advance(.05);
  key('e');advance(.1);key('e');advance(4);
  assert.equal(far.door,1);
  go(-2.3,-6);assert.equal(region,1);assert(!sealed());
  go(-2.3,-4.19);assert.equal(region,0);assert(canLift());
  advance(1);assert(doorSwing.angle>1);
  go(-2.3,-6);go(-2.3,-31);
  advance(.07);assert.equal(director.scene.scar>0,!reduced);
  advance(1);assert.equal(director.scene.scar,0);
  advance(6);assert.equal(director.scene.eclipse,1);
  go(-2.3,-29);go(-2.3,-32);advance(.08);assert.equal(director.scene.scar,0);
  key('4');assert(sealed()&&!canLift());assert(roosts.every(b=>b.start<0));
  key('1');assert(!sealed()&&!canLift());
  key('5');assert.equal(far.door,1);assert.equal(region,1);
}
exercise('');exercise('?noflash');
console.log('Cabin, prompt, crossing, return, presets and flash checks passed.');
