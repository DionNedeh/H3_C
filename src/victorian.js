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
    [.056,.214],[.055,.195]],20,agedGold,BRASS);
  tube(at(p,Y,.2),at(p,Y,.202),.057,.057,claret,GARNET,20,true);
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
  for(const y of [.004,.058])plate(.0065,y,0,.254,.008,.32,leather,CLOTH);
  plate(0,.031,0,.253,.046,.306,tint(0xcaa775),CLOTH);
  leatherSpine(q(-.119,.031,0),v,.32,.031,.017,leather,[-.128,-.097,.097,.128],.01);
  for(const s of [-1,1]){
    plate(s*.11,.063,0,.003,.002,.277,agedGold,BRASS);
    plate(0,.063,s*.14,.223,.002,.003,agedGold,BRASS);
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
      const edge=s<0?-.119:.129;
      const a=q(edge,.0645,.154*t),b=q(.077*s,.0645,.154*t),c=q(edge,.0645,.102*t);
      for(const pt of s*t<0?[a,b,c]:[a,c,b])V(pt,Y,pt[0],pt[2],agedGold,BRASS);
      // A little pressed leaf on each side of the centre plaque.
      const p=q(.074*s,.062,.052*t),m=q(.08*s,.065,.081*t),e=q(.084*s,.062,.112*t);
      face(p,at(m,u,-.007),e,at(m,u,.007),Y,agedGold,BRASS);
    }
    plate(.115,.064,0,.041,.004,.031,agedGold,BRASS);
    plate(.134,.04,0,.005,.049,.029,agedGold,BRASS);
    lump(q(.103,.068,0),[.008,.004,.008],claret,GARNET,8,4,0);
  });
  // Pressed into the pages, then folded over the projecting cover.
  // The two points of the notched tail lie on the tabletop.
  const ribbon=[[.047,.027,.147],[.048,.025,.166],[.052,.004,.192],[.06,-.0014,.214],[.07,-.0016,.237]];
  const point=(i,k)=>{
    const [x,y,z]=ribbon[i],notch=i===ribbon.length-1&&!k;
    return q(x+.009*k,y+(k?0:.0013),z-(notch?.009:0));
  };
  for(let i=1;i<ribbon.length;i++)for(const k of [-1,1]){
    const a=point(i-1,0),b=point(i-1,k),c=point(i,k),d=point(i,0);
    face(a,b,c,d,norm(cross(sub(d,a),mul(sub(b,a),k))),mul(claret,k<0?.78:1.21),CLOTH,.009,.025);
  }
  skip(2);
}
// A rose of folded petals in three staggered whorls.
function driedRose(p,r,up=1){
  for(let j=0;j<3;j++)for(let k=0;k<6;k++){
    const a=k*PI/3+j*.64,reach=r*(1-.31*j);
    const petal=(s,t)=>at(at(p,dir(a+s*(.34+.32*t)),reach*(.15+.85*t)),Y,up*r*(.86*t+.18*j-.17*abs(s)));
    const col=mul(claret,rnd(.73,1.6));
    // Tilt both folded halves into the cup. The high outer lip faces
    // inward even when the flower hangs upside down in the loft.
    for(const s of [-1,1]){
      const A=petal(0,0),B=petal(s,0),C=petal(s,1),D=petal(0,1);
      const n=norm(cross(sub(C,A),sub(D,B)));
      face(A,B,C,D,n[1]*up<0?mul(n,-1):n,col,CLOTH);
    }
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
      for(const y of [1.76,1.825,2.39])box(a,y,1.837,.172,.022,.194,mul(agedGold,.42),BRASS);
    }
    // A climbing cane trained around the outer post, still bearing a few blooms.
    let last=[s*3.46,ground(s*3.46,2.11)-.063,2.11];
    for(let j=0;j<21;j++){
      const z=1.986+.036*sin(j*.58)+.107*(1-smooth(3,5,j));
      const tip=[s*(3.46+.128*cos(j*.58)),.44+j*.138,z];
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
      const rise=.106*t+.042*(1-cos(t*PI));
      points.push([.25+s*.327*(1-t),2.59+rise,-5.49]);
    }
    roomPipe(points,.016,agedGold,BRASS,5);
    skip(24); // twelve lengths of wire
    lump([x,2.63,-5.49],[.029,.053,.029],claret,GARNET,7,4,0);
    // Inlaid edging on the entry to the far side.
    const jamb=s<0?-2.914:-1.7,pitch=s<0?.027:.034;
    for(const d of [-1,1])tube([jamb+d*pitch,.85,-5.483],[jamb+d*pitch,2.94,-5.483],.007,.007,agedGold,BRASS,4);
    for(const y of [1.04,2.71,2.91])box(jamb,y,-5.477,s<0?.08:.098,.025,.019,agedGold,BRASS);
  }
  aside(41561,()=>{
    // Back the votive in ebonised timber. The crest rises past the
    // outermost lashes before turning in toward the central finial.
    box(.25,2.601,-5.517,.644,.029,.052,mul(oak,.36));
    const crest=tint(0x381d1b);
    for(let i=0;i<16;i++){
      const edge=(j,z)=>{
        const t=1-abs(j-8)/8;
        return [.25+(j-8)*.04,2.59+.103*t+.039*(1-cos(t*PI)),z];
      };
      const a=edge(i,-5.503),b=edge(i+1,-5.503);
      face([a[0],2.577,a[2]],[b[0],2.577,b[2]],b,a,Z,crest,WOOD);
      face(a,b,edge(i+1,-5.557),edge(i,-5.557),norm(cross(sub(b,a),mul(Z,-1))),crest,WOOD);
    }
    tube([.25,2.671,-5.515],[.25,2.671,-5.482],.046,.04,steel,IRON,12);
    tube([.25,2.774,-5.502],[.25,2.774,-5.461],.02,.012,agedGold,BRASS,7,true);
    for(const d of [-1,1]){
      const x=.25+d*.118;
      tube([x,2.601,-5.513],[x,2.667,-5.487],.009,.006,agedGold,BRASS,5);
      tube([x,2.664,-5.492],[x,2.673,-5.478],.011,.008,agedGold,BRASS,6,true);
    }
  });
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
  // One turned bezel, with a dark inside lip and radial shoulders.
  // Shared ring vertices leave no cracks between the segments at a slant.
  const profile=[[.121,-.002],[.121,.004],[.126,.009],[.134,.006],[.139,-.003]];
  const edge=(i,j)=>{
    const t=TAU*i/36,[r,d]=profile[j];
    return add(clockFace,[d,r*cos(t),-r*sin(t)]);
  };
  for(let i=0;i<36;i++)for(let j=1;j<profile.length;j++){
    const a=edge(i,j-1),b=edge(i,j),c=edge(i+1,j);
    face(a,b,c,edge(i+1,j-1),norm(cross(sub(c,b),sub(b,a))),j===1?steel:agedGold,BRASS);
  }
  skip(64); // the original 32 wire segments
  batch=actors.pendulum.stream;
  const pin=x=>add(pendulumPivot,[x,-.38,0]);
  tube(pin(.012),pin(.019),.026,.021,claret,GARNET,12,true);
  tube(pin(.019),pin(.024),.018,.013,agedGold,BRASS,12,true);
  skip(24); // keep the draws of the replaced stone
  batch=solid;
  aside(76121,porchScreen);
  aside(76122,entranceCarving);
  aside(76123,sashJewels);
  aside(76124,porchMat);
}

