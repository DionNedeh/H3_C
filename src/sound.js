'use strict';
// No recordings. Filtered noise, gentle air resonances and short water transients.
//
// ambience() builds the Web Audio graph and returns a controller:
//   ctx                         the AudioContext
//   update(state, dt)           call every frame. state = {x, z, yaw, walk, walking}, plus
//                               optional surface ('trail' | 'timber' | 'floor'), and what
//                               the dread director knows (all optional, see below).
//   trigger(name, pan, gain, delay)  play a registered one-shot voice now (+ delay s)
//   voice(name, play)           register a one-shot voice: play(time, pan, gain)
//   buses                       {rain, roof, room, indoor, outdoor, master} gain nodes
//   setAudible(on)              resume or suspend the context
// It returns null when the browser refuses to create an AudioContext.
//
// From the director, state may carry: dread [0..1], visits (interior visits so far),
// events (this frame's list: 'tick', 'creak', 'birdsGone' and others), watchingClock,
// rockerSwing, seamNear [0..1], slit (the light under the barred door is on) and
// hush [0..1] (the storm holding its breath). Anything missing counts as quiet.
//
// Acoustic zones follow PLAN.md section 4.1 and are derived from the listener's x and z
// alone, so the controller works with whatever walking rules main.js has.
const HEARTH=[2.74,-3.57];
// The severed telephone's receiver, on the stud by the front left corner (interior.js).
const HANDSET=[-3.05,2.0,-2.15];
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
  // Everything passes through one last lowpass and gain, which close in near the seam:
  // the air there goes thin and dull, like a drop in pressure.
  const air=ac.createBiquadFilter(),airGain=ac.createGain();
  air.type='lowpass';air.frequency.value=20000;air.Q.value=0;
  master.gain.value=0;master.connect(air).connect(airGain).connect(ac.destination);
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

  // The anomalies. Sounds from inside the cabin reach the porch faint and dulled by its
  // walls; sounds from outside reach the room the way the rain does.
  const indoorFilter=filter('lowpass',700,0),indoorVoices=bus(.12,indoorFilter);
  const outdoorFilter=filter('lowpass',9000,0),outdoorVoices=bus(1,outdoorFilter);
  indoorFilter.connect(master);outdoorFilter.connect(master);
  // A source fixed in the scene: a gain for its distance and a panner for its direction.
  function spot(pos,to){
    const pan=ac.createStereoPanner(),amp=ac.createGain();
    amp.gain.value=0;amp.connect(pan).connect(to);
    return {pos,pan,amp};
  }
  function drone(to,freqs,level){
    for(let freq of freqs){
      const tone=ac.createOscillator(),amp=ac.createGain();
      tone.frequency.value=freq;amp.gain.value=level;
      tone.connect(amp).connect(to);tone.start();
    }
  }
  // The severed handset still carries a line: mains hum, two faint detuned tones that
  // never settle into a chord, and the hiss of a distant open room. Lifting it (main.js)
  // raises the whole line through lift.
  const handset=spot(HANDSET,indoorVoices),lift=bus(1,handset.amp);
  drone(lift,[60],.05);drone(lift,[120],.012);
  for(let [freq,level] of [[348,.0045],[437,.0035]]){
    const tone=ac.createOscillator(),amp=ac.createGain();
    tone.frequency.value=freq;amp.gain.value=level;
    modulate(tone.detune,.05+Math.random()*.04,7);
    tone.connect(amp).connect(lift);tone.start();
  }
  wash(lift,900,1.4,.02,'bandpass',.05);
  // Behind the barred door, a pressure drop: two sines 0.4 Hz apart, beating slowly.
  const sealed=spot(coldSeam,indoorVoices);
  drone(sealed.amp,[36,36.4],.5);
  // At the seam in the side clearing, the same kind of low pull, a little lower.
  const seam=spot(seamAAt,outdoorVoices);
  drone(seam.amp,[33,33.3],.5);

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
  function panned(pan,to=master){
    const p=ac.createStereoPanner();
    p.pan.value=clamp(pan,-1,1);p.connect(to);
    return p;
  }
  // A strained wooden groan: a wobbling sawtooth through a narrow body resonance.
  function groan(out,t,peak,base,body,length,wobble){
    const tone=ac.createOscillator(),lfo=ac.createOscillator();
    const depth=ac.createGain(),resonance=filter('bandpass',body,8),amp=ac.createGain();
    tone.type='sawtooth';tone.frequency.setValueAtTime(base,t);
    tone.frequency.linearRampToValueAtTime(base*(.86+Math.random()*.1),t+length);
    lfo.frequency.value=wobble;depth.gain.value=base*.06;
    lfo.connect(depth).connect(tone.frequency);
    envelope(amp,t,peak,length*.3,length);
    tone.connect(resonance).connect(amp).connect(out);
    for(let o of [tone,lfo]){o.start(t);o.stop(t+length+.05)}
  }

  // One-shot voices. Phase 5b registers the anomaly sounds through voice().
  const voices=Object.create(null);
  voices.slam=(t,pan,gain)=>{
    const out=panned(pan);
    burst(out,t,.23,'lowpass',540,1.2,.18*gain);
    thump(out,t,119,36,.45,.24*gain);
    burst(out,t+.11,.1,'bandpass',1850,4,.08*gain);
  };
  voices.pulse=(t,pan,gain)=>{
    const out=panned(pan);
    thump(out,t,92,39,.36,.12*gain);
    thump(out,t+.16,70,38,.21,.06*gain);
    burst(out,t,.32,'bandpass',830,3,.026*gain);
  };
  voices.rupture=(t,pan,gain)=>{
    const out=panned(pan);
    burst(out,t,.35,'bandpass',430,1.5,.19*gain);
    thump(out,t,164,28,.92,.22*gain);
    groan(out,t,.052*gain,80,270,.78,5);
  };
  voices.flutter=(t,pan,gain)=>{
    const out=panned(pan);
    for(let i=0;i<6;i++)burst(out,t+i*.083,.08,'bandpass',1200+i*140,1,.045*gain);
  };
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
    groan(panned(pan),t,.03*gain,120+Math.random()*140,650+Math.random()*300,.4+Math.random()*.5,9+Math.random()*14);
  };

  // The anomaly voices. Each one is placed in the scene by its caller's pan and gain.
  // The clock: a short tick and a lower tock, each with a little knock from the case.
  const clockVoice=freq=>(t,pan,gain)=>{
    const out=panned(pan,indoorVoices);
    burst(out,t,.018,'bandpass',freq*(.98+Math.random()*.04),9,.3*gain);
    burst(out,t,.007,'highpass',5200,.7,.025*gain);
    thump(out,t,freq*.21,freq*.17,.035,.012*gain,'triangle');
  };
  voices.tick=clockVoice(2400);
  voices.tock=clockVoice(1900);
  // The porch rocker turning back on its rockers, out on the deck, heard muffled.
  voices.rocker=(t,pan,gain)=>{
    const out=panned(pan,outdoorVoices),dull=filter('lowpass',1300,0),length=.45+Math.random()*.35;
    dull.connect(out);
    groan(dull,t,.05*gain,70+Math.random()*30,420+Math.random()*160,length,4+Math.random()*4);
    thump(dull,t+length*.55,88,62,.12,.03*gain);
  };
  // The dry groan it gives as it comes to rest.
  voices.rockerSettle=(t,pan,gain)=>{
    const out=panned(pan,outdoorVoices),dull=filter('lowpass',1800,0);
    dull.connect(out);
    groan(dull,t,.045*gain,92+Math.random()*20,700,1.1,5.5);
    burst(dull,t+.75,.05,'bandpass',900,2,.03*gain);
  };
  // A single nocturnal call from the bare trees: two hollow FM notes, the second bent a
  // little flat, each held at a pitch steadier than any bird holds. A faint echo follows.
  voices.birdCall=(t,pan,gain)=>{
    const out=panned(pan,outdoorVoices),dry=bus(1,out),echo=ac.createDelay(1),back=ac.createGain(),dark=filter('lowpass',1700,0);
    echo.delayTime.value=.27;back.gain.value=.32;
    dry.connect(echo).connect(dark).connect(back).connect(echo);back.connect(out);
    for(let [at,length,bend] of [[0,.42,1],[.64,.56,.955]]){
      const start=t+at,carrier=ac.createOscillator(),mod=ac.createOscillator(),index=ac.createGain(),amp=ac.createGain();
      const hz=640;
      carrier.frequency.setValueAtTime(hz,start);carrier.frequency.linearRampToValueAtTime(hz*bend,start+length);
      mod.frequency.setValueAtTime(hz*.5,start);mod.frequency.linearRampToValueAtTime(hz*.5*bend,start+length);
      index.gain.value=hz*.55;
      envelope(amp,start,.06*gain,.09,length);
      mod.connect(index).connect(carrier.frequency);
      carrier.connect(amp).connect(dry);
      for(let o of [carrier,mod]){o.start(start);o.stop(start+length+.05)}
    }
  };
  // The telephone's relay: one faint mechanical click.
  voices.relay=(t,pan,gain)=>{
    const out=panned(pan,indoorVoices);
    burst(out,t,.006,'highpass',3800,.7,.06*gain);
    burst(out,t+.004,.022,'bandpass',1200,4,.09*gain);
  };
  // Lifting the receiver (main.js plays this when the telephone is reached for): the line swells for two seconds while
  // three clicks come down it, evenly, as if someone at the other end had been waiting.
  voices.handset=(t,pan,gain)=>{
    lift.gain.cancelScheduledValues(t);
    lift.gain.setTargetAtTime(1+2.2*gain,t,.25);
    lift.gain.setTargetAtTime(1,t+2,.45);
    for(let i=0;i<3;i++)voices.relay(t+.55+i*.14,pan,gain*1.4);
  };
  // The bar on the sealed door rattling against its iron when tried (main.js plays this).
  voices.latch=(t,pan,gain)=>{
    const out=panned(pan,indoorVoices);
    for(let i=0,s=t;i<4;i++,s+=.06+Math.random()*.05){
      const g=gain*(1-i*.18);
      burst(out,s,.03,'bandpass',2600+Math.random()*900,6,.35*g);
      burst(out,s,.07,'bandpass',420,2.5,.16*g);
      thump(out,s,92,60,.09,.05*g);
    }
  };
  // The front door's iron hinges when it is pushed: a long dry complaint with a thinner
  // squeal riding on it, and the leaf knocking softly as it settles.
  voices.hinge=(t,pan,gain)=>{
    const out=panned(pan),length=.8+Math.random()*.4;
    groan(out,t,.04*gain,150+Math.random()*50,1050+Math.random()*300,length,11+Math.random()*6);
    groan(out,t+.06,.016*gain,330+Math.random()*70,2300,length*.7,17);
    thump(out,t+length,96,70,.1,.03*gain);
  };
  // Something shifting behind the barred door: one muffled hollow thump, then timber settling.
  voices.doorShift=(t,pan,gain)=>{
    const out=panned(pan,indoorVoices),dull=filter('lowpass',320,0);
    dull.connect(out);
    thump(dull,t,58,36,.45,.18*gain);
    burst(dull,t+.02,.25,'bandpass',180,1.5,.14*gain);
    groan(dull,t+.35,.035*gain,60,300,.7,3);
  };
  function trigger(name,pan=0,gain=1,delay=0){
    const play=voices[name];
    if(typeof play!=='function'||ac.state!=='running')return false;
    play(now()+.01+delay,pan,gain);
    return true;
  }

  // Water drips outside, hearth pops and settling timber inside.
  let zones=acousticZones(0,10),nextDrip=0,nextPop=0,nextSettle=now()+18+Math.random()*17,nextRelay=now()+3;
  let zoneX=0,zoneZ=10;
  // How near the viewer is to the telephone, and how far the storm is holding its breath.
  const near={handset:0,handsetPan:0};
  let hushed=0;
  const interval=setInterval(()=>{
    if(ac.state!=='running')return;
    const t=now()+.01;
    // While the storm holds its breath, no drips land.
    if(t>=nextDrip&&hushed<.4){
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
    // Now and then the dead line clicks, when the viewer is near enough to hear it.
    if(t>=nextRelay){
      if(near.handset>.05)voices.relay(t,near.handsetPan,near.handset);
      nextRelay=t+4+Math.random()*9;
    }
  },82);
  window.addEventListener('pagehide',()=>{if(ac.state==='closed')clearInterval(interval)});

  let lastBeat=null,wasWalking=false,foot=1,tock=false,rockerArmed=false,settleQuiet=0,shiftVisit=-1,shiftAt=0;
  // The birds' trees, by where the birds sat.
  const birdsAt=birdCenters.length?mul(birdCenters.reduce(add,[0,0,0]),1/birdCenters.length):[-3,6.5,7];
  function update(state,dt){
    const {x,z,yaw}=state;
    if(x!==zoneX||z!==zoneZ){
      zones=acousticZones(x,z);
      zoneX=x;zoneZ=z;
    }
    // Phase 7: on the far side the steps are far-sound.js's ('far'), by its ground cover.
    surface=state.far?'far':state.surface||surfaceAt(x,z);
    // A step lands on each falling zero-crossing of the head bob, sin(walk * 9.84),
    // so there is one step per bob. A jump in walk (a preset view) plays nothing.
    const beat=floor((state.walk*9.84-PI)/TAU);
    if(lastBeat!==null&&beat!==lastBeat&&abs(beat-lastBeat)<=2&&state.walking){
      foot=-foot;
      trigger(surface==='far'&&voices.farStep?'farStep':'step',foot*.12,.85+Math.random()*.3);
    }
    lastBeat=beat;
    // Rare phantom creak after stopping on the floorboards, once dread runs high.
    if(wasWalking&&!state.walking&&surface==='floor'&&(state.dread||0)>.6&&Math.random()<1/9)
      trigger('creak',-foot*.3,.25,.35);
    wasWalking=state.walking;
    if(ac.state!=='running')return;
    const {inside,porch}=zones,openAir=zones.outdoor;
    // The storm's held breath: rain, drips and roof patter dip within a quarter second
    // and come back as the director lets go, 1.5 s later.
    const hush=clamp(state.hush||0),hushTime=hush>0||hushed>0?.05:.25;
    // Beyond the barred door (state.far) there is no rain and no roof, and the room is
    // behind; the drips stop with the rain. Footsteps go on.
    const away=state.far?1:0;
    hushed=max(hush,away);
    const rainLevel=exp(openAir*Math.log(9000)+porch*Math.log(4200)+inside*Math.log(620));
    glide(rainFilter.frequency,rainLevel);
    glide(rain.gain,(1-.35*inside)*(1-.93*hush)*(1-away),away?.8:hushTime);
    glide(roof.gain,(.45*porch+inside)*(1-.88*hush)*(1-away),away?.8:hushTime);
    glide(room.gain,inside*(1-away),.35);
    const dx=HEARTH[0]-x,dz=HEARTH[1]-z,dist=hypot(dx,dz)||1;
    const rightX=cos(yaw),rightZ=sin(yaw);
    glide(hearthPan.pan,clamp((dx*rightX+dz*rightZ)/dist,-1,1)*.85,.08);
    // Phase 7: from the far side the hearth is heard only through the doorway (far-sound.js).
    glide(hearth.gain,clamp(1.6/(.6+dist))*(1-away),.3);
    // Sounds from the room are muffled by its walls until the viewer is inside;
    // sounds from outside dull with the rain.
    glide(indoorFilter.frequency,exp(mix(Math.log(700),Math.log(16000),inside)),.3);
    glide(indoorVoices.gain,.12+.88*inside,.3);
    glide(outdoorFilter.frequency,rainLevel);
    glide(outdoorVoices.gain,1-.45*inside,.3);

    // Where each fixed source lies from the listener: distance in the ground plane,
    // pan from -1 (left) to 1 (right), and how far ahead of them it is.
    const bearing=p=>{
      const dx=p[0]-x,dz=p[2]-z,dist=hypot(dx,dz)||1e-3;
      return {dist,pan:clamp((dx*rightX+dz*rightZ)/dist,-1,1)*.85,ahead:(dx*rightZ-dz*rightX)/dist};
    };
    const place=(source,b,level)=>{glide(source.pan.pan,b.pan,.08);glide(source.amp.gain,level,.3)};
    // The telephone's line, audible only within 2.2 m.
    const phone=bearing(HANDSET);
    near.handset=(1-smooth(.5,2.2,phone.dist))*inside;near.handsetPan=phone.pan;
    place(handset,phone,near.handset);
    // The pressure drop behind the barred door, near its threshold.
    const door=bearing(coldSeam),doorNear=(1-smooth(.6,3.4,door.dist))*inside;
    place(sealed,door,.12*doorNear);
    // The seam in the clearing pulls the air thin and dull; the slit under the barred
    // door does too, more faintly, while it glows.
    const seamNear=clamp(state.seamNear||0),seamDir=bearing(seamAAt);
    place(seam,seamDir,.12*seamNear);
    const pull=max(seamNear,state.slit?.5*doorNear:0);
    glide(air.frequency,exp(mix(Math.log(20000),Math.log(650),pull**1.4)),.3);
    glide(airGain.gain,1-.3*pull,.3);

    // What the director says happened this frame.
    for(const event of state.events||[]){
      if(event==='tick'&&!state.watchingClock){
        const b=bearing(clockFace);
        trigger((tock=!tock)?'tock':'tick',b.pan,clamp(1.3/(.4+b.dist)));
      }else if(event==='creak'){
        const b=bearing(rockerAt);
        trigger('rocker',b.pan,clamp(2.2/(.8+b.dist)));
      }else if(event==='birdsGone'){
        // Called from far off, a moment after they have gone.
        const b=bearing(birdsAt);
        trigger('birdCall',b.pan*.7,clamp(6/(2+b.dist),.15,.9),1.5+Math.random()*2.5);
      }
    }
    // The rocker gives one dry groan as its swing dies, which is usually as the viewer
    // turns toward it. At most once in 20 s, so a glance back and forth doesn't repeat it.
    const swing=state.rockerSwing||0;
    if(swing>.03)rockerArmed=true;
    else if(rockerArmed&&swing<.012){
      rockerArmed=false;
      if(now()>=settleQuiet){
        const b=bearing(rockerAt);
        if(trigger('rockerSettle',b.pan,clamp(2.2/(.8+b.dist))))settleQuiet=now()+20;
      }
    }
    // Once a visit, when dread runs high and the viewer's back is to the barred door,
    // something shifts behind it.
    const visit=state.visits||0;
    if(inside>.9&&(state.dread||0)>.4&&shiftVisit!==visit){
      if(!shiftAt)shiftAt=now()+12+Math.random()*24;
      if(now()>=shiftAt&&door.ahead<-.3&&door.dist<5.5){
        trigger('doorShift',door.pan,clamp(2/(.8+door.dist)));
        shiftVisit=visit;shiftAt=0;
      }
    }else if(inside<.5)shiftAt=0;
  }
  function setAudible(on){
    const change=on?ac.resume():ac.suspend();
    if(change)change.catch(()=>{});
  }
  return {ctx:ac,update,trigger,voice:(name,play)=>{voices[name]=play},buses:{rain,roof,room,indoor:indoorVoices,outdoor:outdoorVoices,master},setAudible};
}
