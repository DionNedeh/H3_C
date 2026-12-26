'use strict';
// At the edge of the village a letter has been left on the seat,
// within arm's reach of the post. Coordinates use the same roadside
// frame as the hearse further up the lane.
function deadLetters(ground,base,light){
  const iron=tint(0x353138),oak=tint(0x5f4236),gold=tint(0xc29457);
  const red=tint(0x822331),black=tint(0x15111c),paper=tint(0xe7d4a8);
  base(0,0,2.24,.714,1.19);
  const foot=max(ground(-1,0),ground(1,0)),seat=foot+.495;
  // An unbroken level seat, with individually cast shoes set in the bank.
  for(let i=0;i<5;i++)box(0,seat-.022,(i-2)*.108,2.206,.044,.098,mul(oak,rnd(.84,1.15)));
  for(const s of [-1,1]){
    const x=s*.982;
    for(const k of [-1,1]){
      const z=k*.259,p=[x,ground(x,z),z],h=seat-p[1];
      lathe(p,[[.074,-.132],[.088,.039],[.047,.076],[.028,h-.19],[.065,h-.118],[.026,h-.082]],7,iron);
      tube(at(p,Y,h-.13),at(p,Y,h-.103),.071,.057,gold,BRASS,7);
      for(const j of [0,1])tube([x,seat-.24,z],[x-.188*s,seat-.028,z*(j?.145:.795)],.021,.016,iron,IRON,5);
    }
    box(x,seat-.073,0,.075,.063,.643,iron,IRON);
    for(let i=-2;i<=2;i++)tube([x,seat-.011,i*.108],[x,seat+.005,i*.108],.013,.013,gold,BRASS,6,true);
    const joint=[x,seat+.294,-.315];
    tube([x,seat-.079,-.286],[x,seat+.676,-.394],.041,.031,iron,IRON,7);
    lump([x,seat+.681,-.394],[.054,.078,.054],gold,BRASS,8,4,0);
    const arm=[joint,[x,seat+.253,-.178],[x,seat+.218,.188]];
    for(let i=0;i<=12;i++){
      const t=i/12,a=t*PI*1.63,r=.102-.056*t;
      arm.push([x,seat+.116+r*cos(a),.196+r*sin(a)]);
    }
    wire(arm,.022,iron,IRON,6);
    tube([x,seat-.038,.116],[x,seat+.22,.128],.024,.019,iron,IRON,6);
    // Run the wooden grip along the crown of the scroll. A single
    // straight rod cut through the elbow and left two exposed ends.
    tube(arm[1],arm[2],.034,.03,oak,WOOD,7,true);
    aside(farSeed('bench/grip'+s),()=>{
      for(const k of [.017,.917])tube(lerp(arm[1],arm[2],k),lerp(arm[1],arm[2],k+.063),.037,.035,gold,BRASS,7,true);
      beam([x,seat-.176,-.244],[x,seat-.176,.244],.048,.041,iron,IRON);
      for(const z of [-.237,.237]){
        const p=[x,seat-.216,z];
        tube(p,at(p,X,s*.049),.024,.019,gold,BRASS,6,true);
      }
    });
  }
  box(0,seat+.104,-.293,2.192,.106,.05,oak);
  // Pierced fan back. Keep the crown and all eleven ribs on one curve.
  const crest=x=>[x,seat+.461+.149*cos(PI*x*.8),-.352-.021*cos(PI*x*.8)];
  for(let i=-8;i<8;i++){
    const a=crest(i*.124),b=crest((i+1)*.124);
    beam(a,b,.054,.078,iron,IRON);
    tube(at(a,Y,.031),at(b,Y,.031),.013,.013,gold,BRASS,5);
  }
  for(let i=-5;i<=5;i++){
    const a=[i*.077,seat+.132,-.299],b=crest(i*.174);
    tube(a,b,.021,.012,iron,IRON,5);
    tube(lerp(a,b,.67),lerp(a,b,.742),.028,.028,gold,BRASS,6,true);
  }
  const W={o:[0,seat+.328,-.311],u:X,n:Z};
  villagePlate(W,[[.213,0],[.083,.098],[-.083,.098],[-.213,0],[-.083,-.098],[.083,-.098]],.035,-.043,iron,IRON);
  for(const s of [-1,1]){
    const eye=[];
    for(let i=0;i<=10;i++)eye.push(villageAt(W,.17*cos(i*PI*.1),s*.064*sin(i*PI*.1),.042));
    farMoulding(eye,.008,gold,BRASS,5);
  }
  tube(villageAt(W,0,0,.036),villageAt(W,0,0,.053),.051,.047,gold,BRASS,12,true);
  lump(villageAt(W,0,0,.054),[.023,.043,.014],red,GARNET,8,4,0);
  // A folded parasol, ten scalloped gores gathered under a brass band.
  // The first and last folds rest on the seat. The crook has room
  // to clear the timber and the sealed letter beside it.
  const shaft=(x,y=0,z=0)=>[x-.113,seat+.078+.096*x+y,.039+x*.121+z];
  tube(shaft(-.662),shaft(.471),.012,.017,gold,BRASS,7,true);
  const hook=[shaft(.46)];
  for(let k=0;k<=14;k++){
    const a=PI*k/14;
    hook.push(shaft(.472+.083*sin(a),.083*(cos(a)-1)*.424,.083*(cos(a)-1)*.896));
  }
  wire(hook,.017,oak,WOOD,7);
  lump(hook.at(-1),[.02,.021,.021],gold,BRASS,7,4,0);
  const fold=(i,j)=>{
    const a=i*PI*.1,r=[.015,.063,.043,.105][j]*(i%2?.72:1);
    return shaft([-.572,-.147,.074,.323-.024*(i%2)][j],r*cos(a),r*sin(a));
  };
  for(let i=0;i<20;i++)for(let j=0;j<3;j++){
    const a=fold(i,j),b=fold(i+1,j),c=fold(i+1,j+1),d=fold(i,j+1);
    const n=norm(cross(sub(b,a),sub(d,a)));
    face(a,b,c,d,n,i%2?black:tint(0x43203c),BROCADE,.062,.35);
    if(j===2)tube(c,d,.006,.006,gold,BRASS,4);
  }
  tube(shaft(.044),shaft(.094),.048,.051,gold,BRASS,9);
  aside(farSeed('bench/parasol'),()=>{
    tube(shaft(-.664),shaft(-.596),.014,.019,iron,IRON,7,true);
    for(let i=0;i<20;i+=2){
      const rim=fold(i,3);
      wire([rim,at(rim,X,-.026),lerp(rim,fold(i,2),.308)],.003,iron,IRON,4);
    }
    for(const x of [.031,.096])tube(shaft(x),shaft(x+.007),.051,.052,iron,IRON,9);
  });
  // Cream paper, two visible folds meeting the wax seal.
  villageIn(villageFrame(.704,-.033,seat,.286),()=>{
    box(0,.006,0,.241,.009,.16,paper,CLOTH);
    for(const s of [-1,1])tube([s*.119,.011,-.078],[0,.011,.016],.002,.002,oak,CLOTH,3);
    lathe([0,.011,.018],[[.021,0],[.023,.006],[.018,.011],[0,.011]],9,red,GARNET);
    aside(farSeed('bench/seal'),()=>{
      for(const s of [-1,1]){
        tube([s*.114,.011,.074],[s*.059,.011,-.026],.0016,.001,oak,CLOTH,3);
        wire([[-.014,.0226,.018],[0,.0226,.018+s*.007],[.014,.0226,.018]],.0017,oak,BRASS,4);
      }
    });
  });
  // Fluted pillar box with a rain hood above the letter slot.
  const x=-1.708,z=.057,y=ground(x,z);
  base(x,z,.604,.604,1.74);
  lathe([x,y,z],[[.309,-.21],[.314,.15],[.267,.207],[.236,.274],[.221,1.39],
    [.311,1.418],[.291,1.472],[.137,1.537],[.053,1.626],[0,1.677]],12,red);
  for(const [h,r] of [[.18,.307],[.297,.25],[1.336,.239],[1.448,.321]]){
    // Stepped cast lips turn back to the taper of the pillar.
    lathe([x,y+h,z],[[r-.038,0],[r,.004],[r-.006,.025],[r-.043,.028]],12,gold,BRASS);
    skip(2);
  }
  for(let i=0;i<12;i++){
    const d=dir(TAU*i/12);
    tube(at([x,y+.307,z],d,.232),at([x,y+.649,z],d,.226),.017,.012,iron,IRON,5);
  }
  box(x,y+1.154,z+.23,.372,.128,.108,iron,IRON);
  box(x,y+1.146,z+.288,.315,.068,.014,black,CHAR);
  box(x,y+1.222,z+.23,.397,.029,.213,gold,BRASS);
  box(x,y+.882,z+.215,.188,.249,.045,gold,BRASS);
  box(x,y+.887,z+.242,.149,.206,.014,paper,CLOTH);
  for(let i=0;i<5;i++)box(x,y+.948-i*.033,z+.252,i%2?.117:.078,.009,.007,iron,IRON);
  aside(farSeed('bench/post'),()=>{
    // Recess the mouth between two cast cheeks and key the small
    // collection door to the fluted shaft with two strap hinges.
    for(const s of [-1,1]){
      box(x+.174*s,y+1.149,z+.293,.03,.112,.025,iron,IRON);
      tube([x+.171*s,y+1.148,z+.3],[x+.171*s,y+1.148,z+.316],.013,.009,gold,BRASS,6,true);
      box(x,y+1.146+s*.044,z+.298,.337,.016,.012,gold,BRASS);
    }
    const W={o:[x,y+.875,z+.184],u:X,n:Z};
    villagePlate(W,[[.133,.157],[.09,.198],[-.093,.198],[-.134,.157],
      [-.133,-.15],[.133,-.15]],.045,-.056,mul(red,.55),IRON);
    for(const h of [.77,1.009]){
      const p=[x-.131,y+h,z+.221];
      tube(at(p,Y,-.031),at(p,Y,.032),.019,.019,iron,IRON,6,true);
    }
    tube([x+.116,y+.909,z+.219],[x+.116,y+.909,z+.243],.016,.015,gold,BRASS,7,true);
    lathe([x,y+1.555,z],[[.111,-.023],[.135,0],[.058,.083],[.075,.113],[.035,.157],[0,.175]],9,iron,IRON);
  });
  // A squat glass lantern on a stone pier at the other end of the seat.
  const g=ground(1.488,0),p=[1.488,g,0];
  base(p[0],0,.604,.604,1.41);
  box(p[0],g+.227,0,.44,.823,.44,tint(0x6c6560),ROCK);
  box(p[0],g+.681,0,.528,.112,.531,tint(0xa69d93),ROCK);
  lathe(p,[[.184,.729],[.193,.821],[.131,.865],[.149,.901]],8,iron);
  lathe(p,[[.136,.887],[.169,1.187],[0,1.204]],8,[1.34,.641,.243],LAMP);
  lathe(p,[[.127,1.175],[.194,1.184],[.204,1.216],[.052,1.359],[.032,1.412],[0,1.453]],8,iron);
  for(let i=0;i<8;i++){
    const d=dir(i*PI/4);
    tube(at(at(p,Y,.86),d,.142),at(at(p,Y,1.192),d,.176),.014,.014,iron,IRON,5);
  }
  light(p[0],g+1.031,.07,[2.93,1.449,.58],5.43);
}

