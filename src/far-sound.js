'use strict';
// Phase 7 of PLAN-FAR-SIDE.md: the far side's own sound. Near-silence that makes small
// sounds loud: a deep low moan like wind over far hills, though nothing near moves; steps
// that crunch on frost, puff in ash and knock on stone; the warm room heard faintly through
// the doorway behind; ice ticking round the Mere; one bell from the village; a train whistle
// very far off; the faint hiss of the lamps. A creek still running under the ravine's ice,
// wires singing beside the line, frost ticking and now and then a tree splitting in the
// cold fill the silence between.
//
// Everything hangs off far.onSound (once, with the engine sound.js builds) and far.onFrame
// (every frame). Nothing here draws a random number at load or changes what is drawn, so
// the presets and ?still never hear from this file. No recordings: noise, oscillators and a
// few short textures drawn once when the sound starts.
//
// The far side is heard from the far side, and from the room only through the open doorway;
// the room is heard from the far side only through the same opening. Both are worked out
// from how much of the opening the listener faces, which is the same on either side of the
// sill, so walking through crossfades the two without a step.

// Where the far side's sounds come from: on what the areas built (phase 9 moved them there
// from the anchors in farSites).
const farSoundAt={
  // The middle of the doorway, in the plane of the back wall.
  door:[(PORTAL.x0+PORTAL.x1)/2,(PORTAL.y0+PORTAL.y1)/2,PORTAL.z],
  // The chapel bell, where the village hangs it in its tower once built; over the village
  // until then.
  bell:()=>farVillage.bell||[farSites.village[0],13,farSites.village[2]],
  // The middle of the Mere's open water [x, z]. Its ice is heard along its own shore.
  mere:farMere.middle,
  // The frozen creek along the bottom of the ravine: its z at x, and how far it runs in x.
  creek:x=>ravineZ(x),creekRun:[RV.x0,RV.x1],
  // The telegraph wires along the south side of the rail line, from pole to pole: their z at
  // x, or null beyond the end poles.
  wires:x=>farRail.wireZ(x),
  // The two ends of the line, far beyond the hills, where a whistle may come from.
  whistle:[[-560,6,farSites.halt[2]],[560,6,farSites.halt[2]]]
};
// A floor built clear of the ground sounds like stone within reach of these sites (the
// ruin's sill and steps, the spire's stair), and in the village on any floor less than
// 0.8 m up (the flagged ground floors, porches and chapel, the market cross's steps); it
// sounds like boards anywhere else (boardwalks, bridges, the halt, the houses' upper
// floors). [site, metres]
const farSoundStone=[['ruin',6],['spire',15]];
const farSoundFlagged=(x,z,lift)=>lift<.8&&hypot((x-farSites.village[0])/36,(z-farSites.village[2])/34)<1;

let farSoundPlayer=null;
// The engine is null when the browser refuses an AudioContext.
far.onSound.push(engine=>{if(engine&&!farSoundPlayer)farSoundPlayer=farSoundscape(engine)});
// Returns nothing, so the picture never restarts its accumulation for sound.
far.onFrame.push(state=>{if(farSoundPlayer)farSoundPlayer.frame(state)});