// Brass and dark-painted iron in the mouths of the two galleries. The
// framing follows the knee braces. Keep the open centre of each scroll,
// the roost at the back of the beam and the watcher's face in silhouette.
function porchScreen(){
  const paint=tint(0x57262a),brass=tint(0xbb8c4e),metal=tint(0x504637);
  for(const side of [-1,1]){
    for(const k of [1.115,3.458]){
      const x=k*side,inwards=side*(k>3?-1:1);
      const p=(w,y,z)=>[x+inwards*w,y,z];
      // The sloping section is a single flat pierced spandrel, set back
      // from the iron volute. Reveal the thickness along its bottom edge.
      const lip=i=>{
        const t=i/9;
        return [.068+.672*(1-cos(PI*.5*t)),2.386+.687*sin(t*PI*.5)];
      };
      for(let i=0;i<9;i++){
        const [a,b]=lip(i),[c,d]=lip(i+1);
        const A=p(a,b,1.924),B=p(c,d,1.924),C=p(c,d,1.875),D=p(a,b,1.875);
        for(const [s,z] of [[1,1.924],[-1,1.875]]){
          face(p(a,b,z),p(c,d,z),p(c,3.079,z),p(a,3.079,z),
            mul(Z,s),paint,WOOD,.122,.48,i*.122,1.49);
        }
        const across=norm(mul(cross(sub(B,A),Z),inwards));
        face(A,B,C,D,across,brass,BRASS,.13,.049);
      }
      // The return carries a line of carved, gilt leaves above the brass
      // bands. Change the direction of the centre leaf on each panel.
      box(x,2.11,1.93,.124,.526,.026,paint);
      for(const w of [-.067,.067]){
        beam(p(w,1.842,1.933),p(w,2.385,1.933),.013,.022,metal,IRON);
      }
      for(const [a,b] of [[1.858,2.045],[2.207,2.041],[2.217,2.358]]){
        carvedLeaf(p(0,a,1.942),p(0,b,1.942),[.048,0,0],.019,Z,brass);
      }
      // The line continues below the handrail in a recessed panel.
      if(k<2){
        box(x,1.236,1.929,.101,.572,.022,tar);
        carvedLeaf(p(0,1.015,1.938),p(0,1.504,1.938),[.036,0,0],.026,Z,mul(brass,.42));
      }
      // On the side facing the door, stop the moulding where the rail
      // socket and the return of the support both meet the post.
      const flank=k<2?-side:side;
      // The spider's toes reach 65 mm to either side of its run on
      // this face. Keep both beads at the edges of the post.
      for(const z of [1.759,1.916]){
        const r=y=>[x+flank*.079,y,z];
        tube(r(1.823),r(2.389),.009,.009,mul(brass,.34),BRASS,5);
      }
    }
    // Small spears rising from a run of open iron diamonds.
    // Two empty sockets tell where the missing pair of spindles stood.
    const rail=(x,y,z=1.862)=>[side*x,y,z];
    beam(rail(1.189,1.604,1.89),rail(3.388,1.604,1.89),.021,.032,brass,BRASS);
    for(let i=0;i<10;i++){
      const x=1.293+.196*(i+.5);
      if(side<0&&i>=1&&i<=3){
        if(i>1){
          const start=rail(x-.098,1.006,1.836);
          tube(at(start,Y,-.006),at(start,Y,.008),.037,.033,tar,IRON,6,true);
          tube(start,at(start,Y,i===3?.087:.042),.023,.014,oak,WOOD,5,true);
        }
        continue;
      }
      // Short limbs butt into the rails and share their shoulders with
      // the next bay. Four-sided stock keeps the narrow reflections.
      const joint=rail(x,1.254);
      for(const s of [-1,1]){
        const foot=rail(x+.094*s,1.103),head=rail(x+.094*s,1.397);
        tube(foot,joint,.012,.014,metal,IRON,4);
        tube(joint,head,.014,.012,metal,IRON,4);
      }
      carvedLeaf(rail(x,1.209,1.87),rail(x,1.309,1.87),[.029,0,0],.014,Z,brass);
    }
    // Cast bracket around the rail end. Its back plate is mortised
    // into the long apron and a brass tongue returns onto the top.
    for(const x of [1.261,3.32]){
      box(x*side,1.642,1.912,.068,.139,.023,steel,IRON);
      box(x*side,1.705,1.835,.071,.01,.173,steel,IRON);
      tube(rail(x,1.651,1.922),rail(x,1.651,1.937),.017,.012,brass,BRASS,6,true);
    }
  }
}

