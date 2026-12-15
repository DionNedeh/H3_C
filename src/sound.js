'use strict';
// No recordings. Filtered noise, gentle air resonances and short water transients.
//
// ambience() builds the Web Audio graph and returns a controller:
//   ctx                         the AudioContext
//   update(state, dt)           call every frame. state = {x, z, yaw, walk, walking}, plus
//                               optional surface ('trail' | 'timber' | 'floor') and
//                               dread [0..1] once later phases can supply them.
//   trigger(name, pan, gain, delay)  play a registered one-shot voice now (+ delay s)
//   voice(name, play)           register a one-shot voice: play(time, pan, gain)
//   buses                       {rain, roof, room, master} gain nodes for later layers
//   setAudible(on)              resume or suspend the context
// It returns null when the browser refuses to create an AudioContext.
//
// Acoustic zones follow PLAN.md section 4.1 and are derived from the listener's x and z
// alone, so the controller works with whatever walking rules main.js has.
const HEARTH=[2.74,-3.57];
function acousticZones(x,z){
  // Interior layers fade in across the doorway, from z = +0.25 to z = -0.45.
  const inside=smooth(.25,-.45,z)*smooth(-5.95,-5.55,z)*smooth(3.5,3.2,abs(x));
  // The porch roof and its eaves reach to about z = 2.37 and |x| = 3.97.
  const roofed=smooth(2.45,2.05,z)*smooth(4.05,3.6,abs(x));
  return {inside,porch:roofed*(1-inside),outdoor:(1-roofed)*(1-inside)};
}
function surfaceAt(x,z){
  if(z<-.32&&z>-5.6&&abs(x)<3.3)return 'floor';
  if(z>-.32&&z<=3.35&&abs(x)<=(z>1.85?1.05:3.45))return 'timber';
  return 'trail';
}
function ambience(){
  let ac;
  try{ac=new AudioContext()}catch(e){return null}
  const master=ac.createGain(),now=()=>ac.currentTime;
  master.gain.value=0;master.connect(ac.destination);
  master.gain.linearRampToValueAtTime(.39,now()+1.8);
  // One shared stereo noise buffer. Each looping layer starts at its own offset, which
  // keeps the layers uncorrelated while generating a quarter of the samples.
  const frames=ac.sampleRate*7,noise=ac.createBuffer(2,frames,ac.sampleRate);
  for(let i=0;i<2;i++){
    const a=noise.getChannelData(i);
    for(let j=0;j<frames;j++)a[j]=2*Math.random()-1;
  }
  let offset=0;
  const bus=(level,to=master)=>{const g=ac.createGain();g.gain.value=level;g.connect(to);return g};
  const filter=(type,hz,q)=>{const f=ac.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=q;return f};
  function modulate(parameter,frequency,amount){
    const lfo=ac.createOscillator(),depth=ac.createGain();
    lfo.frequency.value=frequency;depth.gain.value=amount;
    lfo.connect(depth).connect(parameter);lfo.start();
  }
  function wash(to,hz,q,level,type,movement){
    const src=ac.createBufferSource(),tone=filter(type,hz,q),amp=ac.createGain();
    src.buffer=noise;src.loop=true;amp.gain.value=level;
    modulate(tone.frequency,movement,hz*.191);
    modulate(amp.gain,movement*.773,level*.32);
    src.connect(tone).connect(amp).connect(to);
    src.start(0,offset);offset=(offset+1.713)%7;
  }
  // Rain and wind run through one lowpass that follows the listener:
  // 9000 Hz in the open, 4200 Hz under the porch roof, 620 Hz inside the cabin.
  const rainFilter=filter('lowpass',9000,.5),rain=bus(1,rainFilter);
  rainFilter.connect(master);
  wash(rain,8195,.62,.078,'lowpass',.168);
  wash(rain,1378,.543,.172,'bandpass',.1);
  wash(rain,207,1.167,.411,'lowpass',.0631);
  wash(rain,426,12,.113,'bandpass',.0727);
  for(let freq of [48,48.25,72.8]){
    const tone=ac.createOscillator(),amp=ac.createGain();
    tone.frequency.value=freq;amp.gain.value=.025;
    modulate(amp.gain,.04+Math.random()*.05,.021);
    tone.connect(amp).connect(master);tone.start();
  }
  // Rain on the cedar shakes overhead, silent in the open.
  const roof=bus(0);
  wash(roof,820,.9,.16,'bandpass',.21);
  wash(roof,230,2.2,.12,'bandpass',.09);
  // Cabin room tone and the hearth murmur, faded in by the interior crossfade.
  const room=bus(0),hearthPan=ac.createStereoPanner(),hearth=bus(0,hearthPan);
  hearthPan.connect(room);
  wash(room,140,6,.42,'bandpass',.047);
  wash(hearth,85,4,.5,'bandpass',.11);

  // Smoothed parameter changes. A change is only scheduled when the target moves
  // noticeably, so a listener standing still adds no automation events.
  const applied=new Map();
  function glide(param,value,time=.25){
    const last=applied.get(param);
    if(last!==undefined&&abs(value-last)<=max(abs(last)*.015,1e-4))return;
    applied.set(param,value);
    param.setTargetAtTime(value,now(),time);
  }
  // Exponential ramps can't reach or start from zero, so every peak has a floor.
  function envelope(amp,start,peak,attack,length){
    amp.gain.setValueAtTime(.0001,start);
    amp.gain.exponentialRampToValueAtTime(max(peak,.0002),start+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,start+length);
  }
  function burst(to,start,length,type,hz,q,peak){
    const src=ac.createBufferSource(),tone=filter(type,hz,q),amp=ac.createGain();
    src.buffer=noise;envelope(amp,start,peak,.004,length);
    src.connect(tone).connect(amp).connect(to);
    src.start(start,Math.random()*6.5,length+.02);
  }
  function thump(to,start,from,down,length,peak,type='sine'){
    const tone=ac.createOscillator(),amp=ac.createGain();
    tone.type=type;
    tone.frequency.setValueAtTime(from,start);tone.frequency.exponentialRampToValueAtTime(down,start+length);
    envelope(amp,start,peak,.006,length);
    tone.connect(amp).connect(to);tone.start(start);tone.stop(start+length+.02);
  }
  function panned(pan){
    const p=ac.createStereoPanner();
    p.pan.value=clamp(pan,-1,1);p.connect(master);
    return p;
  }

  // One-shot voices. Phase 5b registers the anomaly sounds through voice().
  const voices=Object.create(null);
  let surface='trail';
  voices.step=(t,pan,gain)=>{
    const out=panned(pan);
    if(surface==='floor'){
      // Crisp board with a faint creak harmonic.
      burst(out,t,.05,'bandpass',1500+Math.random()*400,1.2,.07*gain);
      thump(out,t,190+Math.random()*30,150,.17,.012*gain,'triangle');
      thump(out,t,95,70,.08,.05*gain);
    }else if(surface==='timber'){
      // Hollow, wet porch timber.
      thump(out,t,112+Math.random()*12,78,.13,.11*gain);
      burst(out,t,.07,'bandpass',260,3,.06*gain);
      burst(out,t+.012,.05,'highpass',2600,.7,.012*gain);
    }else{
      // Damp mud and gravel over a muted thump.
      burst(out,t,.09,'bandpass',620+Math.random()*260,.8,.085*gain);
      burst(out,t+.018,.06,'highpass',2100,.6,.016*gain);
      thump(out,t,70,45,.08,.07*gain);
    }
  };
  voices.creak=(t,pan,gain)=>{
    const out=panned(pan),tone=ac.createOscillator(),wobble=ac.createOscillator();
    const depth=ac.createGain(),body=filter('bandpass',650+Math.random()*300,8),amp=ac.createGain();
    const length=.4+Math.random()*.5,base=120+Math.random()*140;
    tone.type='sawtooth';tone.frequency.setValueAtTime(base,t);
    tone.frequency.linearRampToValueAtTime(base*(.86+Math.random()*.1),t+length);
    wobble.frequency.value=9+Math.random()*14;depth.gain.value=base*.06;
    wobble.connect(depth).connect(tone.frequency);
    envelope(amp,t,.03*gain,length*.3,length);
    tone.connect(body).connect(amp).connect(out);
    for(let o of [tone,wobble]){o.start(t);o.stop(t+length+.05)}
  };
  function trigger(name,pan=0,gain=1,delay=0){
    const play=voices[name];
    if(typeof play!=='function'||ac.state!=='running')return false;
    play(now()+.01+delay,pan,gain);
    return true;
  }

  // Water drips outside, hearth pops and settling timber inside.
  let zones=acousticZones(0,10),nextDrip=0,nextPop=0,nextSettle=now()+18+Math.random()*17;
  const interval=setInterval(()=>{
    if(ac.state!=='running')return;
    const t=now()+.01;
    if(t>=nextDrip){
      // Drips play through the rain filter, so they dull under the roof and indoors.
      const tone=ac.createOscillator(),amp=ac.createGain(),pan=ac.createStereoPanner();
      const freq=460+Math.random()*1260;
      pan.pan.value=Math.random()*1.8-.9;
      tone.frequency.setValueAtTime(freq,t);tone.frequency.exponentialRampToValueAtTime(freq*1.609,t+.032);
      envelope(amp,t,.022+Math.random()*.035,.002,.097);
      tone.connect(amp).connect(pan).connect(rain);tone.start(t);tone.stop(t+.1);
      nextDrip=t+.089+Math.random()**2*1.622;
    }
    if(zones.inside>.05&&t>=nextPop){
      burst(hearth,t,.012+Math.random()*.03,'highpass',1800+Math.random()*2400,.7,.05+Math.random()*.14);
      nextPop=t+.05+Math.random()**3*1.4;
    }
    if(t>=nextSettle){
      if(zones.inside>.3)voices.creak(t,Math.random()*1.6-.8,.35*zones.inside);
      nextSettle=t+18+Math.random()*17;
    }
  },82);
  window.addEventListener('pagehide',()=>{if(ac.state==='closed')clearInterval(interval)});

  let lastBeat=null,wasWalking=false,foot=1;
  function update(state,dt){
    const {x,z,yaw}=state;
    zones=acousticZones(x,z);
    surface=state.surface||surfaceAt(x,z);
    // A step lands on each falling zero-crossing of the head bob, sin(walk * 9.84),
    // so there is one step per bob. A jump in walk (a preset view) plays nothing.
    const beat=floor((state.walk*9.84-PI)/TAU);
    if(lastBeat!==null&&beat!==lastBeat&&abs(beat-lastBeat)<=2&&state.walking){
      foot=-foot;
      trigger('step',foot*.12,.85+Math.random()*.3);
    }
    lastBeat=beat;
    // Rare phantom creak after stopping on the floorboards; dread arrives in phase 3.
    if(wasWalking&&!state.walking&&surface==='floor'&&(state.dread||0)>.6&&Math.random()<1/9)
      trigger('creak',-foot*.3,.25,.35);
    wasWalking=state.walking;
    if(ac.state!=='running')return;
    const {inside,porch,outdoor}=zones;
    glide(rainFilter.frequency,exp(outdoor*Math.log(9000)+porch*Math.log(4200)+inside*Math.log(620)));
    glide(rain.gain,1-.35*inside);
    glide(roof.gain,.45*porch+inside);
    glide(room.gain,inside,.35);
    const dx=HEARTH[0]-x,dz=HEARTH[1]-z,dist=hypot(dx,dz)||1;
    glide(hearthPan.pan,clamp((dx*cos(yaw)+dz*sin(yaw))/dist,-1,1)*.85,.08);
    glide(hearth.gain,clamp(1.6/(.6+dist)),.3);
  }
  function setAudible(on){
    const change=on?ac.resume():ac.suspend();
    if(change)change.catch(()=>{});
  }
  return {ctx:ac,update,trigger,voice:(name,play)=>{voices[name]=play},buses:{rain,roof,room,master},setAudible};
}
