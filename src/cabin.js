'use strict';
const lamp=[-.93,2.55,.91];
const dark=tint(0x372c24), tar=tint(0x241f1c), steel=tint(0x433d36), rust=tint(0x684532), oak=tint(0x826247), trim=tint(0x967b60);
function cabin(){
  seed=1611;batch=solid;
  // Rubble footing, piers, sill and rim joists.
  box(0,.31,-2.86,7,.6,5.63,tar,ROCK);
  for(let j=0;j<3;j++){
    for(let x=-3.56;x<3.46;){
      let w=min(3.57-x,rnd(.32,.75));
      box(x+w*.5,.11+.21*j,-.018,w-.012,.21,rnd(.09,.21),tint(0x625d51,rnd(.5,1.3)),ROCK);
      x+=w;
    }
    for(let z=-5.7;z<-.04;){
      let w=min(-z,rnd(.27,.83));
      box(3.5,.1+.21*j,z+w/2,rnd(.1,.2),.205,w-.015,tint(0x635d54,rnd(.47,1.4)),ROCK);
      z+=w;
    }
  }
  for(const x of [-3.39,-1.2,1.2,3.39]){
    for(const z of [.18,1.78]){
      box(x,.25,z,.39,.51,.41,dark,ROCK);
      box(x,.52,z,.44,.13,.45,tint(0x635e56),ROCK);
    }
    beam([x,.56,-.12],[x,.56,2.03],.19,.15,dark);
  }
  box(0,.61,1.93,7.32,.21,.14,mul(oak,.51));
  for(let i=0;i<44;i++){
    let x=(i-21.5)*.167;
    beam([x,.747+rnd(-.005,.005),-.25],[x,.742,2.05+rnd(-.025,.025)],.075,.159,mul(oak,rnd(.5,1.2)));
  }
  // Open risers, worn noses and handrails.
  for(let s=0;s<4;s++){
    let y=.12+s*.16,z=3.25-s*.34;
    for(let i of [-1,1])box(0,y,z+i*.085,2.17+rnd(-.009,.019),.093,.166,mul(oak,rnd(.72,1.2)));
    for(let x of [-.92,.92])for(let k of [-.1,.1])
      tube([x,y+.044,z+k],[x,y+.051,z+k],.014,.013,steel,IRON,6,true);
  }
  for(const d of [-1,1]){
    let x=d*1.044;
    beam([x,-.11,3.39],[x,.56,1.89],.22,.129,dark);
    post(x,.504,3.28,.123,1.09,.124,mul(trim,.65));
    box(x,1.061,3.28,.155,.055,.155,oak);
    beam([x,1.04,3.36],[x*1.065,1.684,1.86],.085,.117,trim);
    beam([x,.33,3.31],[x*1.065,.99,1.86],.064,.08,mul(oak,.7));
    for(let j=0;j<4;j++){
      if(j==2&&d>0)continue;
      post(x*(1+j*.014),.8+j*.139,3.019-.287*j,.044,.63,.046,oak);
    }
  }
  // Solid inner wall and timber cladding. The front entrance is open.
  for(const d of [-1,1]){
    box(2.082*d,2.37,-.19,2.984,3.34,.24,tar);
    box(3.39*d,2.37,-2.87,.22,3.34,5.65,tar);
  }
  box(0,3.61,-.15,1.29,.94,.17,dark);
  box(0,2.32,-5.63,6.97,3.41,.12,dark);
  box(0,2.34,-2.8,6,3.43,.12,tint(0x15100e));
  box(0,.73,-1.16,2.4,.086,2.33,dark);
  for(let j=0;j<17;j++){
    let y=.81+j*.196;
    for(const d of [-1,1]){
      let cut=y<3.21?.608:0;
      let end=3.55+rnd(-.015,.021),p=mul(tint(0x785944),rnd(.55,1.18));
      block([d*(cut+end)*.5,y,0],[end-cut,rnd(-.009,.009),0],[0,.21,-.035],[0,.012,.09],p);
      block([d*3.542,y,-2.893],[0,rnd(-.009,.009),5.77],[-d*.032,.212,0],[.093,.013,0],mul(oak,rnd(.47,1.13)));
      for(let x of [3.24,1.18])tube([d*x,y-.04,.049],[d*x,y-.04,.061],.01,.009,rust,IRON,5,true);
    }
  }
  for(let d of [-1,1]){
    for(let z of [-5.68,-.017])post(3.525*d,2.357,z,.182,3.48,.18,mul(trim,.75));
    box(0,3.975,d<0?-5.77:.051,7.38,.22,.2,dark);
    // Vertical gable boards, split and stained.
    for(let i=-19;i<=19;i++){
      let x=i*.181,h=3.127-abs(x)*.857;
      post(x,4.0+h/2,d>0?.012:-5.729,.178,h,.115,mul(tint(0x795b46),rnd(.47,1.23)));
      if(i%3===0&&d>0) post(x+.089,4.0+h*.5,.074,.036,h,.027,dark);
    }
  }
  door();
  sash([-2.208,2.073,.1],1.38,1.624,0,1);
  sash([2.206,2.073,.1],1.374,1.624,0,2);
  sash([0,5.152,.112],1.135,1.345,0,3);
  sash([3.66,2.07,-1.89],1.21,1.47,1,4);
  sash([3.66,2.07,-4.39],1.085,1.41,1,5);
  porch();roof();chimney();lantern();chair();logs();
}
function sash(p,w,h,side,id){
  let u=side?mul(Z,-1):X, n=side?X:Z;
  const pt=(x,y,z)=>at(at(at(p,u,x),Y,y),n,z);
  function bar(x,y,z,l,b,d,c,m=WOOD){
    block(pt(x,y,z),l>b?mul(u,l):mul(Y,b),l>b?mul(Y,b):mul(u,l),mul(n,d),c,m);
  }
  let a=w/2,b=h/2,attic=id===3,lit=id!==5;
  bar(0,0,-.046,w+.21,h+.21,.1,tar);
  // Window-specific UV offsets encode dirt, curtain and silhouette patterns.
  const light=[null,[2.66,.848,.204],[1.46,.394,.081],[.381,.092,.023],[1.483,.427,.125],[.09,.11,.14]][id];
  face(pt(-a,-b,.015),pt(a,-b,.015),pt(a,b,.015),pt(-a,b,.015),n,light,lit?WINDOW:GLASS,1,1,id*2,0);
  for(let d of [-1,1]){
    bar(d*(a+.058),0,.058,.11,h+.23,.083,mul(trim,.87));
    bar(0,d*(b+.057),.058,w+.25,.115,.107,mul(trim,.89));
    bar(d*(a-.028),0,.054,.056,h,.058,dark);
    bar(0,d*(b-.027),.052,w,.051,.066,dark);
  }
  bar(0,b+.158,.092,w+.36,.064,.184,mul(oak,.86));
  bar(0,-b-.13,.109,w+.368,.076,.237,trim);
  bar(0,0,.054,.062,h,.074,dark);
  bar(0,0,.069,w,.063,.072,dark);
  for(let d of [-1,1]){
    if(!attic)bar(d*w*.25,0,.047,.022,h,.039,tar);
    if(!attic||d<0)bar(0,d*h*.247,.045,w,.027,.044,tar);
  }
  // Weather-beaten salvage boards and iron nail heads.
  const repairs=[0,[[-.66,-.127,.197]],[[.22,.56,.18],[-.63,-.21,.153]],[[.26,-.17,.153]],[],[[.35,.09,.18],[-.3,-.38,.24]]][id];
  for(const [y1,y2,height] of repairs){
    let z=rnd(.145,.175);
    beam(pt(-a-.16,y1,z),pt(a+.14,y2,z),height,.057,mul(oak,rnd(.5,1.16)));
    for(let d of [-1,1]) for(let v of [-.036,.036]){
      let q=pt(d*(a+.046),(d<0?y1:y2)+v,z+.028);
      tube(q,at(q,n,.009),.013,.012,steel,IRON,7,true);
    }
  }
}
function door(){
  for(let d of [-1,1]){
    post(d*.657,1.969,.022,.145,2.39,.22,mul(trim,.93));
    post(d*.581,1.969,-.073,.055,2.37,.19,dark);
  }
  box(0,3.198,.024,1.535,.166,.238,trim);
  box(0,.8,.024,1.37,.051,.315,oak);
  let hinge=[.558,.8,-.026],u=norm([-.72,0,-.699]),n=cross(Y,u);
  const p=(x,y,z)=>at(at(at(hinge,u,x),Y,y),n,z);
  for(let i=0;i<7;i++)block(p(.0795+i*.159,1.154,0),mul(Y,2.302),mul(u,.157),mul(n,.068),mul(oak,rnd(.47,.85)));
  for(let y of [.16,1.032,2.144])block(p(.553,y,.057),mul(u,1.093),mul(Y,.145),mul(n,.069),dark);
  for(let x of [.069,1.036])block(p(x,1.15,.053),mul(Y,2.298),mul(u,.128),mul(n,.062),dark);
  for(let y of [.29,1.94])block(p(.135,y,.093),mul(u,.29),mul(Y,.054),mul(n,.043),steel,IRON);
  lump(p(.987,1,.154),[.054,.054,.055],tint(0xa0703e),BRASS,12,8,0);
  box(-.538,1.965,-.36,.014,2.314,.031,[1.45,.245,.029],GLOW);
  box(-.26,.796,-.38,.53,.008,.052,[1,.13,.01],GLOW);
}

