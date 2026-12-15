'use strict';
// The dial, the little enamel inlay and a repeat of the brocade all share
// the existing room atlas. No separate textures or material passes.
const agedGold=tint(0xb9945b),claret=tint(0x721025);
function paintDial(c,h){
  c.save();c.translate(h+256,256);
  c.strokeStyle='#86653f';c.fillStyle='#3b2520';c.lineWidth=3;
  for(const radius of [164,171,100,94,31]){
    c.beginPath();c.arc(0,0,radius,0,TAU);c.stroke();
  }
  c.textAlign='center';c.textBaseline='middle';c.font='bold 34px Georgia,serif';
  for(const numeral of ['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI']){
    c.fillText(numeral,0,-134);
    c.beginPath();c.moveTo(0,-37);
    c.bezierCurveTo(-27,-63,-5,-63,0,-89);c.bezierCurveTo(5,-63,27,-63,0,-37);c.stroke();
    c.rotate(PI/6);
  }
  c.restore();
  // The upper left corner lies outside the round dial. A tiny, dark
  // cloisonné rendition of the split, dripping spiral from Voelori.
  c.save();c.translate(h+3,3);c.fillStyle='#100e15';c.fillRect(-2,-2,94,58);
  const enamel=c.createLinearGradient(0,0,90,16);
  for(const [t,col] of [[0,'#d1409d'],[.2,'#824dc2'],[.36,'#50c3ad'],[.51,'#f0ac47'],
    [.65,'#ad5186'],[.81,'#5da6cc'],[1,'#cb3171']])enamel.addColorStop(t,col);
  c.strokeStyle=enamel;c.fillStyle=enamel;c.lineCap='round';
  for(const [x,y,l] of [[8,14,8],[18,21,13],[24,24,17],[30,25,6],[38,25,19],
    [44,26,12],[53,24,10],[62,12,8],[70,14,12],[82,20,10]]){
    c.lineWidth=1.45;c.beginPath();c.moveTo(x,y);c.lineTo(x,y+l);c.stroke();
    c.beginPath();c.arc(x,y+l,1.35,0,TAU);c.fill();
  }
  c.beginPath();c.moveTo(3,8);
  c.bezierCurveTo(10,20,34,30,49,26);c.bezierCurveTo(61,22,53,8,44,13);
  c.bezierCurveTo(34,18,42,31,51,25);c.bezierCurveTo(58,20,55,14,49,12);
  c.bezierCurveTo(62,5,82,17,87,27);
  c.lineWidth=5;c.stroke();c.lineWidth=1;c.strokeStyle='#f2cf91';c.stroke();
  c.restore();
}
function makersMark(center,right,down,w){
  const p=(x,y)=>at(at(center,right,w*x),down,w*.6*y);
  face(p(-.5,-.5),p(.5,-.5),p(.5,.5),p(-.5,.5),cross(down,right),[1,1,1],ENAMEL,90/1024,54/1024,515/1024,3/1024);
}
function paintDamask(c,h){
  // Additive blue only. Opposed leaves follow four mirrored ogee curves.
  c.save();c.translate(h/2,1.5*h);
  c.strokeStyle='#000077';c.fillStyle='#000056';
  for(const sx of [-1,1])for(const sy of [-1,1]){
    c.save();c.scale(sx,sy);
    c.lineWidth=6;c.beginPath();c.moveTo(0,245);
    c.bezierCurveTo(44,142,212,144,246,0);c.stroke();
    c.lineWidth=3;c.beginPath();c.moveTo(0,216);
    c.bezierCurveTo(74,104,158,144,216,0);c.stroke();
    c.beginPath();c.moveTo(8,12);c.bezierCurveTo(105,84,130,3,166,32);
    c.bezierCurveTo(215,82,63,137,8,12);c.fill();c.stroke();
    c.beginPath();c.moveTo(0,187);c.bezierCurveTo(11,127,92,96,16,38);
    c.bezierCurveTo(60,107,4,95,0,187);c.fill();c.stroke();
    for(const [x,y,r] of [[108,64,16],[176,173,27],[210,213,12],[75,147,8],[171,103,5]]){
      c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.stroke();
    }
    c.restore();
  }
  c.restore();
}