function farSoundscape(engine){
  const ac=engine.ctx,sr=ac.sampleRate,now=()=>ac.currentTime,R=Math.random;
  const any=list=>list[floor(R()*list.length)];
  const gain=(level,to)=>{const g=ac.createGain();g.gain.value=level;if(to)g.connect(to);return g};
  const filter=(type,hz,q)=>{const f=ac.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=q;return f};
  const panner=(to,pan=0)=>{const p=ac.createStereoPanner();p.pan.value=pan;if(to)p.connect(to);return p};
  // Everything of the far side's goes through the engine's master, so it follows its
  // fade-in, its mute and the thin air near the seam.
  const out=gain(1,engine.buses.master);

  // ---- Noise: a white and a deep (brown) stereo buffer, each looped from many offsets.
  const white=ac.createBuffer(2,sr*5,sr),deep=ac.createBuffer(2,sr*6,sr);
  for(let c=0;c<2;c++){
    const w=white.getChannelData(c);
    for(let i=0;i<w.length;i++)w[i]=2*R()-1;
    const b=deep.getChannelData(c);
    let v=0,peak=1e-6;
    for(let i=0;i<b.length;i++){v=v*.998+(2*R()-1)*.06;b[i]=v}
    // Take the drift out between the first sample and the last, so the loop meets itself.
    const drift=b[b.length-1]-b[0];
    for(let i=0;i<b.length;i++){b[i]-=drift*i/(b.length-1);peak=max(peak,abs(b[i]))}
    for(let i=0;i<b.length;i++)b[i]/=peak;
  }
  let offset=0;
  function lfo(param,hz,depth){
    const o=ac.createOscillator(),d=gain(depth);
    o.frequency.value=hz;o.connect(d).connect(param);o.start();
  }
  // A looping layer of filtered noise; drift [hz, depth] wanders its filter, swell
  // [hz, fraction] its level.
  function loop(buffer,to,type,hz,q,level,drift,swell){
    const src=ac.createBufferSource(),f=filter(type,hz,q),amp=gain(level,to);
    src.buffer=buffer;src.loop=true;
    if(drift)lfo(f.frequency,drift[0],drift[1]);
    if(swell)lfo(amp.gain,swell[0],level*swell[1]);
    src.connect(f).connect(amp);
    src.start(0,offset);offset=(offset+1.37)%4.5;
  }

  // ---- One-shot helpers, as in sound.js. Exponential ramps can't reach zero, so every
  // envelope starts and ends on a floor.
  function envelope(amp,start,peak,attack,length){
    amp.gain.setValueAtTime(.0001,start);
    amp.gain.exponentialRampToValueAtTime(max(peak,.0002),start+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,start+length);
  }
  function burst(to,start,length,type,hz,q,peak){
    const src=ac.createBufferSource(),tone=filter(type,hz,q),amp=ac.createGain();
    src.buffer=white;envelope(amp,start,peak,min(.004,length*.3),length);
    src.connect(tone).connect(amp).connect(to);
    src.start(start,R()*4.5,length+.02);
  }
  function thump(to,start,from,down,length,peak,type='sine'){
    const tone=ac.createOscillator(),amp=ac.createGain();
    tone.type=type;
    tone.frequency.setValueAtTime(from,start);tone.frequency.exponentialRampToValueAtTime(down,start+length);
    envelope(amp,start,peak,.006,length);
    tone.connect(amp).connect(to);tone.start(start);tone.stop(start+length+.02);
  }
  // A sine that falls (or rises) from one pitch to another as it dies away.
  function chirp(to,start,from,down,length,peak,attack=.002){
    const tone=ac.createOscillator(),amp=ac.createGain();
    tone.frequency.setValueAtTime(from,start);tone.frequency.exponentialRampToValueAtTime(down,start+length);
    envelope(amp,start,peak,attack,length);
    tone.connect(amp).connect(to);tone.start(start);tone.stop(start+length+.02);
  }

  // ---- Echo. The far side is vast and still: a step or a bell comes back late and soft
  // from the ruin, the woods and the hills. Two echoes are drawn once: the open country, and
  // a small close one for indoors and among the near trunks of the wood. Between the
  // ravine's walls a slap comes back off the far side.
  function echoes(seconds,decay,onset,bright,taps){
    const n=floor(sr*seconds),buf=ac.createBuffer(2,n,sr),cut=exp(-TAU*40/sr);
    for(let c=0;c<2;c++){
      const d=buf.getChannelData(c);
      // The diffuse tail darkens as it goes: the air takes the highs first. A gentle
      // high-pass keeps the darkening from leaving a hum at the bottom.
      // (Both fades step by a factor each sample, which is far quicker than exp.)
      const fall=exp(-1/(decay*sr)),dim=exp(-1.5/sr),rise=floor(onset*sr);
      let lo=0,last=0,hp=0,level=1,k=bright;
      for(let i=0;i<n;i++){
        lo+=(2*R()-1-lo)*k;k*=dim;
        hp=cut*(hp+lo-last);last=lo;
        d[i]=hp*level*(i<rise?smooth(0,rise,i):1);level*=fall;
      }
      // The first returns, each a soft click, a little apart in the two ears.
      for(const [time,level] of taps){
        const start=floor(time*(c?1.012:.989)*sr),w=floor(sr*(.0008+time*.002)),sign=R()<.5?-1:1;
        for(let k=0;k<w&&start+k<n;k++)d[start+k]+=sign*level*sin(PI*k/w)**2*.35;
      }
    }
    return buf;
  }
  const wet=gain(1);
  const vast=ac.createConvolver(),vastOut=gain(0,out);
  vast.buffer=echoes(3.6,1.05,.14,.42,[[.19,.55],[.29,.32],[.43,.5],[.61,.36],[.78,.42],[1.02,.28],[1.27,.33],[1.58,.2],[1.93,.15],[2.4,.09]]);
  wet.connect(vast).connect(vastOut);
  const close=ac.createConvolver(),closeOut=gain(0,out);
  close.buffer=echoes(.6,.11,.004,.75,[[.007,.6],[.012,.5],[.019,.45],[.027,.35],[.041,.3]]);
  wet.connect(close).connect(closeOut);
  const slap=ac.createDelay(1),slapTone=filter('lowpass',2200,.3),slapBack=gain(.36),slapOut=gain(0,out);
  slap.delayTime.value=.11;
  wet.connect(slap).connect(slapTone).connect(slapBack).connect(slap);slapTone.connect(slapOut);

  // ---- The air of the far side: a deep pressure, and a low moan like wind over far hills
  // that moves nothing near. Out there it surrounds the listener; from the room it comes in
  // through the doorway.
  const bedTone=filter('lowpass',2600,.5),bedAmp=gain(0),bedPan=panner(out);
  bedTone.connect(bedAmp).connect(bedPan);
  loop(deep,bedTone,'lowpass',58,.7,.04,[.011,9],[.017,.35]);
  const moan=gain(1,bedTone);
  for(const [hz,q,level,side,rate] of [[205,7,.3,-.6,.019],[265,8,.24,.6,.014],[96,3,.35,0,.009]])
    loop(white,panner(moan,side),'bandpass',hz,q,level,[rate,hz*.22],[rate*.71,.55]);
  loop(white,bedTone,'bandpass',900,.7,.012,[.02,200],[.013,.6]);

  // ---- The room behind, heard from the far side through the doorway: its tone and the
  // hearth's murmur and pops, duller the further off.
  const warmTone=filter('lowpass',2400,.4),warmAmp=gain(0),warmPan=panner(out);
  warmTone.connect(warmAmp).connect(warmPan);
  loop(white,warmTone,'bandpass',140,6,.42,[.047,27],[.036,.32]);
  loop(white,warmTone,'bandpass',85,4,.18,[.11,16],[.085,.32]);
  loop(white,warmTone,'bandpass',820,.9,.16,[.21,157],[.16,.32]);
  loop(white,warmTone,'bandpass',230,2.2,.12,[.09,44],[.07,.32]);
  loop(white,warmTone,'lowpass',520,.5,.2,[.06,100],[.05,.2]);

  // ---- The lamps: a faint hiss and low roar from each lit lamp within a few metres.
  // Two voices follow the two nearest; a lamp put out (gain 0) falls silent.
  const lampVoices=[0,1].map(()=>{
    const amp=gain(0),pan=panner(out);
    amp.connect(pan);
    loop(white,amp,'bandpass',3100,.8,.03,[.3,240],[.23,.25]);
    loop(white,amp,'bandpass',92,2.5,.35,[.17,9],[.4,.3]);
    const hum=ac.createOscillator(),level=gain(.004,amp);
    hum.frequency.value=120;lfo(hum.detune,.13,4);hum.connect(level);hum.start();
    return {amp,pan,lamp:null};
  });
  const lampPick=farNearest(lampVoices.length),nearLamps=[];

  // ---- The creek, still running under the ravine's ice: a muffled trickle and bubbles.
  const creekTone=filter('lowpass',800,.5),creekAmp=gain(0),creekPan=panner(out);
  creekTone.connect(creekAmp).connect(creekPan);
  loop(white,creekTone,'bandpass',420,1.5,.25,[.37,90],[.53,.5]);
  loop(white,creekTone,'bandpass',1100,3,.08,[.71,300],[.9,.7]);

  // ---- The telegraph wires beside the line, singing faintly in air that doesn't move.
  const wireAmp=gain(0),wirePan=panner(out);
  wireAmp.connect(wirePan);
  for(const [hz,level,rate] of [[233,.012,.07],[349.5,.008,.05],[466.8,.004,.11]]){
    const tone=ac.createOscillator(),amp=gain(level,wireAmp);
    tone.frequency.value=hz;lfo(tone.detune,rate*.6,6);lfo(amp.gain,rate,level*.8);
    tone.connect(amp);tone.start();
  }
  loop(white,wireAmp,'bandpass',700,25,.15,[.03,30],[.05,.6]);

  // ---- Steps. A bank of short textures drawn once, five takes of each kind of ground so no
  // two steps in a row are alike. Each is a cloud of tiny grains of filtered noise, with a
  // knock or a board's ring where the ground is hard.
  function take(seconds,fill){
    const n=floor(sr*seconds),buf=ac.createBuffer(1,n,sr),d=buf.getChannelData(0);
    fill(d);
    let peak=1e-6;
    for(let i=0;i<n;i++)peak=max(peak,abs(d[i]));
    const fade=floor(sr*.004);
    for(let i=0;i<n;i++)d[i]*=.9/peak*min(1,(n-1-i)/fade);
    return buf;
  }
  // One grain: a few milliseconds of noise through a resonant bandpass, added into d at s.
  function grain(d,s,length,hz,q,level){
    const i0=floor(s*sr),n=max(4,floor(length*sr)),tail=floor(sr*.004);
    const w=TAU*min(hz,sr*.45)/sr,alpha=sin(w)/(2*q),a0=1+alpha;
    const b0=alpha/a0,a1=-2*cos(w)/a0,a2=(1-alpha)/a0;
    let x1=0,x2=0,y1=0,y2=0;
    for(let i=0;i<n+tail&&i0+i<d.length;i++){
      const x=i<n?(2*R()-1)*sin(PI*i/n)**2:0,y=b0*(x-x2)-a1*y1-a2*y2;
      x2=x1;x1=x;y2=y1;y1=y;
      d[i0+i]+=y*level;
    }
  }
  // A decaying tone, bending toward hz·bend as it dies: a knock's body or a board's ring.
  function ring(d,s,hz,decay,level,bend=1){
    const i0=floor(s*sr);
    let phase=0;
    for(let i=0;i0+i<d.length;i++){
      const u=i/sr,env=exp(-u/decay)*min(1,u/.0015);
      if(u>.003&&env<1e-4)break;
      phase+=TAU*hz*(1+(bend-1)*min(1,u/decay))/sr;
      d[i0+i]+=sin(phase)*env*level;
    }
  }
  const kinds={
    // Hoarfrost on frozen ground: a crisp crunch at the heel and a smaller one at the toe.
    frost:()=>take(.19,d=>{
      for(let i=0;i<30;i++){const s=.002+.05*R()**1.8;grain(d,s,.0012+R()*.005,2200+R()*6500,1+R()*2.5,(1-s*9)*(.35+.65*R()))}
      for(let i=0;i<18;i++)grain(d,.07+.06*R()**1.5,.001+R()*.004,2600+R()*6000,1+R()*2,.6*(.3+.7*R()));
    }),
    // Snow lying deep: a lower, longer squeeze with the squeak cold snow gives.
    snow:()=>take(.26,d=>{
      for(let i=0;i<70;i++){const s=.01+.17*R();grain(d,s,.002+R()*.007,600+R()*2200,1+R()*2,sin(PI*min(1,s/.19))*(.3+.7*R()))}
      for(let i=0;i<4;i++)grain(d,.03+R()*.11,.01+R()*.015,900+R()*700,18+R()*12,.7);
    }),
    // Ash: a soft, dry puff, and the faint crackle of charcoal underneath.
    ash:()=>take(.22,d=>{
      for(let i=0;i<45;i++){const s=.005+.15*R()**1.3;grain(d,s,.006+R()*.014,250+R()*1150,.6+R()*.6,(1-s*4)*(.3+.4*R()))}
      for(let i=0;i<6;i++)grain(d,.01+R()*.12,.0008+R()*.0012,3000+R()*2500,3,.5);
    }),
    // Stone: the hard tap of the heel, a short knock and the scuff of grit.
    stone:()=>take(.16,d=>{
      grain(d,.0005,.003,2700,2.5,1);grain(d,.001,.004,1700,3,.8);
      ring(d,.0005,180+R()*30,.012,.35);
      for(let i=0;i<22;i++){const s=.012+.08*R();grain(d,s,.002+R()*.006,800+R()*2600,1+R(),.5*(1-s*8))}
      for(let i=0;i<6;i++)grain(d,R()*.06,.001,4000+R()*3000,2,.3);
    }),
    // A frozen path: a dull knock, frozen grit, and now and then thin ice in a rut cracking.
    mud:()=>take(.16,d=>{
      for(let i=0;i<12;i++)grain(d,.002+.06*R(),.004+R()*.008,400+R()*1100,.8+R()*.8,.6+R()*.4);
      for(let i=0;i<8;i++)grain(d,R()*.08,.001+R()*.002,2000+R()*2500,2,.4);
      if(R()<.5)ring(d,.03+R()*.03,2800,.018,.5,650/2800);
    }),
    // Lake ice: the hard, glassy tick of the heel, a ring that falls away fast, the low hollow
    // note of the sheet over the water under it, and frost grains on its face.
    ice:()=>take(.3,d=>{
      grain(d,.0004,.002,4300,2,1);grain(d,.001,.003,2500,3,.55);
      ring(d,.001,1250+R()*450,.022,.3,.5);
      ring(d,.002,92+R()*14,.11,.55,.88);
      for(let i=0;i<14;i++)grain(d,R()*.06,.001+R()*.002,3500+R()*4000,1.5,.22);
    }),
    // Boards: a hollow knock and a ring, with frost crunching on the planks.
    timber:()=>take(.24,d=>{
      ring(d,.001,118+R()*10,.07,.8,.86);ring(d,.001,236,.035,.35);ring(d,.002,410+R()*40,.02,.25);
      grain(d,.0005,.004,1600,2,.5);
      for(let i=0;i<10;i++)grain(d,R()*.05,.001+R()*.002,3000+R()*4000,1.5,.25);
    })
  };
  const bank={};
  for(const kind in kinds)bank[kind]=Array.from({length:5},kinds[kind]);
  // The frame hook supplies the listener before sound.js triggers footsteps.
  // Sample the floor and mix its layers only when a step actually lands.
  let stepEye=null;
  const defaultStep={layers:[['frost',.09]],thump:1};
  function underfoot(x,z,feet){
    const g=farGround(x,z),y=farFloorAt(x,z,feet);
    // Out on the Mere's ice, which lies over the water and not on the ground.
    if(abs(y-farMere.level-.04)<.02&&farMereOnIce(x,z))return {layers:[['ice',.11],['frost',.02]],thump:.45};
    if(y-g>.08){
      const stone=farSoundStone.some(([site,r])=>hypot(x-farSites[site][0],z-farSites[site][2])<r)||farSoundFlagged(x,z,y-g);
      return stone?{layers:[['stone',.11]],thump:.3}:{layers:[['timber',.12],['frost',.02]],thump:0};
    }
    const n=FIELD.n,C=far.cover;
    if(!C)return defaultStep;
    const i=clamp(Math.round((x-FIELD.x0)/FIELD.step),0,n-1),j=clamp(Math.round((z-FIELD.z0)/FIELD.step),0,n-1),k=(j*n+i)*4;
    // The cover map: frost and snow in red (snow from about 0.6 up), ash, stone and mud.
    const pale=C[k]/255,snow=smooth(.6,.95,pale),ashen=C[k+1]/255;
    const parts=[['frost',clamp(pale/.62)*(1-snow),.09],['snow',snow,.1],['ash',ashen,.065],['stone',C[k+2]/255,.1],['mud',C[k+3]/255,.08]];
    const total=max(.7,parts.reduce((s,p)=>s+p[1],0));
    const layers=parts.filter(p=>p[1]/total>.1).map(([kind,w,level])=>[kind,level*sqrt(w/total)]);
    return {layers:layers.length?layers:[['frost',.05]],thump:1-.6*ashen};
  }
  // sound.js plays this on each step while the viewer is on the far side.
  engine.voice('farStep',(t,pan,level)=>{
    const under=stepEye?underfoot(stepEye[0],stepEye[2],stepEye[1]-1.42):defaultStep;
    const p=panner(gain(1.15*level,out),clamp(pan,-1,1));
    p.connect(gain(env.stepWet*level,wet));
    for(const [kind,w] of under.layers){
      const src=ac.createBufferSource();
      src.buffer=any(bank[kind]);src.playbackRate.value=.9+R()*.22;
      src.connect(gain(w,p));src.start(t);
    }
    if(under.thump>.05)thump(p,t,80+R()*12,50,.08,.06*under.thump);
  });

  // ---- Where things are heard from. L is the listener's eye; right points to their right
  // in the ground plane.
  let L=[0,0,0],right=[1,0],side=0,door=0;
  // How much of the doorway's opening the listener at p faces from the given side
  // (1 the far side, 0 the room): 1 in the opening, falling off with distance and
  // toward its edge-on, and nothing from behind it.
  function opening(p,from){
    const n=from===1?PORTAL.z-p[2]:p[2]-PORTAL.z;
    const dx=p[0]-clamp(p[0],PORTAL.x0,PORTAL.x1),dy=p[1]-clamp(p[1],PORTAL.y0,PORTAL.y1);
    const d=max(.12,hypot(dx,dy,n)),facing=clamp(n/d);
    const area=(PORTAL.x1-PORTAL.x0)*(PORTAL.y1-PORTAL.y0);
    return sqrt(clamp(area*(.1+.9*facing)/(TAU*d*d)))*smooth(-.5,.05,n);
  }
  const panTo=p=>{
    const dx=p[0]-L[0],dz=p[2]-L[2],d=hypot(dx,dz);
    return d<.05?0:clamp((dx*right[0]+dz*right[1])/d,-1,1)*.85;
  };
  // The highs the air leaves over d metres.
  const airLeft=d=>clamp(17000/(1+d/70),500,17000);
  // farAir: how much of the far side's air reaches the listener (1 out there; through the
  // doorway from the room). warmth: how much of the room reaches them out there.
  let farAir=0,warmth=0,doorPan=0,doorDist=0;
  // How a far-side source at p reaches the listener: its level (ref is the distance at which
  // it halves), direction, the highs left after the air between and how long it takes to
  // arrive. From the room it comes only through the open doorway, from the doorway.
  function hear(p,ref){
    if(side===1){
      const d=hypot(p[0]-L[0],p[1]-L[1],p[2]-L[2]);
      return {gain:ref/(ref+d),pan:panTo(p),hz:airLeft(d),delay:d/343};
    }
    const D=farSoundAt.door,d=hypot(p[0]-D[0],p[1]-D[1],p[2]-D[2])+doorDist;
    return {gain:farAir*ref/(ref+d),pan:doorPan,hz:min(airLeft(d),2600),delay:d/343};
  }
  // A one-shot from a place on the far side: the node to play into and how long the sound
  // takes to arrive, or null when nothing of it would be heard from here.
  function fromFar(p,ref,echo){
    const h=hear(p,ref);
    if(h.gain<.003)return null;
    const tone=filter('lowpass',h.hz,.5),pan=panner(gain(h.gain,out),h.pan);
    tone.connect(pan);pan.connect(gain(h.gain*echo,wet));
    return {node:tone,delay:h.delay};
  }

  // ---- The events.
  // The village bell: one stroke from high in its tower, its partials beating slowly.
  function toll(){
    const s=fromFar(farSoundAt.bell(),70,1.1);
    if(!s)return false;
    const t=now()+.05+s.delay,nominal=488;
    for(const [ratio,level,length] of [[.25,.5,14],[.5,.42,10],[.6,.48,8],[.75,.16,5],[1,.55,6],[1.25,.2,3.6],[1.5,.16,2.8],[2,.11,2],[2.66,.06,1.3]])
      for(const beat of [-.21,.23]){
        const tone=ac.createOscillator(),amp=ac.createGain();
        tone.frequency.value=nominal*ratio+beat;
        envelope(amp,t,level*.05,.003+ratio*.001,length);
        tone.connect(amp).connect(s.node);tone.start(t);tone.stop(t+length+.05);
      }
    burst(s.node,t,.04,'bandpass',2300,1.4,.06);
    return true;
  }
  // A train whistle very far off, beyond the hills at one end of the line: two blasts of a
  // three-pipe chime, dull and mostly echo by the time it arrives.
  function whistle(){
    const s=fromFar(any(farSoundAt.whistle),90,1.7);
    if(!s)return false;
    const t=now()+.05+s.delay,dull=filter('lowpass',1400,.4);
    dull.connect(s.node);
    const pipes=[311,370,466].map(hz=>hz*(.985+R()*.03));
    for(const [at,length] of [[0,2.3+R()*.6],[3+R()*.5,.9+R()*.3]]){
      const start=t+at,end=start+length;
      for(const hz of pipes){
        const reed=ac.createOscillator(),pure=ac.createOscillator(),body=filter('bandpass',hz,7);
        const breath=ac.createBufferSource(),air=filter('bandpass',hz,14),amp=ac.createGain();
        reed.type='sawtooth';
        for(const o of [reed,pure]){
          // The pitch comes up as the valve opens and sags as the steam runs down.
          o.frequency.setValueAtTime(hz*.9,start);
          o.frequency.exponentialRampToValueAtTime(hz,start+.28);
          o.frequency.linearRampToValueAtTime(hz*.982,end);
          o.start(start);o.stop(end+.6);
        }
        breath.buffer=white;breath.start(start,R()*4,length+.6);
        amp.gain.setValueAtTime(.0001,start);
        amp.gain.exponentialRampToValueAtTime(.03,start+.22);
        amp.gain.setTargetAtTime(.025,start+.22,.6);
        amp.gain.setTargetAtTime(.0001,end-.2,.09);
        reed.connect(body).connect(gain(.6,amp));pure.connect(gain(.35,amp));breath.connect(air).connect(gain(.5,amp));
        amp.connect(dull);
      }
    }
    return true;
  }
  // Ice round the Mere: ticks, now and then the falling ping of the ice ringing, and rarely
  // a deep shift under it all.
  function onTheIce(rare){
    // Somewhere along the shore, a few metres out over the water toward its middle, where
    // the ice lies; a shift from further out, under the sheet.
    const shore=farMereLine(),[mx,mz]=farSoundAt.mere;
    let p=null;
    for(let k=0;k<6&&!p;k++){
      const [ax,az]=shore[floor(R()*shore.length)],d=hypot(mx-ax,mz-az)||1,o=rare?6+R()*12:.8+R()*5;
      const q=[ax+(mx-ax)/d*o,farMere.level+.04,az+(mz-az)/d*o];
      if(farMereEdge(q[0],q[2])>.3)p=q;
    }
    if(!p)return;
    const s=fromFar(p,rare?40:14,rare?1.4:.9);
    if(!s)return;
    const t=now()+.03+s.delay;
    if(rare){
      thump(s.node,t,68,30,1.8,.22);
      burst(s.node,t,1.2,'lowpass',180,.7,.08);
      chirp(s.node,t+.05,800,110,1.1,.03,.01);
    }else if(R()<.72){
      burst(s.node,t,.003+R()*.005,'highpass',2500+R()*3500,.7,.06);
      if(R()<.35)burst(s.node,t+.02+R()*.05,.002+R()*.004,'highpass',3000+R()*3000,.7,.035);
    }else{
      // Ice rings high first and low after, so a crack arrives as a falling whistle; the
      // lake's far edges send it back once or twice.
      const f0=2600+R()*3800,f1=170+R()*260,length=.14+R()*.3;
      burst(s.node,t,.004,'highpass',4000,.7,.02);
      for(let i=0,start=t,n=1+floor(R()*3);i<n;i++,start+=.035+R()*.06)
        chirp(s.node,start,f0*(1-i*.08),f1,length*(1+i*.3),.05*(1-i*.3));
    }
  }
  // A dead tree splitting in the cold, far off: a sharp report and a splinter.
  function treeCrack(){
    const a=R()*TAU,d=50+R()*90,p=[L[0]+cos(a)*d,0,L[2]+sin(a)*d];
    p[1]=farGround(p[0],p[2])+4;
    const s=fromFar(p,25,1.4);
    if(!s)return;
    const t=now()+.03+s.delay;
    burst(s.node,t,.02,'bandpass',1800,.6,.3);
    thump(s.node,t,140,60,.12,.12,'triangle');
    burst(s.node,t+.02,.08,'bandpass',3200,1.2,.08);
  }
  // Frost ticking somewhere close, in the cold.
  function frostTick(){
    const a=R()*TAU,d=2+R()*12,p=[L[0]+cos(a)*d,L[1]-1.3,L[2]+sin(a)*d];
    const s=fromFar(p,3,.3);
    if(s)burst(s.node,now()+.03,.002+R()*.004,'bandpass',3500+R()*4000,2,.02);
  }

  // ---- Smoothed changes, as in sound.js: only scheduled when the target moves noticeably.
  const applied=new Map();
  function glide(param,value,time=.25){
    const last=applied.get(param);
    if(last!==undefined&&abs(value-last)<=max(abs(last)*.015,1e-4))return;
    applied.set(param,value);
    param.setTargetAtTime(value,now(),time);
  }

  // What the place round the listener does to sound on the far side.
  const env={stepWet:.18};
  // Far-side time (it stops while paused) and the events that count by it.
  let lastSide=0,visitTime=0,farTime=0,bellDue=null,bellRungAt=-1e9,whistleIn=75+R()*90;
  // Audio-time clocks for the ambient one-shots, which go on while paused, like the rain.
  let nextIce=0,nextShift=0,nextFrost=0,nextCrack=0,nextPop=0,nextBubble=0;
  const later=(clock,t,lo,hi)=>max(clock,t)+lo+R()**2*(hi-lo);

  function frame({eye,forward,region,door:open,dt}){
    L=eye;side=region;door=open;
    const fl=hypot(forward[0],forward[2]);
    if(fl>1e-4){right[0]=-forward[2]/fl;right[1]=forward[0]/fl}
    const [x,,z]=eye,feet=eye[1]-1.42;
    const D=farSoundAt.door;
    doorDist=hypot(x-D[0],eye[1]-D[1],z-D[2]);doorPan=panTo(D);
    farAir=side===1?1:door*opening(eye,0);
    warmth=side===1?door*opening(eye,1):0;
    if(side===1&&far.built)stepEye=eye;
    // A visit begins each time the viewer crosses to the far side.
    if(side===1){
      if(lastSide!==1){visitTime=0;bellDue=35+R()*55}
      visitTime+=dt;farTime+=dt;
    }
    lastSide=side;
    // While the sound is off, schedule nothing: the context's clock stands still.
    if(ac.state!=='running')return;
    const t0=now(),soon=t0+.15;

    // The place: indoors, among the birches, down in the ravine, or high on the spire.
    const [c0,c1]=farSoundAt.creekRun,cx=clamp(x,c0,c1),cz=farSoundAt.creek(cx);
    const creekDistance=hypot(x-cx,z-cz);
    let room=0,wood=0,ravine=0,height=0;
    if(side===1&&far.built){
      for(const r of far.rooms){
        let k=1;
        for(let a=0;a<3&&k>room;a++){
          const v=eye[a];
          k*=smooth(r.lo[a]-.4,r.lo[a]+.4,v)*(1-smooth(r.hi[a]-.4,r.hi[a]+.4,v));
        }
        room=max(room,k);
        if(room===1)break;
      }
      const w=farSites.wood;
      wood=(1-smooth(.75,1.1,hypot((x-w[0])/32,(z-w[2])/30)))*(1-room);
      ravine=(1-smooth(7,15,creekDistance))*(1-room);
      height=smooth(3,24,feet-farGround(x,z))*(1-room);
    }
    env.stepWet=.18*(1-.5*room);
    glide(vastOut.gain,farAir*(.5+.4*height)*(1-.85*room)*(1-.4*wood),.4);
    glide(closeOut.gain,(.55*room+.18*wood)*(side===1?1:0),.3);
    glide(slapOut.gain,.55*ravine*(side===1?1:0),.4);

    // The air: whole out there, through the doorway from the room, from its direction.
    glide(bedAmp.gain,farAir*mix(1,.4,room)*(1-.35*ravine*(1-height)),.3);
    glide(bedTone.frequency,side===1?mix(mix(2600,1000,wood),260,room):mix(700,2600,farAir),.3);
    glide(bedPan.pan,doorPan*smooth(.1,.9,1-farAir),.15);
    glide(moan.gain,(1+.9*height)*(1-.5*wood),.6);
    // The room behind: faint and dull out in the country, full on the sill. The room's own
    // sound comes back over the same time as this fades when the viewer steps inside.
    glide(warmAmp.gain,warmth,.3);
    glide(warmTone.frequency,420+2600*warmth,.3);
    glide(warmPan.pan,doorPan*(1-warmth),.15);
    if(warmth>.04&&t0>=nextPop){
      burst(warmTone,max(nextPop,t0+.01),.012+R()*.03,'highpass',1800+R()*2400,.7,.05+R()*.14);
      nextPop=later(nextPop,t0,.05,1.45);
    }

    // The lamps nearest the listener, each keeping its voice while it stays near.
    lampPick.count=0;
    if(side===1)for(let i=0;i<far.lights.length;i++){
      const lamp=far.lights[i];
      if(!(lamp.gain>0))continue;
      const dx=lamp.p[0]-x,dz=lamp.p[2]-z;
      if(abs(dx)>=8||abs(dz)>=8)continue;
      const d=hypot(dx,lamp.p[1]-eye[1],dz);
      if(d<8)lampPick.offer(d,i);
    }
    nearLamps.length=lampPick.count;
    for(let i=0;i<lampPick.count;i++)nearLamps[i]=far.lights[lampPick.at[i]];
    for(const v of lampVoices)if(!nearLamps.includes(v.lamp))v.lamp=null;
    for(const lamp of nearLamps)if(!lampVoices.some(v=>v.lamp===lamp)){
      const free=lampVoices.find(v=>!v.lamp);
      if(free)free.lamp=lamp;
    }
    for(const v of lampVoices){
      const lamp=v.lamp,d=lamp?hypot(lamp.p[0]-x,lamp.p[1]-eye[1],lamp.p[2]-z):99;
      glide(v.amp.gain,lamp?min(1,lamp.gain)*min(1,1.1/(.4+d))**1.6:0,.3);
      if(lamp)glide(v.pan.pan,panTo(lamp.p),.12);
    }

    // The creek under the ice, and the wires by the line.
    const creekNear=side===1?min(1,3/(2+creekDistance))**1.3*(1-room):0;
    glide(creekAmp.gain,.7*creekNear,.4);
    glide(creekPan.pan,panTo([cx,0,cz]),.2);
    if(creekNear>.02&&t0>=nextBubble){
      const start=max(nextBubble,t0+.01),hz=300+R()*600;
      chirp(creekTone,start,hz,hz*(1.4+R()*.5),.02+R()*.04,.03*(.4+R()*.6),.003);
      nextBubble=later(nextBubble,t0,.03,.3);
    }
    // The wires hang about 6.6 m up; past either end pole they are heard from that pole.
    const wx=clamp(x,-167,170),wz=farSoundAt.wires(wx);
    const wireNear=side===1&&wz!==null?(1-smooth(4,22,hypot(x-wx,z-wz,eye[1]-(farGround(wx,wz)+6.6))))*(1-room):0;
    glide(wireAmp.gain,.6*wireNear,.5);
    if(wz!==null)glide(wirePan.pan,panTo([wx,0,wz]),.2);

    // The ambient one-shots, out on the far side.
    if(side===1&&far.built){
      const [mx,mz]=farSoundAt.mere,toMere=hypot(x-mx,z-mz);
      if(toMere<240&&t0>=nextIce){onTheIce(false);nextIce=later(nextIce,t0,.7,6)}
      if(toMere<300&&t0>=nextShift){if(nextShift)onTheIce(true);nextShift=later(nextShift,t0,40,120)}
      if(room<.5&&t0>=nextFrost){if(nextFrost)frostTick();nextFrost=later(nextFrost,t0,3,14)}
      if(room<.5&&t0>=nextCrack){if(nextCrack)treeCrack();nextCrack=later(nextCrack,t0,45,150)}
    }else{
      // Back in the room the far side's own small sounds wait, and start again a little
      // after the viewer returns.
      nextIce=max(nextIce,soon+R()*2);nextFrost=max(nextFrost,soon+3);
    }

    // The bell: once a visit at most, at least five minutes apart, and only from far off.
    if(side===1&&bellDue!==null&&visitTime>=bellDue&&farTime-bellRungAt>300){
      const b=farSoundAt.bell();
      if(hypot(b[0]-x,b[2]-z)<45)bellDue=visitTime+20;
      else if(toll()){bellRungAt=farTime;bellDue=null}
    }
    // The whistle: every few minutes spent on the far side.
    if(side===1){
      whistleIn-=dt;
      if(whistleIn<=0){whistle();whistleIn=200+R()*260}
    }
  }
  return {frame};
}