// In the shelter the ink has bled away to strokes. The enamel line
// and the four station pins are still bright, like the winged wheel.
function porterBoard(iron,brass,paper){
  const red=tint(0x732536),ink=lerp(iron,paper,.13);
  const dash=(x,y,w,h,col=ink)=>box(x,y,w>h?-.687:-.688,w,h,.006,col,CLOTH);
  for(const s of [-1,1]){
    dash(.536*s,1.629,.006,.974);
    dash(0,1.629+.49*s,1.077,.006);
    for(const y of [1.172,2.087]){
      const pin=[.502*s,y,-.689];
      tube(pin,at(pin,Z,.011),.013,.011,brass,BRASS,7,true);
    }
    for(let j=0;j<3;j++)dash((.141-j*.013)*s,2.051-.016*j,.14-j*.032,.01,red);
  }
  dash(-.011,1.592,.005,.826,red);
  dash(0,2.002,.521,.004);
  const hub=[0,2.051,-.682];
  tube(at(hub,Z,-.011),hub,.046,.046,iron,IRON,12,true);
  tube(hub,at(hub,Z,.005),.039,.039,brass,BRASS,12,true);
  for(let i=0;i<8;i++){
    const a=i*TAU/8,q=add(hub,[.026*cos(a),.026*sin(a),.003]);
    tube(q,at(q,Z,.005),.008,.008,iron,IRON,5,true);
  }
  tube(hub,at(hub,Z,.011),.015,.011,iron,IRON,8,true);

  // Fine rules and columns of faded marks on the left, keeping
  // the old twelve rows without adding any readable place names.
  for(let j=0;j<12;j++){
    const y=1.237+j*.067;
    if(j%3===0)dash(-.279,y-.033,.454,.006,red);
    const a=rnd(.044,.123),b=rnd(.057,.15);
    dash(-.496+a*.5,y,a,.013);
    dash(-.473+a+b*.5,y,b,rnd(.008,.014));
    for(const x of [-.155,-.107,-.072])dash(x,y,rnd(.012,.029),.014,iron);
  }
  for(const x of [-.183,-.132])dash(x,1.605,.004,.804,red);

  const stops=[[.133,1.198],[.291,1.482],[.273,1.834],[.466,2.044]];
  for(let i=1;i<stops.length;i++){
    const pt=([x,y])=>[x,y,-.681];
    tube(pt(stops[i-1]),pt(stops[i]),.014,.014,red,CLOTH,6);
  }
  for(const [x,y] of stops){
    const u=x>.244?-.1:.1;
    dash(x+u,y,.086,.012);
    dash(x+u*.873,y-.019,.063,.007);
    tube([x,y,-.689],[x,y,-.665],.045,.041,iron,IRON,12,true);
    tube([x,y,-.668],[x,y,-.654],.037,.032,brass,BRASS,12,true);
    tube([x,y,-.655],[x,y,-.652],.021,.019,red,CLOTH,10,true);
  }
}

