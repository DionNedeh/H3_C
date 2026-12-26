'use strict';
// The front bolt catches once per visit from a fresh preset. Only crossing the
// threshold releases it. Returning from the ruin leaves both doors usable.
const peakAt=12.6,guideAt=peakAt+.48;
const pulses=[1,3.7,5.4,6.7,7.8,8.7,9.45,10.1,10.65,11.1,11.47,11.76,12.02];
const ritual={age:-1,crossed:false,echo:-1,distance:0};
const sealed=()=>ritual.age>=0&&!ritual.crossed;
const canLift=()=>ritual.crossed||ritual.age>=guideAt;
function available(name){
  if(name==='door')return !sealed();
  if(name==='barred')return canLift()&&(!sealed()||!barredSwing.want);
  return true;
}
function resetRitual(beyond){
  Object.assign(ritual,{age:-1,crossed:beyond,echo:-1,distance:0});
  coldTried=-1;
  director.scene.coldPulse=0;
  for(const bat of roosts)bat.start=-1;
}
function enterCabin(){
  if(ritual.crossed||sealed()||region!==0||!inRoom(x,z)||z>-.59)return;
  ritual.age=0;
  // Slam straight to the shut pose. A slow inward sweep would catch a
  // player who stops in the doorway and leave them on the wrong side.
  doorSwing.pushed=null;doorSwing.angle=0;swingDoor(0);
  play('slam',doorHinge);
}
function updateRitual(dt){
  const sc=director.scene;
  if(sealed()&&dt){
    const old=ritual.age,age=ritual.age+=dt;
    if(old<peakAt)for(const beat of pulses){
      if(age<beat)break;
      if(old<beat)play('pulse',[sin(beat*12)*2,2,-5.5],.48+.041*beat);
    }
    if(old<peakAt&&age>=peakAt)play('rupture',mirrorPoint);
    if(old<guideAt&&age>=guideAt){coldTried=0;play('latch',coldSeam,.58)}
  }
  // A movement-triggered echo past the standing stones. Looking round at a
  // preset or idling on the steps cannot spend this second, quieter beat.
  if(region===1&&dt){
    if(ritual.echo<0&&ritual.distance>=12&&z<-30)ritual.echo=0;
    if(ritual.echo>=0)ritual.echo+=dt;
  }
  sc.eyes=sealed()?ritual.age:-1;
  sc.eclipse=smooth(1,7,ritual.echo);
  const flash=(t,d)=>smooth(0,.05,t)*(1-smooth(.075,d,t));
  sc.scar=reduced||paused?0:sealed()?flash(ritual.age-peakAt,.34):region===1?.42*flash(ritual.echo,.27):0;
  if(sealed()){
    sc.lampDim=max(sc.lampDim,.68*smooth(2,12,ritual.age)*(1-smooth(peakAt,guideAt,ritual.age)));
    if(canLift()&&!barredSwing.want)sc.coldPulse=max(sc.coldPulse,.52+.3*sin(ritual.age*3));
  }
}
const mirrorPoint=[...mirrorAt,mirrorZ],barPoint=[-2.3,1.9,-5.43];
const promptBox=document.getElementById('prompt'),hint=document.getElementById('hint'),mark=document.getElementById('mark');
const actions={door:'Push door',handset:'Lift receiver',sketch:'Study sketch',journal:'Examine journal'};
let markView=null;
function guidance(view,barredMoved){
  const {eye,forward,fov,aspect}=view;
  const held=look&&look.t<look.hold;
  const target=held?null:reachFor(eye,forward);
  const guide=sealed()&&canLift();
  let action=held?'Look away':target==='barred'?(barredSwing.want?'Close door':'Lift the bar'):actions[target];
  let msg='';
  if(guide){
    const stuck=barredSwing.want&&!barredMoved&&barredSwing.angle<BARRED_OPEN;
    if(stuck){msg='Step back to let the door swing';action=null}
    else if(barredSwing.want){
      msg=far.door>.6?'Cross to the far side':'The bar is lifting';
    }else if(!action)msg='Find the barred door';
  }else if(sealed()&&touchables.door(eye,forward)<=REACH)msg='The door has sealed shut';
  if(!msg&&!action&&t<viewNoticeUntil)msg=touchInput.matches?'Views unlocked  ·  Tap Pause to choose':'The far side  ·  Views 1 – 9 unlocked';
  if(paused)msg=touchInput.matches?'':'Paused  ·  P to resume';
  const hidden=!entered||!help.hidden;
  const hidePrompt=hidden||!action||paused,hideHint=hidden||!msg;
  if(promptBox.hidden!==hidePrompt)promptBox.hidden=hidePrompt;
  if(action&&promptBox.lastElementChild.textContent!==action)promptBox.lastElementChild.textContent=action;
  if(hint.hidden!==hideHint)hint.hidden=hideHint;
  if(hint.textContent!==msg)hint.textContent=msg;
  const hideMark=hidden||paused||!guide||held||target==='barred';
  if(mark.hidden!==hideMark)mark.hidden=hideMark;
  if(!hideMark){
    // The bar is fixed. Project the marker again only when the camera changes.
    const prev=markView;
    if(prev&&fov===prev.fov&&aspect===prev.aspect&&
      eye[0]===prev.eye[0]&&eye[1]===prev.eye[1]&&eye[2]===prev.eye[2]&&
      forward[0]===prev.forward[0]&&forward[1]===prev.forward[1]&&forward[2]===prev.forward[2])return;
    markView=view;
    const delta=sub(barPoint,eye),right=norm(cross(forward,Y)),up=cross(right,forward);
    const depth=max(.01,dot(forward,delta))*Math.tan(fov*.5);
    let u=dot(delta,right)/(depth*aspect),v=-dot(delta,up)/depth;
    if(dot(forward,delta)<0){u=u<0?-2:2;v=0}
    const bound=max(1,abs(u)/.88,abs(v)/.74);
    mark.style.left=(50+50*u/bound)+'%';mark.style.top=(50+50*v/bound)+'%';
    mark.style.transform='translate(-50%,-50%) rotate('+(bound>1?atan2(v,u*aspect):0)+'rad)';
    mark.classList.toggle('edge',bound>1);
  }
}