// The clapboards step forward beneath the arch. Seat a carved mounting
// block in them, bringing the entire sign out past even the gilt lip
// (z=.219). The points of all five almond-shaped rims meet cleanly.
function doorMedallion(){
  const walnut=tint(0x48231e),bronze=tint(0x7f4226),gilt=tint(0xeec579);
  const p=(x,y,z)=>[x,3.404+y,z],steps=32;
  // The flat tops and pointed ends use the same parameter on each
  // course. Joining whole rings gives the rolled edges a closed return
  // even when looking almost straight along the wall.
  const course=(w,h,z,round)=>Array.from({length:steps},(_,j)=>{
    const f=j*2/steps,x=round?cos(f*PI):abs(1-f)*2-1;
    return p(x*w,h*(round?sin(f*PI):(f<1?1:-1)*(1-x*x)),z);
  });
  let row=course(.372,.154,.025);
  const band=(w,h,z,c,mat,round=false)=>{
    const next=course(w,h,z,round);
    for(let i=0;i<steps;i++){
      const k=(i+1)%steps,a=row[i],b=row[k],d=next[i],e=next[k];
      const n=norm(cross(sub(b,a),sub(d,a)));
      face(a,b,e,d,n,Array.isArray(c[0])?c[i%c.length]:c,mat,hypot(...sub(b,a)),hypot(...sub(d,a)));
    }
    row=next;
  };
  band(.372,.154,.171,walnut,WOOD);
  band(.352,.145,.207,bronze,BRASS);
  band(.344,.143,.222,tar,IRON);
  band(.325,.131,.236,gilt,BRASS);
  band(.311,.122,.226,agedGold,BRASS);
  // Ivory nacre around the iris, slightly dished against the lid.
  band(.113,.113,.231,tint(0xd7af79),GARNET,true);
  band(.107,.107,.239,bronze,BRASS,true);
  band(.097,.097,.242,gilt,BRASS,true);
  band(.09,.09,.241,tar,IRON,true);
  // Radial cloisonné: garnet over a very thin ring of blue enamel.
  band(.059,.059,.25,[[.26,.021,.023],[.57,.057,.049],[.35,.028,.046],[.62,.087,.033]],GLOW,true);
  band(.049,.049,.252,[.057,.22,.218],GLOW,true);
  votiveLens(p(0,0,.25),[.051,.051,.018],tint(0x140f1a),GARNET,16,6);
  votiveLens(p(-.019,.022,.265),[.009,.009,.004],[1.44,.87,.57],GLOW,8,4);
  // The drops hang from the rim itself, clear of the lintel moulding.
  for(let j=-2;j<=2;j++){
    const x=j*.108,u=x/.325,h=.131*(1-u*u),drop=.055-.012*abs(j);
    const foot=p(x,-h-drop,.235);
    tube(p(x,-h,.232),foot,.004,.003,gilt,BRASS,5);
    carvedLeaf(at(foot,Y,.004),at(foot,Y,-.027),mul(X,.012),.008,Z,gilt);
    tube(p(x,h,.231),p(x*1.07,h+drop,.228),.011,0,gilt,BRASS,6);
  }
}