// A wind harp among the first dead trees. The soundboard has split,
// and the ends of three strings lie loose against the ironwork.
function windHarp(ground,base,light){
  const iron=tint(0x383440),marble=tint(0x938d7e),gold=tint(0xba8654),ebony=tint(0x493636);
  const copper=tint(0x50736f),glass=[.102,.336,.391];
  base(0,0,2.61,1.06,3.071);
  for(let j=-2;j<=2;j++){
    const y=ground(.51*j,0)-.26;
    box(.51*j,(y+.224)/2,0,.507,.224-y,1.038,marble,ROCK);
  }
  box(0,.294,0,2.618,.159,1.102,iron,SLATE);
  box(0,.411,0,2.374,.122,.812,marble,ROCK);
  // At either side a curled finial cradles the upper chord. The
  // outline and the string lengths use the same function.
  const chord=t=>[1.97*t-.985,2.33+.322*cos(t*TAU+.416)+.234*t,0];
  const soundBoard=t=>[1.902*t-.951,.749+.286*(2*t-1)**2,0];
  const run=(fn,n,z,a=0,b=1)=>Array.from({length:n+1},(_,i)=>at(fn(mix(a,b,i/n)),Z,z));
  farSweep(run(chord,24,0),Array(25).fill(.091),8,copper,BRASS);
  farSweep(run(chord,24,.082),Array(25).fill(.02),5,gold,BRASS);
  // The sound board is one bent plank each side of the split, which has torn it to a point.
  for(const [a,b] of [[0,8/24],[9/24,1]]){
    const n=Math.round((b-a)*24),line=run(soundBoard,n,0,a,b),rows=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>line.map((q,i)=>{
      const d=norm(sub(line[min(n,i+1)],line[max(0,i-1)])),torn=b<1&&i===n||a>0&&!i;
      return add(q,[-d[1]*.077*u+(torn?.03*u*(a>0?1:-1):0),d[0]*.077*u,.108*v]);
    }));
    for(let k=0;k<4;k++)weatheredSkin([rows[k],rows[(k+1)%4]],(j,i)=>mul(ebony,.8+.5*farNoise(i*.6,k*4)),WOOD);
    for(const e of [0,n]){const [A,B,C,D]=rows.map(r=>r[e]);face(A,B,C,D,mul(norm(sub(line[min(n,e+1)],line[max(0,e-1)])),e?1:-1),mul(ebony,1.5),END_GRAIN,.15,.21)}
    farSweep(run(soundBoard,n,.108,a,b),Array(n+1).fill(.013),5,gold,BRASS);
  }
  for(const s of [-1,1]){
    const x=1.043*s;
    const y=chord(s<0?0:1)[1];
    lathe([x,0,0],[[.193,.451],[.172,.578],[.111,.642],[.147,.667],[.105,.849]],12,iron);
    lathe([x,0,0],[[.084,y-.29],[.121,y-.181],[.159,y-.079],[.091,y+.058],[0,y+.329]],12,iron);
    // A fluted shaft: the light breaks along it instead of sliding down one smooth side.
    weatheredTurn([x,0,0],[[.105,.845,.16],[.08,y-.286,.16]],36,(j,i)=>mul(iron,i%4<2?1.1:.7),IRON,{lobes:9});
    for(const h of [.612,.758,y-.197]){
      lathe([x,h,0],[[.096,0],[.147,.007],[.147,.03],[.102,.045]],9,gold,BRASS);
      skip(2);
    }
    for(const k of [-1,1]){
      const foot=[s*.39,.457,k*.18];
      beam(foot,at(soundBoard(.5+s*.19),Z,k*.051),.086,.09,iron,IRON);
    }
    const curl=[];
    for(let i=0;i<=19;i++){
      const t=i/19,a=t*TAU*1.14,r=.331-.286*t;
      curl.push([s*(1.291-r*cos(a)),y-.149+r*sin(a),0]);
    }
    farMoulding(curl,.031,copper,BRASS,6);
    lump(curl.at(-1),[.057,.069,.055],gold,BRASS,7,4,0);
  }
  for(let i=1;i<24;i++){
    const t=i/24,a=soundBoard(t),b=chord(t);
    if(i===8||i===9||i===17){
      // The three slipped ends curl behind the tensioned strings.
      // A long tail in front crossed the stone in the eye.
      const side=i<12?-1:1;
      farMoulding([b,add(b,[0,-.307,-.044]),add(b,[.021*side,-.533,-.129]),
        add(b,[.113*side,-.571,-.158]),add(b,[.163*side,-.498,-.145])],.006,gold,BRASS,4);
    }else tube(a,b,i%3?.005:.009,.005,i%3?gold:marble,BRASS,4);
    tube(b,at(b,Z,.143),.026,.022,iron,IRON,5,true);
    lump(at(b,Z,.144),[.024,.024,.017],i%3?gold:glass,i%3?BRASS:LAMP,6,3,0);
  }
  // A pale drop hangs on the middle string, matched to the cabin sign.
  const pendant=[0,1.654,.105];
  tube([0,1.778,0],at(pendant,Y,.139),.012,.012,gold,BRASS,5);
  // Individually tinted facets keep the drop readable in the mist.
  const gem=i=>at(pendant,dir(i*TAU/9),.092);
  for(let i=0;i<9;i++)for(const s of [-1,1]){
    const a=gem(i),b=gem(i+1),tip=at(pendant,Y,s>0?.14:-.219);
    const n=norm(cross(sub(b,a),sub(tip,a)));
    const tinting=mul(glass,(s>0?1.29:.82)*(.92+.36*sin(i*1.49)));
    for(const v of s>0?[a,tip,b]:[a,b,tip])V(v,mul(n,-s),v[0],v[1],tinting,LAMP);
  }
  lathe(pendant,[[.081,-.019],[.096,-.012],[.096,.011],[.079,.018]],9,gold,BRASS);
  skip(2);
  // Solder the jewel to the upper rim and bind each real string
  // to its hitch pin. Leave the shattered section open.
  aside(farSeed('harp/pins'),()=>{
    const bead=at(pendant,Y,.139);
    tube(bead,at(pendant,Y,.224),.016,.011,gold,BRASS,6,true);
    lathe(bead,[[.011,-.019],[.031,.006],[.017,.023]],7,copper,BRASS);
    for(let i=1;i<24;i++){
      if(i===8||i===9||i===17)continue;
      const p=soundBoard(i/24);
      tube(at(p,Z,.095),at(p,Z,.14),.019,.016,gold,BRASS,5,true);
      tube(at(p,Y,.054),at(p,Y,.128),.014,.009,copper,BRASS,4);
    }
    for(const s of [-1,1]){
      const p=soundBoard((s<0?8:9)/24);
      for(let j=-1;j<2;j++){
        const start=add(p,[s*.022,.036*j,.053*j]);
        tube(start,add(start,[-s*rnd(.04,.073),.007,.013]),.017,.002,tint(0x937556),WOOD,4);
      }
    }
  });
  for(const s of [-1,1]){
    tube([.484*s,1.654,0],[.506*s,1.654,.138],.023,.027,copper,BRASS,6,true);
    tube([0,1.654+s*.221,0],[0,1.654+s*.221,.124],.014,.018,copper,BRASS,6);
    const arc=[];
    for(let i=0;i<=16;i++){
      const a=i*PI/16;
      arc.push(add(pendant,[.506*cos(a),s*.221*sin(a),.019]));
    }
    farMoulding(arc,.019,gold,BRASS,6);
  }
  // Snow along the crest of the upper chord and over the plinth.
  const P=[],D=[];
  for(let i=0;i<=24;i++){
    const c=chord(i/24),d=norm(sub(chord((i+1)/24),chord((i-1)/24))),level=smooth(.3,.8,abs(d[0]))*min(1,i*.5,(24-i)*.5),h=.045*level*(.3+1.1*farNoise(i*.55,3.7)),up=[-d[1],d[0],0];
    P.push([-.95,-.45,.45,.95].map((a,j)=>at(at(c,up,.091*cos(a)+[-.012,h,h,-.012][j]),Z,.091*sin(a))));D.push([-.012,h,h,-.012]);
  }
  villageSheet(P,D);
  villageSnowOn([-1.18,.471,.4],[1.18,.471,.4],[1.18,.471,-.4],[-1.18,.471,-.4],.05,{lip:.02,bare:.38});
  villageSnowOn([-1.3,.373,.55],[1.3,.373,.55],[1.3,.373,.41],[-1.3,.373,.41],.045,{lip:.025,seat:true,step:.26});
  light(0,1.626,.248,[.172,.48,.601],3.72);
}