// A fluted foot, a knopped stem and a fine lip, with dark wine just below it.
function chalice(p){
  lathe(p,[[.058,0],[.059,.008],[.024,.019],[.009,.044],[.009,.081],
    [.021,.097],[.009,.112],[.012,.129],[.048,.15],[.066,.206],[.062,.216],
    [.056,.214],[.055,.195]],14,agedGold,BRASS);
  tube(at(p,Y,.2),at(p,Y,.202),.057,.057,claret,GARNET,16,true);
  for(let i=0;i<6;i++){
    const d=dir(i*TAU/6);
    tube(at(at(p,Y,.138),d,.028),at(at(p,Y,.196),d,.063),.004,.002,agedGold,BRASS,4);
    lump(at(at(p,Y,.179),d,.059),[.007,.012,.007],claret,GARNET,5,3,0);
  }
}
const journalAt=[-.82,1.627,-3.427],journalRight=dir(-.18),journalDown=dir(PI/2-.18);
function journal(){
  const p=at(journalAt,Y,-.065),u=journalRight,v=journalDown;
  const q=(x,y,z)=>at(at(at(p,u,x),Y,y),v,z);
  const leather=tint(0x481928);
  function plate(x,y,z,w,h,d,col,mat){
    block(q(x,y,z),mul(u,w),mul(Y,h),mul(v,d),col,mat);
  }
  for(const y of [.004,.058])plate(0,y,0,.267,.008,.32,leather,CLOTH);
  plate(0,.031,0,.253,.046,.306,tint(0xcaa775),CLOTH);
  plate(-.127,.031,0,.018,.063,.32,leather,CLOTH);
  for(const z of [-.128,-.097,.097,.128])plate(-.127,.031,z,.021,.067,.01,agedGold,BRASS);
  for(const s of [-1,1]){
    plate(s*.11,.063,0,.003,.002,.285,agedGold,BRASS);
    plate(0,.063,s*.14,.224,.002,.003,agedGold,BRASS);
    for(const t of [-1,1])lump(q(.106*s,.065,.135*t),[.009,.004,.009],agedGold,BRASS,6,3,0);
  }
  plate(0,.063,0,.132,.003,.082,agedGold,BRASS);
  makersMark(q(0,.065,0),u,v,.121);
  aside(91353,()=>{
    // Layered page edges, raised corner guards and a cast clasp.
    for(let i=1;i<9;i++){
      const col=mul(tint(0xbd9459),rnd(.45,.95));
      plate(.126,.008+i*.005,0,.002,.0009,.305,col,CLOTH);
      plate(.004,.008+i*.005,.153,.244,.0009,.002,col,CLOTH);
    }
    for(const s of [-1,1])for(const t of [-1,1]){
      const a=q(.129*s,.063,.154*t),b=q(.077*s,.063,.154*t),c=q(.129*s,.063,.102*t);
      for(const pt of [a,b,c])V(pt,Y,pt[0],pt[2],agedGold,BRASS);
      // A little pressed leaf on each side of the centre plaque.
      const p=q(.074*s,.063,.052*t),m=q(.087*s,.065,.081*t),e=q(.084*s,.063,.112*t);
      for(const d of [-1,1]){
        const r=at(m,u,d*.007);
        face(p,r,e,m,Y,agedGold,BRASS);
      }
    }
    plate(.115,.064,0,.041,.004,.031,agedGold,BRASS);
    plate(.134,.04,0,.005,.049,.031,agedGold,BRASS);
    lump(q(.103,.068,0),[.008,.004,.008],claret,GARNET,8,4,0);
  });
  // The ribbon falls from the page block to the boards.
  const ribbon=[[.047,.027,.147],[.048,.025,.166],[.052,.003,.197],[.07,.001,.237]];
  for(let i=1;i<ribbon.length;i++){
    const a=q(...ribbon[i-1]),b=q(...ribbon[i]);
    face(at(a,u,-.009),at(a,u,.009),at(b,u,.009),at(b,u,-.009),Y,claret,CLOTH);
  }
  skip(2);
}
// A rose of folded petals in three staggered whorls.
function driedRose(p,r,up=1){
  for(let j=0;j<3;j++)for(let k=0;k<6;k++){
    const a=k*PI/3+j*.64,reach=r*(1-.31*j);
    const petal=(s,t)=>at(at(p,dir(a+s*(.34+.32*t)),reach*(.15+.85*t)),Y,up*r*(.86*t+.18*j-.17*abs(s)));
    const col=mul(claret,rnd(.73,1.6));
    for(const s of [-1,1])face(petal(0,0),petal(s,0),petal(s,1),petal(0,1),
      norm(dir(a+.3*s,up)),col,CLOTH);
  }
  lump(at(p,Y,up*r*.74),[.21*r,.34*r,.21*r],claret,CLOTH,5,3,0);
}
// An aged copper crescent cut all the way through. Its two horns face
// the chimney, leaving a clean silhouette against the mist.
function roofCrescent(){
  const metal=tint(0x674835),edge=tint(0x977852);
  const p=(x,y,z=0)=>[x,8.24+y,.644+z];
  const arc=(j,inner,z)=>{
    const t=j/20,offset=inner?.165:0,dx=.22-offset;
    const a=atan2(.305,dx),phi=mix(a,TAU-a,t);
    const r=hypot(dx,.305);
    return p(offset+r*cos(phi),r*sin(phi),z);
  };
  for(let j=0;j<20;j++){
    for(const s of [-1,1]){
      const a=arc(j,false,s*.022),b=arc(j+1,false,s*.022);
      const c=arc(j+1,true,s*.022),d=arc(j,true,s*.022);
      if(j===0||j===19){
        const pts=j===0?[a,b,c]:[a,b,d];
        if(s<0)pts.reverse();
        for(const q of pts)V(q,mul(Z,s),q[0],q[1],metal,BRASS);
      }else face(a,b,c,d,mul(Z,s),metal,BRASS,.09,.16);
      const inner=s<0,A=arc(j,inner,-.022),B=arc(j+1,inner,-.022);
      face(A,B,arc(j+1,inner,.022),arc(j,inner,.022),mul(norm(cross(sub(B,A),Z)),s),edge,BRASS,.09,.044);
    }
  }
  lathe(p(0,-.6),[[.04,0],[.065,.049],[.024,.092],[.027,.228],[.061,.259],[.028,.282]],9,metal,BRASS);
  tube(p(-.72,-.49),p(.72,-.49),.017,.017,steel,IRON,7);
  for(const d of [-1,1])tube(p(.59*d,-.49),p(.785*d,-.49),.059,.002,metal,BRASS,5,true);
}
function porchIron(){
  // Pierced tracery under the rake, a spire above it, and hanging finials.
  for(const s of [-1,1]){
    for(let i=0;i<8;i++){
      const x=.14+i*.46,y=7.17-.866*x;
      const curve=[];
      for(let k=0;k<=8;k++){
        const t=k/8;
        curve.push([s*(x+.46*t),y-.398*t-.214*sin(PI*t),.692]);
      }
      wire(curve,.022,tar,IRON,4);
      const tip=at(curve[4],Y,-.134);
      tube(curve[4],tip,.04,.003,steel,IRON,5);
      lump(curve[4],[.033,.042,.022],agedGold,BRASS,5,3,0);
    }
    for(const x of [1.116,3.455]){
      const d=s*(x<2?1:-1),a=x*s;
      // Wrought-iron scroll tied into the existing timber brace.
      const scroll=[];
      for(let k=0;k<=18;k++){
        const theta=k*.32,r=.254-.009*k;
        scroll.push([a+d*(.27+r*sin(theta)),2.765-r*cos(theta),1.957]);
      }
      wire([[a,2.41,1.957],...scroll],.016,steel,IRON,5);
      lump(scroll.at(-1),[.043,.048,.025],agedGold,BRASS,6,4,0);
      for(const y of [1.76,1.825,2.39])box(a,y,1.837,.172,.024,.194,agedGold,BRASS);
    }
    // A climbing cane trained around the outer post, still bearing a few blooms.
    let last=[s*3.46,.3,2];
    for(let j=0;j<21;j++){
      const tip=[s*(3.46+.128*cos(j*.58)),.44+j*.138,1.986+.036*sin(j*.58)];
      tube(last,tip,.015,.01,tar,BARK,5);
      const end=add(tip,[s*(j%2?.087:-.073),.063,.027]);
      tube(tip,end,.009,.001,tar,BARK,4);
      if(j===8||j===11||j===15||j===16)driedRose(end,rnd(.05,.079));
      last=tip;
    }
  }
  lathe([0,7.21,.644],[[.089,0],[.086,.17],[.036,.22],[.086,.32],[.034,.43],[.002,.87]],8,steel,IRON);
  for(const x of [-.46,-.23,0,.23,.46]){
    const y=6.99-.83*abs(x);
    tube([x,y,.688],[x,y+.36,.688],.039,.001,tar,IRON,5);
  }
  aside(25843,roofCrescent);
}
// A split raven quill in a short glass inkwell. Keep the far corner of
// the table clear of the sightlines to the map and the inlaid clasp.
function writingSet(){
  const pot=[.045,1.56,-3.498];
  lathe(pot,[[.046,0],[.056,.016],[.052,.061],[.023,.079],[.023,.09]],8,tint(0x271520),GARNET);
  lathe(pot,[[.024,.077],[.029,.082],[.029,.094],[.017,.096],[.017,.08]],10,agedGold,BRASS);
  tube(at(pot,Y,.078),at(pot,Y,.083),.017,.017,tar,IRON,9,true);
  const point=t=>add(pot,[.155*t+.07*t*t,.083+.316*t-.072*t*t,.035*t]);
  const base=tint(0x352737),fringe=tint(0x413240);
  for(let i=0;i<16;i++){
    const a=i/16,b=(i+1)/16;
    tube(point(a),point(b),.0031-.0022*a,.0031-.0022*b,tint(0xaa8661),CLOTH,4);
    for(const d of [-1,1])if(i>=4){
      const edge=t=>add(point(t),mul([-.8*d,.58*d,.16],.002+.037*sin(PI*(t-.25)/.75)));
      const tip=lerp(point(b),edge(b),rnd(.76,1));
      const heel=lerp(point(a),edge(a),rnd(.69,1));
      const n=norm([-.15,.46*d,1]);
      face(point(a),point(b),tip,heel,n,i%4===0?fringe:base,CLOTH);
    }
  }
  // The stopper and two ink spots are close to the well.
  lathe(add(pot,[-.099,0,.009]),[[.026,0],[.025,.008],[.014,.012],[.011,.025],[0,.027]],9,agedGold,BRASS);
  for(const [x,z] of [[.015,.091],[-.004,.108]])
    lump(add(pot,[x,.001,z]),[.008,.0015,.005],base,GARNET,7,3,.15);
}
// A hunter-case watch left open on the table. The hour markers reuse the
// room clock's dial. Its own hands have stopped just short of midnight.
function pocketWatch(){
  const base=[-.433,1.56,-3.451],r=.048;
  const p=(u,v,h)=>add(base,[u,h,v]);
  lathe(base,[[.042,0],[.052,.007],[.052,.013],[.046,.019],[.043,.018],[.043,.013]],22,agedGold,BRASS);
  const cream=tint(0xeed9b0);
  for(let i=0;i<24;i++){
    const a=i*TAU/24,b=(i+1)*TAU/24;
    for(const [x,z] of [[0,0],[cos(b),sin(b)],[cos(a),sin(a)]])
      V(p(x*r,z*r,.014),Y,.75+.229*x,.25+.229*z,cream,PAPER);
  }
  for(const [a,l] of [[-.56,.036],[-.045,.023]]){
    const q=t=>p(t*sin(a),-t*cos(a),.016);
    tube(q(-.006),q(l),.0022,.0005,tar,IRON,5);
  }
  tube(p(0,0,.016),p(0,0,.019),.004,.003,agedGold,BRASS,8,true);
  // The inside of the raised lid carries a chased, eight-pointed flower.
  const normal=norm([.67,1,0]),axis=cross(normal,Z);
  const lid=at(p(-.05,0,.01),axis,-.049);
  tube(lid,at(lid,normal,.006),.047,.05,agedGold,BRASS,20,true);
  tube(at(lid,normal,.005),at(lid,normal,.007),.043,.042,tint(0x805130),BRASS,20,true);
  tube(p(-.05,-.014,.009),p(-.05,.014,.009),.006,.006,agedGold,BRASS,8,true);
  const pt=(a,d)=>at(at(at(lid,normal,.008),axis,d*cos(a)),Z,d*sin(a));
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    face(pt(a,.006),pt(a-.32,.017),pt(a,.037),pt(a+.32,.017),normal,agedGold,BRASS);
  }
  tube(p(0,-.047,.01),p(0,-.063,.01),.006,.009,agedGold,BRASS,8,true);
  // A slack chain lying in an S just clear of the cup's saucer.
  const chain=[];
  for(let i=0;i<=22;i++){
    const t=i/22;
    chain.push(p(.125*sin(PI*t*1.41),-.063+.284*t*t,.003+.007*(1-smooth(0,.3,t))));
  }
  wire(chain,.002,agedGold,BRASS,4);
  for(let i=1;i<chain.length;i+=2)
    lump(chain[i],[.0038,.003,.0038],agedGold,BRASS,5,3,0);
  const end=chain.at(-1);
  tube(at(end,X,-.018),at(end,X,.018),.003,.003,agedGold,BRASS,6,true);
}
function victorianCabin(){
  batch=solid;
  porchIron();journal();
  aside(44917,writingSet);
  aside(3481,pocketWatch);
  // Cast its shadow toward the near edge, clear of the ink on the sketch.
  chalice([-.385,1.561,-2.856]);
  // A single stem, fallen across the page edge.
  wire([[.315,1.57,-3.03],[.284,1.571,-3.21],[.18,1.573,-3.345]],.004,tint(0x344328),BARK,4);
  driedRose([.18,1.57,-3.345],.055);
  // Fluted mirror stiles and an arched brass crest. The reflective opening stays clear.
  for(const s of [-1,1]){
    const x=.25+s*.327;
    lathe([x,1.688,-5.49],[[.037,0],[.037,.064],[.018,.085],[.018,.81],[.037,.85],[.037,.918]],7,agedGold,BRASS);
    const points=[];
    for(let i=0;i<=12;i++){
      const t=i/12;
      points.push([.25+s*.327*(1-t),2.59+.152*(1-cos(t*PI/2)), -5.49]);
    }
    wire(points,.016,agedGold,BRASS,5);
    lump([x,2.63,-5.49],[.029,.053,.029],claret,GARNET,7,4,0);
    // Inlaid edging on the entry to the far side.
    const jamb=-2.3+s*.60;
    for(const dx of [-.034,.034])tube([jamb+dx,.85,-5.481],[jamb+dx,2.94,-5.481],.007,.007,agedGold,BRASS,4);
    for(const y of [1.04,2.71,2.91])box(jamb,y,-5.477,.098,.025,.019,agedGold,BRASS);
  }
  aside(41560,()=>{
    // Narrow fillets on the edges of the silver and a stepped sill below
    // it. Keep every point beyond the rectangular reflection aperture.
    for(const s of [-1,1]){
      const x=.25+s*.295;
      tube([x,1.756,-5.498],[x,2.544,-5.498],.005,.005,agedGold,BRASS,5);
      const y=2.15+s*.396;
      tube([-.045,y,-5.498],[.545,y,-5.498],.005,.005,agedGold,BRASS,5);
      const pin=.25+s*.325;
      lathe([pin,1.663,-5.49],[[.006,0],[.025,.027],[.032,.045]],7,agedGold,BRASS);
    }
    box(.25,1.7,-5.488,.76,.039,.109,mul(oak,.67));
    box(.25,1.728,-5.467,.728,.017,.091,agedGold,BRASS);
    lump([.25,1.708,-5.432],[.033,.024,.019],claret,GARNET,8,5,0);
  });
  // Brass bezel on the clock, and a garnet drop on the moving pendulum.
  const ring=[];
  for(let i=0;i<=32;i++)ring.push(add(clockFace,[.002,.127*sin(TAU*i/32),.127*cos(TAU*i/32)]));
  wire(ring,.007,agedGold,BRASS,5);
  batch=actors.pendulum.stream;
  lump(add(clockFace,[.022,-.38,0]),[.007,.025,.025],claret,GARNET,9,4,0);
  batch=solid;
}