// A carved canopy for the sign and a pair of narrow pilasters
// on the boards either side of the front door.
function entranceCarving(){
  const leaf=tint(0xbb914f),bronze=tint(0x946440),burl=tint(0x5b2c21);
  const paint=tint(0x491b24);
  box(0,3.169,.144,1.512,.061,.043,burl);
  moulding([-.803,3.128,.152],[.803,3.128,.152],[[0,-.02],[.032,-.02],[.036,-.009],[.049,.001],[.053,.013],[0,.015]],mul(oak,.5));
  box(0,3.146,.199,1.604,.006,.009,mul(leaf,.6),BRASS);
  // Stop the gilding before the pendant beneath the centre of the sign.
  for(const d of [-1,1]){
    const p=(x,y,z=.167)=>[d*x,y,z];
    box(.498*d,3.23,.164,.561,.052,.071,paint);
    for(let j=0;j<5;j++){
      const x=.275+.111*j;
      carvedLeaf(p(x-.049,3.229,.198),p(x+.049,3.229,.198),
        [0,.021,0],.008,Z,leaf);
    }
    // Cut a curved, rising cornice out of the blank above the lintel.
    const top=i=>{
      const t=i/10;
      return [.787*t,3.627-.304*t*t*(3-2*t)+.031*sin(PI*t*2)];
    };
    // Cornice and gilt lip are swept along the curve in one piece each, so the grain bends too.
    const sweep=(y0,y1,z0,z1,col,m)=>{
      const s0=rnd(0,8);
      let run=0;
      for(let j=0;j<16;j++){
        const [u,y]=top(j/1.6),[v,h]=top((j+1)/1.6),l=hypot(v-u,h-y),n=norm([d*(y-h),v-u,0]);
        const a=(q,z)=>[d*u,y+q,z],b=(q,z)=>[d*v,h+q,z];
        face(a(y0,z1),b(y0,z1),b(y1,z1),a(y1,z1),Z,col,m,l,y1-y0,s0+run,0);
        face(a(y1,z1),b(y1,z1),b(y1,z0),a(y1,z0),n,mul(col,1.15),m,l,z1-z0,s0+run,.1);
        face(a(y0,z1),b(y0,z1),b(y0,z0),a(y0,z0),mul(n,-1),mul(col,.7),m,l,z1-z0,s0+run,.4);
        run+=l;
      }
      face([d*.787,3.323+y0,z0],[d*.787,3.323+y0,z1],[d*.787,3.323+y1,z1],[d*.787,3.323+y1,z0],mul(X,d),mul(col,.8),m,z1-z0,y1-y0,s0);
    };
    sweep(-.027,.027,.05,.2,burl,WOOD);
    sweep(.004,.021,.19,.2085,mul(burl,1.6),WOOD);
    sweep(.021,.032,.18,.2165,mul(leaf,.8),BRASS);
    // Small fans in the two corners are set back under the cornice.
    for(let j=0;j<4;j++){
      const a=.47*j;
      carvedLeaf(p(.659,3.266,.135),p(.659-.236*cos(a),3.266+.089*sin(a),.135),
        [d*.019*sin(a),.013*cos(a),0],.012,Z,j%2?bronze:leaf);
    }
    const pilaster=.798;
    post(d*pilaster,1.999,.07,.123,2.39,.131,burl);
    const foot=[d*pilaster,0,.083],wide=.0615,deep=.0655,line=mul(bronze,.6);
    moulded(foot,wide,deep,[[.021,.822],[.021,1.03],[.015,1.05],[.005,1.062],[.005,1.076],[0,1.09]],dark,WOOD,{lid:false});
    moulded(foot,wide,deep,[[0,2.782],[.009,2.79],[.009,2.806],[.002,2.815],[.0135,2.834],[.0135,3.018],[.02,3.032],[.033,3.044],[.038,3.054],[.038,3.078]],burl);
    for(const [y,off] of [[1.069,.005],[2.798,.009],[3.028,.0165]])
      moulded(foot,wide,deep,[[off-.003,y-.007],[off+.003,y-.004],[off+.003,y+.004],[off-.003,y+.007]],line,BRASS,{lid:false});
    for(const s of [-1,1]){
      const x=pilaster+s*.045;
      tube(p(x,1.11,.135),p(x,2.801,.135),.012,.012,oak,WOOD,6);
      // Rolled acanthus leaves split back from the top of the fluting.
      const from=p(pilaster+.012*s,2.823,.165);
      const to=p(pilaster+.06*s,2.976,.165);
      carvedLeaf(from,to,[.019,0,0],.014,Z,mul(leaf,.55));
      carvedLeaf(p(pilaster+.02*s,2.826,.164),p(pilaster+.052*s,2.886,.164),[.012,0,0],.01,Z,mul(leaf,.4));
    }
    carvedLeaf(p(pilaster,2.828,.166),p(pilaster,3.012,.166),[.021,0,0],.018,Z,mul(leaf,.7));
    for(const [a,b] of [[1.124,1.356],[1.777,1.356],[1.819,2.329],[2.774,2.329]]){
      carvedLeaf(p(pilaster,a,.134),p(pilaster,b,.134),[.021,0,0],.01,Z,mul(bronze,.55));
    }
    // Cast a small shadow under the hinges on the two deep reveals.
    for(const y of [1.212,2.654]){
      box(.658*d,y,.139,.109,.094,.023,steel,IRON);
      tube(p(.659,y,.15),p(.659,y,.168),.031,.021,leaf,BRASS,7,true);
    }
  }
  // Give the open leaf the same gilt moulding. Everything on it is in
  // leaf space so a closing or reopening door carries all the fittings.
  const u=norm([-.72,0,-.699]),n=cross(Y,u);
  const hinge=doorAxis(doorRest);
  const p=(w,y,f)=>at(at(at(hinge,u,w),Y,y),n,f);
  batch=actors.door.stream;
  for(const d of [-1,1]){
    const x=.554+.342*d;
    beam(p(x,.237,.044),p(x,.962,.044),.038,.031,burl);
    for(const y of [.248,.948])beam(p(.554,y,.044),p(x,y,.044),.024,.03,burl);
    // Brass fan behind the old ring, from the shoulders to the point.
    for(let i=0;i<4;i++){
      const a=.32+i*.31;
      const tip=p(.554+d*.287*sin(a),1.706+.324*cos(a),.037);
      const span=add(mul(u,.036*cos(a)),mul(Y,-d*.034*sin(a)));
      carvedLeaf(p(.554,1.695,.037),tip,span,.013,n,i%2?bronze:leaf);
    }
    for(const y of [.306,.723]){
      const foot=p(.554+.123*d,y,.033),end=p(.554+.275*d,y+.163,.033);
      carvedLeaf(foot,end,add(mul(u,.021),mul(Y,-.029*d)),.014,n,bronze);
    }
  }
  carvedLeaf(p(.554,.286,.033),p(.554,.91,.033),mul(u,.13),.017,n,burl,WOOD);
  carvedLeaf(p(.554,.394,.047),p(.554,.791,.047),mul(u,.058),.018,n,leaf);
  // The lantern hangs outside the sill and its light ends there, so what the porch boards
  // throw back up onto the leaf is painted on: most on the free edge, less by the hinge.
  const a=batch.merged();
  for(let i=0;i<a.length;i+=12){
    if(a[i+3]*n[0]+a[i+5]*n[2]<.2)continue;
    const w=(a[i]-hinge[0])*u[0]+(a[i+2]-hinge[2])*u[2],k=1.25+smooth(.08,.55,w)*(a[i+11]===WOOD?1.4:1.25);
    for(let j=8;j<11;j++)a[i+j]*=k;
  }
  batch.parts=[a];
  batch=solid;
}