// Three small burial grounds on the old roads. Each catches the light
// differently: silver birch, a tarnished anchor and a shattered wheel.
// Faces are in local metres, +Z toward the path.
const plotSites=[['wood',35,-1],['shore',4,1],['halt',21,-1]];
const plots=[];
function burialPlots(reserve){
  for(const [name,index,side] of plotSites){
    const frame=roadFrame(name,index,side),track=farTracks[name];
    const site={frame,name,index,track,sources:[]};
    plots.push(site);
    const ground=villageGroundAt(frame.x,frame.z,frame.y,frame.turn);
    for(let i=-2;i<=2;i++){
      const [x,,z]=frame.p(i*1.28,0,0);
      reserve(x,z,1.23);
    }
    aside(farSeed('burial/'+name),()=>villageIn(frame,()=>burialPlot(site,ground)));
  }
}
function burialPlot({frame,name,sources},ground){
  const stone=tint(0x787375),pale=tint(0xada699),slate=tint(0x414147);
  const gold=tint(0xa67946),iron=tint(0x43373b),verdigris=tint(0x517671);
  const water=name==='shore',woodland=name==='wood';
  const metal=water?verdigris:gold;
  // The smooth crest, several stepped returns and the face below it
  // share the same outline. Bury the rear course on uneven ground.
  function marker(x,z,j){
    const y=ground(x,z),w=j===0?.58:j<0?.366:.439;
    const h=j===0?1.61:j<0?.87:1.138,rise=water?w*.74:w*.88;
    frame.wall(x-w+.12,z,x+w-.12,z,.42,y-.28,y+h+rise);
    box(x,y+.011,z,w*2+.244,.427,.576,slate,ROCK);
    box(x,y+.229,z,w*2+.183,.127,.496,pale,ROCK);
    // Sawn shoulders at the railway, a low elliptical cap by the water,
    // and a pointed lancet on the tallest grave among the birch trees.
    const outline=!(water||woodland)&&j<=0?
      [[1,0],[.91,.39],[.58,.729],[.39,.779],[-.39,.779],[-.58,.729],[-.91,.39],[-1,0]]:
      Array.from({length:13},(_,i)=>{
        const a=PI*i/12;
        return [cos(a),sin(a)*(woodland&&!j?1.235-.568*abs(cos(a)):1)];
      });
    const cap=f=>outline.map(([a,b])=>[a*w*f,h+rise*f*b]);
    const W={o:[x,y,z],n:Z,u:X};
    const shape=(radius,base)=>[[radius*w,base],...cap(radius),[-radius*w,base]];
    villagePlate(W,shape(1,.26),.154,-.172,j?stone:mul(stone,1.18),ROCK);
    villagePlate(W,shape(.827,.331),.177,.15,slate,SLATE);
    villagePlate(W,shape(.764,.357),.192,.169,mul(stone,.69),ROCK);
    // Seat the relief in the front slab. The anchor projects farther
    // so a real turn of line can pass behind its shank.
    const p=(a,b,d=water&&!j?.256:.201)=>[x+a,y+b,z+d];
    const inner=cap(.953),outer=cap(1.153);
    for(let k=1;k<inner.length;k++){
      // Mitred joints follow the same spring line, including the crown.
      villagePlate(W,[inner[k-1],outer[k-1],outer[k],inner[k]],.218,-.207,k%3===1?stone:pale,ROCK);
    }
    // The studs sit on a pair of inset brass strips. The narrowest
    // courses run down into the plinth, away from the lettering.
    for(const s of [-1,1]){
      tube(p(s*w*.891,.309,.156),p(s*w*.891,h,.156),.017,.013,metal,BRASS,5);
      tube(p(s*w*.891,h-.05,.158),p(s*w*.891,h-.05,.186),.035,.028,metal,BRASS,6,true);
    }
    const line=(a,b,r=.017,c=metal)=>tube(p(...a),p(...b),r,r,c,BRASS,5,true);
    const ring=(cx,cy,r,weight)=>{
      farMereHoop(p(cx,cy),X,Y,r,weight,24,5,BRASS,()=>metal);
      skip(32);
    };
    if(j){
      line([0,h-.274],[0,h+.136],.026);
      line([-.119,h+.007],[.119,h+.007],.022);
      if(j>0)ring(0,h+.007,.129,.012);
    }else if(water){
      ring(0,1.806,.062,.019);
      line([0,1.758],[0,1.169],.037);
      line([-.24,1.663],[.24,1.663],.026);
      for(const s of [-1,1]){
        const arm=[p(0,1.169),p(s*.083,1.187),p(s*.153,1.219),p(s*.226,1.278),p(s*.292,1.36)];
        roomPipe(arm,.027,metal,BRASS,7,true);
        skip(4);
        villagePlate(W,[[s*.311,1.451],[s*.184,1.342],[s*.323,1.302]],.271,.185,metal,BRASS);
        tube(p(.203*s,1.663,.184),p(.203*s,1.663,.271),.023,.016,metal,BRASS,6,true);
      }
    }else if(woodland){
      line([0,1.001],[0,1.718],.027,pale);
      // Exposed roots below the trunk, seed pods above the bare forks.
      for(const s of [-1,1]){
        line([0,1.098],[s*.23,.971],.018);
        line([s*.094,1.047],[s*.108,.934],.014);
        for(let k=0;k<3;k++){
          const start=1.257+.159*k,dx=s*(.281-k*.051);
          line([0,start],[dx,start+.173]);
          line([dx,start+.173],[dx,start+.262],.012);
          line([dx*.64,start+.11],[dx*.69,start+.203],.012);
          lump(p(dx,start+.261),[.029,.046,.021],pale,ROCK,5,3,0);
        }
      }
      ring(0,1.813,.084,.017);
      line([0,1.908],[0,1.962],.012);
    }else{
      // Follow the rim between the two broken ends. Leave the
      // missing spoke out, just as on the wheel at the burned house.
      const tip=(i,r)=>[r*cos(i*TAU/16),1.441+r*sin(i*TAU/16)];
      roomPipe(Array.from({length:29},(_,k)=>p(...tip(11+k*.5,.312))),.033,metal,BRASS,7,true);
      skip(28);
      for(let k=0;k<16;k+=2)if(k!==10)line(tip(k,.079),tip(k,.302),.016);
      ring(0,1.441,.079,.024);
      line([-.29,.99],[.29,.99]);
    }
    for(let k=0;k<(j?2:4);k++){
      const h=.463+k*.084;
      for(const s of [-1,1]){
        const dx=w*rnd(.27,.54);
        box(x+s*(dx*.5+.022),y+h,z+.198,dx,.022,.015,k%2===1?pale:slate,ROCK);
      }
    }
    // A coil of old line on the anchor, a brass rail plate stamped
    // with rivets, and folded metallic leaves on the last bare twigs.
    if(!j&&water){
      const rope=[];
      for(let k=0;k<=28;k++){
        const t=k/28,theta=TAU*t*2.4;
        rope.push(p(.046*cos(theta),1.622-.39*t,.256+.046*sin(theta)));
      }
      rope.push(p(-.137,1.088,.263),p(-.203,1.115,.237),p(-.249,1.217,.199));
      farMoulding(rope,.012,tint(0xb29c79),BARK,5);
    }else if(!j&&woodland){
      for(const s of [-1,1])for(let i=0;i<3;i++){
        const a=s*(.281-i*.051)*.69,b=1.46+.159*i;
        const tip=p(a-s*.042,b+.062),stem=p(a,b),ridge=p(a-s*.028,b+.026,.238);
        for(const k of [-1,1]){
          const mid=p(a-s*.019+k*.019,b+.031+k*.011);
          // Split each half of the leaf from its own edge to the
          // raised vein, keeping the two slopes off the stone.
          const n=norm(cross(sub(stem,ridge),sub(mid,ridge)));
          face(ridge,stem,mid,tip,n[2]<0?mul(n,-1):n,gold,BRASS);
        }
      }
    }else if(!j){
      villagePlate(W,[[.271,.912],[.221,.966],[-.221,.966],[-.271,.912],
        [-.221,.858],[.221,.858]],.214,.187,iron,IRON);
      for(const s of [-1,1]){
        line([s*.044,.921,.22],[s*.158,.921,.22],.009);
        line([s*.044,.895,.217],[s*.132,.895,.217],.006);
        lump(p(s*.206,.912,.217),[.018,.018,.009],metal,BRASS,6,3,0);
      }
    }
    // A small unlit mortuary lamp with its glass chimney missing.
    // These exact three socket positions are where the corpse lights start.
    const pos=p(j?-.13*j:.29,.343,.442);
    beam(p(pos[0]-x,.329,.14),at(pos,Y,-.014),.046,.113,iron,IRON);
    aside(farSeed('plot/sconces'+name+j),()=>{
      // A returned scroll below the oil cup with a pair of rivets
      // driven through the bracket into the stone socle.
      const a=pos[0]-x;
      wire([p(a,.146,.24),p(a,.186,.318),p(a,.292,.392),p(a,.322,.445)],.017,iron,IRON,5);
      for(const s of [-1,1]){
        tube(p(a+s*.042,.272,.227),p(a+s*.042,.272,.279),.017,.011,metal,BRASS,6,true);
      }
      box(pos[0],y+.265,z+.247,.149,.105,.031,iron,IRON);
    });
    lathe(pos,[[.033,-.024],[.078,.027],[.113,.048],[.109,.077],
      [.076,.058],[.012,.053],[.014,.108]],8,metal,BRASS);
    const tip=at(pos,Y,.11);
    lump(tip,[.019,.027,.019],[.067,.316,.279],LAMP,6,4,0);
    sources.push(frame.p(...tip));
    // Heaved earth, flat edging stones and dead seed stems on the grave.
    const curb=(a,b)=>{
      const q=([u,v])=>[x+u,ground(x+u,z+v)+.027,z+v];
      // Step the edging with the slope so the middle never spans
      // an open hollow in the bank.
      const mid=lerp(q(a),q(b),.5);
      mid[1]=min(mid[1]+.029,ground(mid[0],mid[2])+.026);
      plumbBeam(q(a),mid,.146,.099,mul(stone,.71),ROCK);
      aside(farSeed('plot/edging'+a),()=>plumbBeam(mid,q(b),.146,.099,mul(stone,.71),ROCK));
    };
    const width=w*.86;
    for(const s of [-1,1])curb([s*width,.246],[s*width,1.263]);
    curb([-width,1.263],[width,1.263]);
    // The grave has sunk and drifted over. What seeded on it in summer stands dead at its foot.
    groundDrift(x-.03,z+.74,width*1.1,.6,.13,0,ground);
    for(let i=0;i<4;i++){
      const a=x+rnd(-.3,.3)*w,b=z+1.13+rnd(-.05,.06),root=[a,ground(a,b)-.03,b],top=add(root,[rnd(-.09,.09),rnd(.2,.42),rnd(-.05,.08)]);
      farTwig(root,top,.009,tint(0x826451));
      for(let k=0;k<3;k++){const o=lerp(root,top,.55+.2*k);farTwig(o,add(o,[rnd(-.07,.07),rnd(.03,.1),rnd(-.05,.05)]),.013,k?pale:gold,.6)}
    }
    // Snow over the crown of the stone, back from its face.
    const P=[],D=[],span=outline.length>8?[.2,.8]:[.3,.7];
    for(let i=0;i<=7;i++){
      const t=mix(span[0],span[1],i/7),e=(outline.length-1)*t,k=min(outline.length-2,floor(e)),q=lerp(outer[k],outer[k+1],e-k),deep=.05*sin(PI*i/7)*(.6+.8*farNoise(i*.8+x,z)),up=norm([q[0]*.7,q[1]-h+w*.4,0]);
      P.push([-.2,-.12,.1,.2].map((d,j)=>at(p(q[0],q[1],d),up,[-.012,deep,deep*.8,-.012][j])));D.push([-.012,deep,deep*.8,-.012]);
    }
    villageSheet(P,D);
  }
  marker(0,-.372,0);
  marker(-1.562,-.071,-1);
  marker(1.587,water?-.343:.012,1);
  const [flame]=sources;
  farLight(at(flame,Y,.237),[.266,.642,.729],3.91);

  // The retaining fence runs down to the verge on the steeper side.
  // Each bay uses the actual slope of the two stones beneath its rails.
  const fence=[[-2.74,.908],[-2.74,-.994],[-.921,-.994],[.921,-.994],[2.74,-.994],[2.74,.908]];
  let prev;
  for(let i=0;i<fence.length;i++){
    const [x,z]=fence[i],y=ground(x,z),a=[x,y,z];
    const postHeight=i===0||i===5?1.014:1.351;
    box(x,y+.014,z,.279,.453,.291,slate,ROCK);
    lathe(a,[[.112,.212],[.133,.29],[.064,.35],[.058,postHeight-.099],
      [.093,postHeight-.044],[.069,postHeight],[0,postHeight+.261]],6,iron,IRON);
    tube(at(a,Y,postHeight-.045),at(a,Y,postHeight),.097,.074,gold,BRASS,6,true);
    if(prev){
      frame.wall(prev[0],prev[2],x,z,.126,min(prev[1],y)-.16,max(prev[1],y)+1.3);
      for(const h of [.246,.817])beam(at(prev,Y,h),at(a,Y,h),.056,.043,iron,IRON);
      for(let k=1;k<7;k++){
        const root=lerp(prev,a,k/7);
        const tip=at(root,Y,.95+.059*cos(k*PI));
        tube(at(root,Y,.138),tip,.022,.019,iron,IRON,4);
        tube(at(tip,Y,-.016),at(tip,Y,.102),.054,0,k%2?iron:metal,IRON,4,true);
        aside(seed,()=>{
          lathe(tip,[[.016,-.063],[.03,-.057],[.026,-.032],[.041,-.011]],6,gold,BRASS);
        });
      }
    }
    prev=a;
  }
}

