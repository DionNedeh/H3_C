import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Exercise the actual input, walking and gate code without a WebGL context.
// The floor at the far end of the sill is enough for the crossing tests.
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const template=read('template.html');
const scripts=[...template.matchAll(/<script src="(.*?)"/g)].map(m=>m[1]);
const bootstrap=template.match(/<script>([^]*?)<\/script>/)[1];
function exercise(search,mode='full',systemReduce=false){
  const events={},window={addEventListener:(name,fn)=>events[name]=fn};
  const elements={},classes=new Set();
  const element=id=>elements[id]??={hidden:!['threshold','status'].includes(id),style:{},
    classList:{contains:name=>classes.has(name),toggle(name){if(classes.has(name))classes.delete(name);else classes.add(name)},
      add:name=>classes.add(name),remove:name=>classes.delete(name)},
    getAttribute(name){return this[name]},setAttribute(name,value){this[name]=value},
    open:false,showModal(){this.open=true},close(){this.open=false},
    lastElementChild:{style:{}},addEventListener(name,fn){
      const previous=this[name];
      this[name]=previous?event=>{previous(event);fn(event)}:fn;
    },focus(){},
    requestPointerLock(){},setPointerCapture(){},getBoundingClientRect(){return {left:1,top:1,width:96,height:96}}};
  const context={document:{getElementById:element,body:element('body'),addEventListener:(name,fn)=>events[name]=fn},window,URLSearchParams,location:{search},
    matchMedia:query=>({matches:query.includes('reduced-motion')&&systemReduce,addEventListener(name,fn){this[name]=fn}}),
    performance,assert,events,innerWidth:1024,innerHeight:640,devicePixelRatio:1,
    mode,classes,
    frames:0,requestAnimationFrame(){context.frames++}};
  const source=scripts.map(file=>file==='render.js'?
    'function renderer(){barredActors();return ()=>{}}':read(file)).join('\n');
  runInNewContext(bootstrap+'\n'+source+'\n('+test.toString()+')()',context);
}
function test(){
  const key=key=>{events.keydown({key});events.keyup({key})};
  const advance=(seconds)=>{for(let i=0;i<Math.round(seconds*60);i++)frame(prevTime+1000/60)};
  const button=id=>document.getElementById(id);
  for(const k of ['p','w','e','m','1','h','i'])key(k);
  assert(!entered&&paused&&t===0&&!audible&&keys.size===0&&frames===0);
  assert(help.hidden&&hint.hidden&&promptBox.hidden&&mark.hidden);
  assert(button('touchControls').hidden);
  if(still){assert(entryScreen.hidden&&choices.hidden);return}
  assert(!entryScreen.hidden&&!choices.hidden&&statusBox.hidden);
  assert.equal(button('full').hidden,forceNoFlash);
  button(mode).click();
  assert(entered&&!paused&&entryScreen.hidden&&frames===1);
  assert(!button('touchControls').hidden);
  assert.equal(reduced,forceNoFlash||mode==='gentle');
  button('full').click();assert.equal(reduced,forceNoFlash||mode==='gentle');
  assert.equal(frames,1);
  key('i');assert(classes.has('clean'));
  key('h');assert(!classes.has('clean')&&!help.hidden);
  key('h');assert(help.hidden);
  const mobile=mode==='gentle';
  if(mobile){
    touchInput.matches=true;touchInput.change();
    assert.equal(button('reachKey').textContent,'Tap');
    const pad=button('stride');
    pad.pointerdown({pointerId:3,clientX:49,clientY:11});
    assert(stickY>0);
    const beforePause=frames;
    button('pauseGame').click();advance(.2);
    assert(paused&&pauseMenu.open&&viewChoice.hidden&&t===0);
    assert(!stickY&&finger===null&&hint.hidden);
    assert.equal(frames,beforePause,'No frames scheduled behind the touch guide');
    key('w');key('8');viewChoice.value='8';
    button('resumeGame').click();
    assert(!paused&&!pauseMenu.open&&!keys.size&&cam===cameras[0]);
    assert.equal(frames,beforePause+1,'Resume restarts the loop');
    key('p');assert(pauseMenu.open);
    button('hideControls').click();assert(!paused&&classes.has('clean'));
    assert.equal(frames,beforePause+1,'Resume reuses a frame that is already pending');
    const tap={pointerType:'touch',pointerId:7,button:0,clientX:52,clientY:85,timeStamp:100};
    canvas.pointerdown(tap);canvas.pointerup(tap);
    assert(!classes.has('clean')&&!touches.size);
    key('h');assert(pauseMenu.open&&help.hidden);
    pauseMenu.cancel({preventDefault(){}});
    assert(!paused&&!pauseMenu.open);
  }else{
    key('p');advance(.05);
    assert(paused&&!pauseMenu.open&&hint.textContent.includes('P to resume'));
    key('p');
  }
  if(forceNoFlash)return;
  function lockedViews(){
    const before=[x,z,yaw,pitch,region,ritual.age,far.door];
    for(let k=1;k<=9;k++)key(String(k));
    assert.deepEqual([x,z,yaw,pitch,region,ritual.age,far.door],before);
    assert(!viewsUnlocked&&viewKeys.hidden);
  }
  lockedViews();assert.equal(cam,cameras[0]);
  const pad=button('stride');
  // A browser can grant lock before dispatching pointerlockchange, or
  // reject pointer capture while the lock is still being acquired.
  const down={pointerType:'mouse',button:0,pointerId:1,clientX:49,clientY:49};
  canvas.requestPointerLock=()=>{document.pointerLockElement=canvas};
  canvas.setPointerCapture=()=>assert.fail('capture attempted with an active pointer lock');
  canvas.pointerdown(down);
  assert(!touches.size&&!press);
  document.pointerLockElement=null;
  canvas.requestPointerLock=()=>{};
  const rejectCapture=()=>{throw Object.assign(new Error(),{name:'InvalidStateError'})};
  canvas.setPointerCapture=pad.setPointerCapture=rejectCapture;
  canvas.pointerdown(down);pad.pointerdown(down);
  assert(!touches.size&&!press&&finger===null);
  // When lock is unavailable, a fresh press still supports drag-to-look.
  canvas.setPointerCapture=pad.setPointerCapture=()=>{};
  canvas.pointerdown(down);assert(touches.has(1));
  canvas.pointerup(down);assert(!touches.size);
  pad.pointerdown({pointerId:1,clientX:49,clientY:48});
  assert(stickX===0&&stickY===0);
  pad.pointermove({pointerId:1,clientX:49,clientY:27});
  assert(stickY>.45&&stickY<.55);
  pad.pointerdown({pointerId:2,clientX:109,clientY:70});
  pad.pointercancel({pointerId:2});
  const oldZ=z;
  advance(.1);assert(z<oldZ&&oldZ-z<.1);
  pad.pointermove({pointerId:1,clientX:190,clientY:-180});
  assert(abs(hypot(stickX,stickY)-1)<.00001);
  pad.lostpointercapture({pointerId:1});assert(stickX===0&&stickY===0);
  pad.pointerdown({pointerId:2,clientX:65,clientY:20});events.blur();
  assert(stickX===0&&stickY===0);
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
  // Rays from either side should land on the moving leaf, including
  // near the latch. A point below its raised bottom edge hits no door.
  {
    const previous=doorSwing.angle;
    for(const angle of [0,doorRest,doorSwing.open]){
      doorSwing.angle=angle;
      const target=transformPoint(turnAbout(doorHinge,angle),[-.49,1.94,-.026]);
      for(const sign of [-1,1]){
        const d=mul([sin(angle),0,-cos(angle)],sign),eye=at(target,d,-.69);
        assert(abs(touchables.door(eye,d)-.69)<1e-5,'Door prompt off the moving leaf');
        assert.equal(touchables.door([eye[0],.829,eye[2]],d),Infinity);
      }
    }
    doorSwing.angle=previous;
  }
  const from=[-1.52,2.24,-3.45],ray=[from,norm(sub(journalAt,from))];
  assert.equal(reachFor(...ray),'journal');reach(ray);assert.equal(look.at,journalAt);
  reach(ray);assert.equal(look.hold,0);
  // Check the generated wall-space footprints and timings before upload.
  const births=[],upload=Stream.prototype.upload;
  Stream.prototype.upload=function(){
    const data=this.merged();
    const marks=[];
    let boarded=0;
    for(let i=0;i<data.length;i+=72){
      const [x,y,z,dx,,dz,,,w,birth]=data.subarray(i,i+10);
      const u=x*dx+z*dz;
      births.push(birth);
      for(const p of marks){
        if(p.dx!==dx||p.dz!==dz)continue;
        assert(abs(u-p.u)>=.489*(w+p.w)||abs(y-p.y)>=.319*(w+p.w),'Intersecting eye marks');
      }
      marks.push({u,y,dx,dz,w});
      if(dz===1&&z< -4.25&&z> -4.98&&y>1.32&&y<2.75){
        assert(x<3.22&&x>3.208,'Eye behind or floating off the window boards');
        assert(z-w/2> -4.859&&z+w/2< -4.24&&y-.4*w>1.32&&y+.33*w<2.75,'Eye spans a batten or board edge');
        boarded++;
      }
    }
    assert(boarded>0,'Missing eyes on the boarded window');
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
  // A still camera requires no marker writes. A resize changes the projection.
  {
    const view={eye:[0,2.22,-1],forward:[0,0,-1],fov:1,aspect:2};
    guidance(view);
    const style=mark.style,left=style.left;
    assert(!mark.hidden&&left);
    mark.style=new Proxy(style,{set(){assert.fail('Repeated marker write for an unchanged view')}});
    guidance({...view,eye:view.eye.slice(),forward:view.forward.slice()});
    mark.style=style;
    guidance({...view,aspect:1.5});
    assert.notEqual(style.left,left);
    guidance(shown);
    assert(mark.hidden);
  }
  yaw=PI;advance(.05);assert(!mark.hidden);yaw=0;advance(.05);
  if(mobile)promptBox.click();else key('e');
  advance(.1);key('e');advance(4);
  assert.equal(far.door,1);
  lockedViews();
  go(-2.3,-6);assert.equal(region,1);assert(!sealed());
  assert(viewsUnlocked&&!viewKeys.hidden);
  if(mobile){
    advance(.05);assert(hint.textContent.includes('Tap Pause'));
    button('pauseGame').click();assert(pauseMenu.open&&!viewChoice.hidden);
    button('resumeGame').click();
  }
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
  if(mobile){
    button('pauseGame').click();viewChoice.value='8';button('resumeGame').click();
    assert(!paused&&!pauseMenu.open&&cam===cameras[7]&&region===1);
  }
}
exercise('?view=9');exercise('?view=4','gentle');
exercise('?noflash','gentle');exercise('','gentle',true);exercise('?still');
console.log('Warning, flash choices, still mode, HUD, touch pause and views, mouse, close-up, locked views, cabin, crossing and return passed.');
