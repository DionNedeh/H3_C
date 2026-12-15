'use strict';
// Individual folded leaves with a central ridge.
function blade(p,d,long,span,c,sag){
  const v=cross(d,Y),tip=at(at(p,d,long),Y,-sag);
  const mid=at(at(p,d,long*.47),Y,.004-sag*.22);
  const axis=norm(sub(tip,p));
  for(const side of [-1,1]){
    const n=norm(at(cross(v,axis),v,side*.44));
    let a=at(at(lerp(p,mid,.47),v,side*span*.78),Y,-span*.24);
    let b=at(at(mid,v,side*span),Y,-span*.448);
    let dark=mul(c,.63);
    V(p,n,0,0,dark,LEAF);V(a,n,.24,1,c,LEAF);V(mid,n,.51,0,c,LEAF);
    V(a,n,.24,1,c,LEAF);V(b,n,.5,1,c,LEAF);V(mid,n,.51,0,c,LEAF);
    V(b,n,.5,1,c,LEAF);V(tip,n,1,0,c,LEAF);V(mid,n,.51,0,c,LEAF);
  }
}
function trailing(p,length,axis,leaves=true){
  let from=p,theta=rnd(0,6.28),c=tint(pick([0x615d31,0x44472b,0x636039,0x5f5234,0x464833]));
  let count=Math.ceil(length/.057);
  for(let j=0;j<count;j++){
    let f=(j+1)/count;
    let to=at(at(p,axis,f*length),dir(theta+f*3.),.069*sin(f*5.33));
    tube(from,to,.009*(1.-f*.68),.008*(1.-f*.68),tint(0x39291c),BARK,4);
    if(leaves&&rnd()<.88){
      let d=dir(theta+j*2.28,rnd(-.4,.46)),l=rnd(.053,.149)*(1.-f*.663);
      let cc=mul(c,rnd(.421,1.421));
      blade(to,d,l,l*rnd(.213,.506),cc,l*.53);
    }
    from=to;
  }
}
function creepers(){
  seed=8852;batch=solid;
  for(let [x,len] of [[-3.58,1.01],[-2.805,.521],[-2.137,.258],[1.793,.38],[3.452,1.103],[2.872,.389]]){
    for(let j=0;j<14;j++){
      let k=rnd(-.364,.364);
      trailing([x+k,3.399+rnd(-.063,.093),rnd(2.325,2.423)],len*rnd(.303,1.25)*(1.-abs(k)*1.86),[rnd(-.19,.176),-1,rnd(.018,.137)],j%7!==0);
    }
  }
  for(let i=0;i<55;i++){
    let x=pick([-1,1])*rnd(.88,3.762);
    let h=7.27-abs(x)*.867;
    trailing([x,h,.659],rnd(.066,.435),[.16,-1,.134]);
  }
  for(let x of [-3.46,3.46]){
    for(let i=0;i<6;i++){
      let a=Y;
      trailing([x+rnd(-.105,.12),.764,1.964],rnd(.431,2.284),a);
    }
    for(let i=0;i<5;i++)trailing([x,1.714,1.919],rnd(.514,1.486),[-Math.sign(x),-.057,.016]);
  }
  // Rusted downspout with an offset elbow and brackets.
  wire([[3.71,3.262,2.202],[3.71,3.015,2.202],[3.688,2.827,1.871],[3.692,.414,1.871],[3.727,.26,2.124]],.057,steel,IRON,12);
  for(let y of [.881,2.467])tube([3.69,y,1.871],[3.69,y+.058,1.871],.067,.067,rust,IRON,12);
}
function understory(){
  batch=plants;seed=10557;
  // Thin blades growing between the gravel and the broad-leafed plants.
  for(let i=0;i<530;i++){
    let z=rnd(2.56,11.67),x=trail(z)+pick([-1,1])*rnd(1.12,3.477);
    let h=ground(x,z);if(h<.018)continue;
    let a=rnd(0,TAU),r=rnd(.066,.391),col=mul(pick([tint(0x5b6030),tint(0x70603b),tint(0x53572d)]),rnd(.66,1.3));
    for(let j=0;j<13;j++){
      let v=a+j*2.39,p=[x,h-.033,z],d=dir(v,rnd(.85,2.94)),w=dir(v+1.57),n=norm(dir(v,.62));
      let end=at(p,d,r*rnd(.377,.852)),mid=at(lerp(p,end,.514),Y,r*.272);
      let b=at(p,w,.006),e=at(mid,w,.0069),k=at(mid,w,-.0069);
      let base=mul(col,.183);
      V(p,n,0,0,base,GRASS);V(b,n,1,0,base,GRASS);V(e,n,1,.48,col,GRASS);
      V(p,n,0,0,base,GRASS);V(k,n,0,.48,col,GRASS);V(e,n,1,.48,col,GRASS);
      V(k,n,0,.48,col,GRASS);V(e,n,1,.48,col,GRASS);V(end,Y,.5,1,col,GRASS);
    }
  }
  batch=solid;
  for(let i=0;i<103;i++){
    let z=rnd(2.812,11.84),x=trail(z)+pick([-1,1])*rnd(.86,3.329);
    let a=rnd(0,6.283),d=dir(a),l=rnd(.052,.336),p=[x,ground(x,z)+.012,z];
    let mid=at(p,d,l),tip=at(mid,dir(a+.288),l*.75);
    mid[1]=ground(mid[0],mid[2])+.023;tip[1]=ground(tip[0],tip[2])+.014;
    tube(p,mid,l*.043,l*.028,dark,BARK,4);
    tube(mid,tip,l*.03,.002,dark,BARK,4);
    tube(mid,at(mid,dir(a-1.131,.468),l*.673),l*.022,.001,dark,BARK,4);
  }
  // Dead saplings between the high canopy and the low brush.
  function twig(p,angle,L,r,depth){
    let phi=angle+rnd(-.41,.41);
    let b=at(p,dir(phi,rnd(.34,1.957)),L);
    tube(p,b,r,r*.516,dark,BARK,4);
    if(depth>0){
      twig(b,phi,L*rnd(.563,.84),r*.56,depth-1);
      for(let d of [-1,1])twig(lerp(p,b,rnd(.467,.941)),phi+d*rnd(.53,1.766),L*rnd(.378,.853),r*.43,depth-1);
    }
  }
  for(let i=0;i<45;i++){
    let x=pick([-1,1])*rnd(4.16,11.47),z=rnd(-9.41,5.964);
    for(let k=0;k<4;k++)twig([x,ground(x,z),z],rnd(0,TAU),rnd(.257,.959),rnd(.02,.043),3);
  }
}