// Once on a walk, three cold flames leave their sockets one after another.
// They take the next bend in the direction of travel, then sink into the
// frost. No beacon or objective is set and there is no flash at either end.
const procession={site:null,age:0,step:1,done:false};
function resetProcession(){
  const active=!!procession.site;
  Object.assign(procession,{site:null,age:0,step:1,done:false});
  return active;
}
function processionUpdate({region,eye,dt,walked,heading},s){
  const state=procession;
  if(!dt||region!==1||state.done)return false;
  if(state.site){
    state.age+=dt;
    if(state.age>=11){state.done=true;state.site=null}
    return true;
  }
  if(walked<5||!heading)return false;
  for(const site of plots){
    const {sources,track,index}=site;
    const [x,z]=track[index],d=hypot(eye[0]-x,eye[2]-z);
    if(d>12||d<3||!inView(sources[0],s))continue;
    const [ax,az]=track[index-1],[bx,bz]=track[index+1];
    const dir=norm([bx-ax,0,bz-az]),speed=dot(dir,heading);
    if(abs(speed)<.46||dot(dir,[x-eye[0],0,z-eye[2]])*speed<=0)continue;
    Object.assign(state,{site,age:0,step:Math.sign(speed)});
    return true;
  }
  return false;
}
function processionLight(site,age,step,j){
  const {track,index,sources}=site,source=sources[j];
  const t=clamp((age-j*1.09)/8.75),lift=smooth(0,.24,t),settle=smooth(.72,1,t);
  const fade=smooth(0,.115,t)*(1-smooth(.79,1,t));
  if(!fade)return [...source,0];
  const arc=t*t*(3-2*t),run=min(4,step>0?track.length-1-index:index);
  const u=index+step*arc*run,i=min(floor(u),track.length-2);
  const a=track[i],b=track[i+1];
  const x=mix(a[0],b[0],u-i),z=mix(a[1],b[1],u-i);
  const wave=sin(12.6*t+j*.831),bank=cos(19*t+j);
  const goal=[x+.572*wave,0,z+.481*bank];
  const p=lerp(source,goal,smooth(.07,.45,t));
  const y=farGround(p[0],p[2]);
  p[1]=mix(source[1]+lift*.49,y+1.228+.19*wave+.114*bank,smooth(.16,.46,t));
  p[1]=mix(p[1],y+.137,settle);
  return [...p,fade];
}