// Jewel-coloured fanlights above the front windows. Only the small panes
// ABOVE the meeting rail carry colour. Narrow amber shoulders in the
// side window repeat the same design over the woodpile.
function sashJewels(){
  const garnet=tint(0xae162e),lapis=tint(0x19474b),lead=tint(0x47413f);
  for(const id of [1,2,4]){
    const {p,w,h,side}=windows[id],right=side?mul(Z,-1):X,out=side?X:Z;
    const mid=(h*(side?.247:.326)+h/2-.04)/2;
    const height=h/2-.04-mid;
    const q=(u,v,d=.041)=>at(at(at(p,right,u),Y,mid+v),out,d);
    const gem=(x,a,b,color)=>{
      const A=q(x,-b),B=q(x+a,0),C=q(x,b),D=q(x-a,0);
      face(A,B,C,D,out,color,GARNET,a,b);
      // A cushion-cut centre and the gilded tips of the two leaves.
      carvedLeaf(q(x,-b*.77,.042),q(x,b*.77,.042),mul(right,a*.67),
        .014,out,mul(color,1.58),GARNET);
      tube(q(x,0,.046),q(x,0,color===lapis?.064:.062),.023,.016,agedGold,BRASS,7,true);
    };
    // The edge of each pane fits inside its own lead channel. The side
    // window has no central diamond, so the two lights need their own ties.
    if(!side)gem(0,.158,height,garnet);
    for(const d of [-1,1]){
      const x=d*w*(side?.13:.231),wedge=side?.111:.129;
      gem(x,wedge,height,side?garnet:lapis);
      for(const s of [-1,1]){
        const foot=q(x+wedge*s,0,.044);
        for(const sign of [-1,1]){
          const tip=q(x,sign*height,.044);
          tube(foot,tip,.009,.009,lead,IRON,4);
        }
      }
      // Trace the ogee in warm metal across the shoulders of the
      // larger panes. The watcher can still tilt within its clear bay.
      if(side){
        for(const s of [-1,1])
          tube(q(x+s*wedge,0,.045),q(s===d?d*.25*w:0,0,.045),.009,.009,lead,IRON,5);
      }else{
        // Rise over the cut face of the lapis, then tuck both
        // strips under the boss. A straight wire sank into the glass.
        roomPipe([q(x,-height,.047),q(x,-height*.135,.0585),q(x,0,.056),
          q(x,height*.165,.056),q(x,height,.047)],.005,agedGold,BRASS,5);
        skip(2);
      }
    }
  }
}

