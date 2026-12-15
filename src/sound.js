'use strict';
// No recordings. Filtered noise, gentle air resonances and short water transients.
function ambience(){
  const ac=new AudioContext(),master=ac.createGain();
  master.gain.value=0;master.connect(ac.destination);
  master.gain.linearRampToValueAtTime(.39,ac.currentTime+1.8);
  function modulate(parameter,frequency,amount){
    const lfo=ac.createOscillator(),depth=ac.createGain();
    lfo.frequency.value=frequency;depth.gain.value=amount;
    lfo.connect(depth).connect(parameter);lfo.start();
  }
  function wash(hz,q,level,type,movement){
    let frames=ac.sampleRate*7;
    const buffer=ac.createBuffer(2,frames,ac.sampleRate);
    for(let i=0;i<2;i++){
      let a=buffer.getChannelData(i);
      for(let j=0;j<frames;j++)a[j]=2*Math.random()-1;
    }
    let src=ac.createBufferSource(),tone=ac.createBiquadFilter(),amp=ac.createGain();
    src.buffer=buffer;src.loop=true;tone.type=type;tone.frequency.value=hz;tone.Q.value=q;amp.gain.value=level;
    modulate(tone.frequency,movement,hz*.191);
    modulate(amp.gain,movement*.773,level*.32);
    src.connect(tone).connect(amp).connect(master);src.start();
  }
  wash(8195,.62,.078,'lowpass',.168);
  wash(1378,.543,.172,'bandpass',.1);
  wash(207,1.167,.411,'lowpass',.0631);
  wash(426,12,.113,'bandpass',.0727);
  for(let freq of [48,48.25,72.8]){
    const tone=ac.createOscillator(),amp=ac.createGain();
    tone.frequency.value=freq;amp.gain.value=.025;
    modulate(amp.gain,.04+Math.random()*.05,.021);
    tone.connect(amp).connect(master);tone.start();
  }
  let scheduled=0;
  const interval=setInterval(()=>{
    if(ac.state!=='running'||ac.currentTime<scheduled)return;
    let t=ac.currentTime+.01;
    let tone=ac.createOscillator(),amp=ac.createGain(),pan=ac.createStereoPanner();
    let freq=460+Math.random()*1260;
    pan.pan.value=Math.random()*1.8-.9;
    tone.frequency.setValueAtTime(freq,t);tone.frequency.exponentialRampToValueAtTime(freq*1.609,t+.032);
    amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(.022+Math.random()*.035,t+.002);
    amp.gain.exponentialRampToValueAtTime(.0001,t+.097);
    tone.connect(amp).connect(pan).connect(master);tone.start(t);tone.stop(t+.1);
    scheduled=t+.089+Math.random()**2*1.622;
  },82);
  window.addEventListener('pagehide',()=>{if(ac.state==='closed')clearInterval(interval)});
  return ac;
}