// One small, depth-tested draw for the whole procession. The soft air
// around a light has no opaque backing and adds no light or shadow passes.
const processionVS=`#version 300 es
precision highp float;
uniform mat4 vp;
uniform mat3 rays;
uniform vec4 lights[3];
uniform vec3 eye;
out vec2 q;
flat out float strength,phase;
void main(){
  const vec2 corners[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(1,1),
    vec2(-1,-1),vec2(1,1),vec2(-1,1));
  int i=gl_VertexID/6;
  vec4 light=lights[i];
  float d=distance(eye,light.xyz);
  strength=light.w*smoothstep(.68,2.37,d)*(1.-smoothstep(18.,37.,d));
  phase=float(i)*2.13;
  q=corners[gl_VertexID%6];
  vec3 offset=normalize(rays[0])*q.x+normalize(rays[1])*q.y;
  gl_Position=strength>0.?vp*vec4(light.xyz+.54*offset,1.):vec4(2.,2.,2.,1.);
}`;
const processionFS=`#version 300 es
precision highp float;
in vec2 q;
flat in float strength,phase;
uniform float clock;
out vec4 color;
void main(){
  float t=clock*2.1+phase;
  vec2 p=q;
  p.x+=.113*p.y*sin(12.*p.y-t)+.013*sin(2.*t);
  float rise=smoothstep(-.124,.076,p.y)*(1.-smoothstep(.06,.328,p.y));
  float core=exp(-dot(p,p)*430.);
  float flame=rise*exp(-p.x*p.x*335.*(1.+7.*max(p.y,0.)));
  float haze=exp(-dot(q,q)*6.)*.127+exp(-dot(q,q)*38.)*.36;
  vec3 glow=vec3(.194,.671,.87)*haze+vec3(.61,1.94,1.92)*flame+vec3(1.8,1.9,1.6)*core;
  color=vec4(glow*strength,0.);
}`;
function processionRenderer(gl,program){
  const use=program(processionVS,processionFS),data=new Float32Array(12);
  return params=>{
    const {site,age,step}=procession;
    if(!site)return;
    for(let i=0;i<3;i++)data.set(processionLight(site,age,step,i),i*4);
    use({...params,'lights[0]':data});
    gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,18);
  };
}