function porch(){
  box(0,3.164,1.844,7.626,.192,.213,dark);
  for(let d of [-1,1]){
    for(let k of [1.115,3.458]){
      let x=k*d;
      post(x,1.966,1.837,.159,2.502,.181,mul(oak,rnd(.66,.94)));
      for(let [y,h,w] of [[.84,.14,.205],[2.95,.09,.218],[3.033,.089,.268]])
        box(x,y,1.837,w,h,w,dark);
      beam([x,2.437,1.835],[x+(k>3?-.59:.535)*d,3.111,1.835],.113,.119,mul(oak,.76));
      beam([x,2.54,1.828],[x,3.368,1.046],.097,.107,dark);
    }
    for(let y of [.96,1.58,1.663]){
      let c=y>1.62?trim:dark;
      let w=y>1.62?.16:.086;
      box(2.28*d,y,1.834,2.31,.084,w,c);
      beam([3.46*d,y,1.883],[3.46*d,y,.032],.084,w,c);
    }
    for(let i=0;i<11;i++){
      if(![2,3].includes(i)||d===1)
        beam([d*(1.293+i*.196),.99,1.84],[d*(1.293+i*.196+rnd(-.018,.018)),1.555,1.84],.044,.043,mul(oak,rnd(.52,.87)),WOOD,X);
      if(i<8)post(d*3.458,1.251,.204+i*.21,.048,.59,.048,oak);
    }
  }
  for(let j=0;j<14;j++){
    let x=(j-6.5)*.58;
    beam([x,3.93,.016],[x,3.158,2.374],.14,.092,mul(oak,.69));
  }
  beam([-3.97,3.235,2.315],[3.97,3.235,2.315],.157,.097,mul(trim,.64));
}
function roof(){
  function cover(peak,u,down,length,width,step,span){
    let n=norm(cross(u,down)); if(n[1]<0)n=mul(n,-1);
    let center=at(peak,down,length*.5);
    block(center,mul(down,length),mul(u,width),mul(n,.108),tar);
    // Split cedar shakes with staggered courses and overlapping tails.
    let count=Math.ceil(length/step);
    for(let k=0;k<count;k++){
      let t=length-k*step;
      for(let off=-width*.5;off<width*.5-.005;){
        let b=min(width*.5-off,rnd(.65,1.4)*span);
        let size=min(t+.011,step*1.39)+rnd(-.025,.026);
        let p=at(at(at(peak,u,off+b*.5),down,t-size*.5),n,.093+rnd(-.007,.007));
        let col=mul(pick([tint(0x4a4138),tint(0x4f493e),tint(0x463e38),tint(0x514136)]),rnd(.56,1.18));
        block(p,at(mul(down,size),n,.047),mul(u,b-.005),mul(n,.042),col,SHINGLE);
        off+=b;
      }
    }
  }
  const len=hypot(4.059,3.516);
  for(let d of [-1,1]){
    let slope=norm([d*4.059,-3.516,0]);
    cover([0,7.198,-2.87],Z,slope,len,6.963,.272,.232);
    for(let z of [-6.33,.597]){
      beam([0,7.178,z],[4.11*d,3.602,z],.258,.168,mul(oak,.82));
      beam([0,7.297,z+.059],[4.11*d,3.726,z+.059],.069,.109,trim);
      beam([0,6.878,z-.106],[3.48*d,3.877,z-.106],.132,.142,dark);
    }
    for(let i=0;i<13;i++){
      let z=.455-.554*i;
      beam([3.45*d,4.051,z],[4.079*d,3.51,z],.116,.078,mul(oak,.67));
    }
    beam([4.068*d,3.682,.571],[4.068*d,3.682,-6.329],.21,.144,dark);
    beam([d*3.892,3.946,-.064],[d*3.892,3.16,2.365],.176,.124,oak);
  }
  beam([0,7.291,.747],[0,7.291,-6.419],.134,.258,tint(0x48463e),IRON);
  cover([0,4.055,-.097],X,norm([0,-.793,2.485]),2.623,7.925,.226,.206);
  // Exposed truss at peak.
  for(let d of [-1,1]){
    beam([0,5.96,.404],[1.65*d,5.489,.404],.107,.128,dark);
    beam([.04*d,5.997,.403],[.61*d,6.428,.403],.096,.106,oak);
  }
  post(0,6.513,.404,.135,1.284,.144,oak);
}
function chimney(){
  let x=2.595,z=-3.568;
  box(x,5.945,z,.742,2.356,.832,dark,ROCK);
  for(let i=0;i<16;i++){
    let y=4.8+.152*i;
    for(let d of [-1,1]){
      let ofs=rnd(-.128,.128);
      for(let s of [-1,1]){
        let c=mul(pick([tint(0x6a574b),tint(0x554b40),tint(0x7b604f)]),rnd(.55,1.06));
        let w=.436-s*ofs;
        box(x+s*(.436-w/2),y,z+d*.419,w-.013,.144,rnd(.104,.163),c,ROCK);
        box(x+d*.391,y,z+s*(.436-w/2),rnd(.103,.142),.145,w-.012,mul(c,rnd(.7,1.24)),ROCK);
      }
    }
  }
  box(x,7.217,z,1.014,.161,1.078,tint(0x534a43),ROCK);
  tube([x,7.26,z],[x,7.545,z],.25,.23,steel,IRON,11);
  tube([x,7.543,z],[x,7.599,z],.299,.255,tar,IRON,11,true);
}
function lantern(){
  const p=(x,y,z)=>add(lamp,[x,y,z]);
  wire([p(0,0,0),p(0,1.217,0)],.012,steel);
  for(const [y,r,h] of [[-.224,.116,.061],[.177,.15,.027],[.209,.145,.087],[.29,.061,.032],[-.246,.047,-.034]])
    tube(p(0,y,0),p(0,y+h,0),r,r*(h>.07?.262:.95),steel,IRON,12,true);
  for(let i=0;i<6;i++){
    let d=dir(i*TAU/6);
    tube(at(p(0,-.17,0),d,.091),at(p(0,.18,0),d,.113),.008,.008,steel,IRON,5);
  }
  tube(p(0,-.17,0),p(0,.177,0),.078,.104,[11,4.8,1.3],GLOW,14);
  lump(lamp,[.084,.136,.089],[24,11,3],GLOW,9,6,0);
}
function chair(){
  const p=(x,y,z)=>[2.61+.94*x+.342*z,.79+y,.907+.94*z-.342*x];
  let c=mul(oak,.6);
  for(let d of [-1,1]){
    let x=d*.292;
    for(let i=-4;i<=4;i++){
      let end=j=>p(x,.044+j*j*.006,j*.121);
      beam(end(i),end(i+1),.055,.05,c);
    }
    beam(p(x,.064,.226),p(x,.699,.24),.048,.05,c);
    beam(p(x,.064,-.232),p(x,1.194,-.41),.05,.049,c);
    beam(p(x,.699,-.342),p(x,.69,.347),.051,.082,oak);
  }
  for(let i=-3;i<=3;i++){
    beam(p(.077*i,.449,-.28),p(.077*i,1.147,-.397),.03,.04,c);
    beam(p(-.31,.443,.079*i),p(.31,.443,.079*i),.037,.074,oak);
  }
  beam(p(-.322,1.143,-.403),p(.322,1.143,-.403),.12,.055,oak);
}
function logs(){
  for(let row=0;row<5;row++)for(let i=0;i<9-row;i++){
    let z=-1.622-.237*(i+row*.47),h=.18+.185*row;
    let p=[4.352+rnd(-.107,.074),h,z],r=rnd(.092,.13);
    tube([3.62,h,z],p,r,r,mul(dark,rnd(.56,1.19)),BARK,9,true);
    tube(p,at(p,X,.006),r*.827,r*.799,mul(oak,rnd(.74,1.25)),WOOD,9,true);
  }
}