// Braided coir on the landing. The mat ends well clear of the threshold,
// with a frayed corner where it has gradually worn through to the planks.
function porchMat(){
  const p=(x,z,h=0)=>[x,.806+h,z];
  const mesh=tint(0x5a2824),fiber=tint(0xaa804d),cord=tint(0x895632);
  // One upper sheet and four hems. A second full-size top less than a
  // millimetre below the weave could break through at shallow angles.
  const rim=[p(-.617,.256),p(.617,.256),p(.617,1.062),p(-.617,1.062)];
  face(...rim,Y,mesh,BROCADE);
  skip(2);
  for(let i=0;i<4;i++){
    const a=rim[i],b=rim[(i+1)%4];
    face(a,b,at(b,Y,-.034),at(a,Y,-.034),norm(cross(Y,sub(b,a))),tar,CLOTH);
  }
  // Braided border with alternating knots and a worn centre lozenge.
  // The frayed ends meet the binding and fold down over the edge.
  const strip=(x,z,w,l,c)=>face(p(x,z,.0011),p(x+w,z,.0011),
    p(x+w,z+l,.0011),p(x,z+l,.0011),Y,c,CLOTH);
  for(const d of [-1,1]){
    for(const [f,w,c] of [[.018,.018,cord],[.041,.006,fiber],[.093,.006,cord]]){
      strip(-.617+f,.659+d*(.403-f),1.234-2*f,-d*w,c);
      strip(d*(.617-f),.256+f+w,-d*w,.806-2*(f+w),c);
    }
    const knot=(x,z,r,t,c)=>{
      const q=(u,v)=>p(x+r*u,z+t*v,.0012);
      face(q(-1,0),q(0,1),q(1,0),q(0,-1),Y,c,CLOTH);
    };
    for(let j=-8;j<=8;j++)knot(.061*j,.659+.333*d,.026,.015,j%2?fiber:cord);
    for(let j=-5;j<=5;j++)knot(.547*d,.659+.059*j,.015,.023,j%2?cord:fiber);
    for(let j=1;j<=5;j++){
      for(const sign of [-1,1]){
        const q=(t,r)=>p(.263*r*d*t,.659+sign*r*.163*(1-t),.0016);
        const a=(j-1)/5,b=j/5;
        face(q(a,1),q(b,1),q(b,.9),q(a,.9),Y,j%2?cord:fiber,CLOTH);
      }
    }
    knot(.32*d,.659,.061,.026,cord);
    if(d>0)knot(0,.659,.138,.067,cord);
  }
  for(const d of [-1,1]){
    for(let i=0;i<36;i++){
      const z=.27+i*.022;
      if(d>0&&i>22&&i<32&&rnd()<.68)continue;
      const length=rnd(.015,.041),dz=rnd(-.005,.005);
      const tuft=(f,w)=>[d*(.615+length*f),.806-.014*f,z+dz*f+w*(.009-.004*f)];
      face(tuft(0,-1),tuft(0,1),tuft(1,1),tuft(1,-1),Y,mul(fiber,rnd(.45,.8)),CLOTH);
    }
  }
}
