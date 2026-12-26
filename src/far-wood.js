'use strict';
// Phase 5 of PLAN-FAR-SIDE.md (section 7): the Pale Wood and the Ravine.
// North of the ravine, round farSites.wood, a dense wood of silver birch: tall pale stems,
// weeping crowns of fine purple twigs white with hoarfrost, dead bracken and frost grass
// under them, fallen and broken birches, a frozen brook from a spring, a hunter's shelter
// with its lamp lit, and a high seat at the edge of the wood looking over the ravine.
// The ravine cuts the whole country from the western hills to the eastern ones: sheer
// walls of banded rock with icicles under the ledges, a frozen creek on its floor that
// sinks into a cave in the west cliff, a frozen waterfall where the brook drops in, a
// footbridge with two lamps where the paths meet, a fallen birch further west for the
// bold, and the wreck of an older bridge to the east.
// It registers itself through the API in far.js. Nothing here draws a random number at
// load: the shapes, the builds and every kit draw from seeds of their own names
// ('pale-wood:...'), so the wood is the same whatever the other areas build.

// Phase 5's own surface, shaded in its own marked block in lighting.js: birch bark, white
// with dark lenticels, black and fissured at the foot. Its uv runs metres up the stem
// from the foot, and metres round it.
const BIRCH=35;

// ---- The ravine, as pure functions of x, so the ground, the dressing and the walking
// agree. Its middle line jogs where the footbridge crosses at x = 0, so the bridge runs
// straight across from the end of the ravine path to the start of the halt path, and
// wanders elsewhere without leaving the band phase 1 keeps open for it (z -204, 13 wide).
const ravineZ=x=>-204.25+3*Math.tanh(x*.213)+2*sin(x*.023+1.4)*smooth(8,30,abs(x));
// Half its width, lip to lip: a narrow slot under the bridge and where the birch fell
// across, a gully narrowing into the eastern hills.
function ravineHalf(x){
  let w=4.4+4.2*(farFbm(x*.021+7,3.1,3)-.3);
  w=mix(3.3,w,smooth(1.5,13,abs(x)));
  w=mix(4.1,w,smooth(2,10,abs(x+46)));
  w=mix(w,2.4,smooth(150,206,x));
  return clamp(w,2,12.2-abs(ravineZ(x)+204));
}
// The profile, sampled every half metre along x by the shape: the middle line and its
// direction, the half widths of the lip and the floor, the creek's surface (bed), the
// ground the cut starts from (rim), and the creek's offset and half width on the floor.
const RV={x0:-158,x1:214,step:.5,n:0};
const rvIndex=x=>clamp(Math.round((x-RV.x0)/RV.step),0,RV.n-1);
// The footbridge's own frame: s along it from the north end, lat across it.
const PW_BRIDGE=(()=>{
  const a=[-2.4,-200.5],b=[2.4,-208],l=hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/l,(b[1]-a[1])/l];
  return {c:[(a[0]+b[0])/2,(a[1]+b[1])/2],u,n:[-u[1],u[0]]};
})();
const pwAt=(F,s,lat)=>[F.c[0]+F.u[0]*s+F.n[0]*lat,F.c[1]+F.u[1]*s+F.n[1]*lat];
const pwLocal=(F,x,z)=>{const dx=x-F.c[0],dz=z-F.c[1];return [dx*F.u[0]+dz*F.u[1],dx*F.n[0]+dz*F.n[1]]};

// The cut's height at signed distance d (north positive) from the middle, sample i.
function ravineCut(i,d,q,x){
  const w=RV.w[i],f=RV.f[i],bed=RV.bed[i],rim=RV.rim[i];
  if(q>=w)return rim+(q-w)*2.6;
  const side=d>0?1:-1,top=bed+.35;
  if(q<=f){
    let h=bed+.07+.28*smooth(f*.4,f,q)+.07*(farNoise(x*.8,q*.9+side*3)-.5);
    const e=abs(d-RV.c[i]),cw=RV.cw[i];
    if(RV.creek[i]&&e<cw+.25)h=mix(bed-.5,h,smooth(cw-.1,cw+.25,e));
    return h;
  }
  const s=(q-f)/(w-f),D=max(.6,rim-top);
  // Scree at the foot, then the cliff in two to four steps with narrow ledges, then the
  // rounded lip; each wall in its own proportions.
  const tf=.18+.16*farNoise(x*.04+side*5,1.3),th=.08+.12*farNoise(x*.05-side*7,2.9);
  let g;
  if(s<tf)g=th*(s/tf)**1.35;
  else if(s<.93){
    const c=(s-tf)/(.93-tf),k=2+floor(farNoise(x*.03+side*11,4.4)*3),cs=(floor(c*k)+smooth(.35,1,(c*k)%1))/k;
    g=th+(.95-th)*mix(c,cs,.55);
  } else {const c=(s-.93)/.07;g=.95+.05*(1-(1-c)*(1-c))}
  const jag=(s>tf?1:.35)*(1-smooth(.88,1,s));
  return top+D*g+D*.045*jag*(farFbm(x*.31+side*21,(top+D*g)*.27,2)-.45);
}

function ravineShape(field){
  const H=far.height,C=far.cover,n=FIELD.n,st=FIELD.step;
  const N=RV.n=Math.round((RV.x1-RV.x0)/RV.step)+1;
  for(const k of ['z','tx','tz','w','f','bed','rim','c','cw'])RV[k]=new Float32Array(N);
  RV.creek=new Uint8Array(N);
  for(let i=0;i<N;i++){
    const x=RV.x0+i*RV.step,z=ravineZ(x),dz=(ravineZ(x+.05)-ravineZ(x-.05))/.1,l=hypot(1,dz);
    RV.z[i]=z;RV.tx[i]=1/l;RV.tz[i]=dz/l;
    const w=RV.w[i]=ravineHalf(x),nx=-RV.tz[i],nz=RV.tx[i];
    RV.f[i]=clamp(w*.42+.5*(farNoise(x*.09,1.7)-.5),1.1,3.4);
    RV.rim[i]=(farGround(x,z)+farGround(x+nx*w,z+nz*w)+farGround(x-nx*w,z-nz*w))/3;
    RV.cw[i]=.45+.45*farFbm(x*.06,2.2,2);
    RV.creek[i]=x>RV.x0+1.5?1:0;
  }
  // The creek falls westward from the eastern hills to the sink in the west cliff, a
  // little steeper here and there, with a frozen step every so often.
  const i0=rvIndex(0);
  RV.bed[i0]=-12.6;
  const fall=x=>.015*(.35+1.3*farNoise(x*.07+4,5.5))*RV.step;
  const drop=x=>{const c=floor(x/9),h=farHash(c,77),at=c*9+3+3*farHash(c,79);return h>.84&&abs(x-at)<RV.step*.5?.35+.8*farHash(c,78):0};
  for(let i=i0+1;i<N;i++){const x=RV.x0+i*RV.step;RV.bed[i]=RV.bed[i-1]+fall(x)+drop(x)}
  for(let i=i0-1;i>=0;i--){const x=RV.x0+i*RV.step;RV.bed[i]=RV.bed[i+1]-fall(x)-drop(x)}
  // Into the eastern hills it climbs as a gully in a run of frozen cascades.
  for(let i=0;i<N;i++){const x=RV.x0+i*RV.step;if(x>90)RV.bed[i]=max(RV.bed[i],RV.rim[i]-mix(8.5,3,smooth(120,206,x)))}
  for(let i=1;i<N;i++)RV.bed[i]=max(RV.bed[i],RV.bed[i-1]);
  // The creek wanders across the floor.
  for(let i=0;i<N;i++){
    const x=RV.x0+i*RV.step,room=max(0,RV.f[i]-RV.cw[i]-.35);
    RV.c[i]=room*clamp(2.2*(farFbm(x*.045+3,7.7,2)-.44),-1,1);
  }
  // Cut the ground and paint it: snow on the floor and the scree, bare banded rock on
  // the walls, rime on the lips.
  const X0=-174,X1=214,Z0=-224,Z1=-185;
  const ia=floor((X0-FIELD.x0)/st),ib=Math.ceil((X1-FIELD.x0)/st),ja=floor((Z0-FIELD.z0)/st),jb=Math.ceil((Z1-FIELD.z0)/st);
  for(let j=ja;j<=jb;j++)for(let i=ia;i<=ib;i++){
    const x=FIELD.x0+i*st,z=FIELD.z0+j*st,k=j*n+i;
    const c0=Math.round((x-RV.x0)/RV.step);
    let best=Infinity,bi=-1;
    for(let q=max(0,c0-26);q<=min(N-1,c0+26);q++){
      const dx=x-(RV.x0+q*RV.step),dz=z-RV.z[q],dd=dx*dx+dz*dz;
      if(dd<best){best=dd;bi=q}
    }
    if(bi<0)continue;
    const sx=RV.x0+bi*RV.step,sz=RV.z[bi],along=(x-sx)*RV.tx[bi]+(z-sz)*RV.tz[bi];
    const d=-(x-sx)*RV.tz[bi]+(z-sz)*RV.tx[bi];
    // The west end is a round head of cliffs.
    const q=bi===0&&along<0?hypot(along,d):abs(d);
    const P=ravineCut(bi,d,q,x);
    const w=RV.w[bi],f=RV.f[bi];
    if(q<w+2.6){
      const lip=1-smooth(w-.2,w+1.4,q);
      const drift=smooth(.42,.66,farFbm(x*.31,z*.31+4,3))*(1-smooth(w+.3,w+2.6,q));
      C[k*4]=max(C[k*4],floor(150*lip),floor(250*drift));
    }
    if(P>=H[k])continue;
    H[k]=P;
    if(q<=f){
      C[k*4]=max(C[k*4],floor(255*(.78+.2*farNoise(x*.6,z*.6))));
      C[k*4+2]=floor(C[k*4+2]*.25);C[k*4+3]=0;C[k*4+1]=0;
    } else {
      const s=(q-f)/(w-f);
      C[k*4+2]=max(C[k*4+2],floor(255*smooth(.04,.26,s)));
      C[k*4]=max(floor(C[k*4]*(1-smooth(.1,.3,s))),floor(235*(1-smooth(.12,.34,s))));
      C[k*4+3]=0;C[k*4+1]=0;
    }
  }
  // Where the creek sinks at the west head: a slot into the foot of the cliff, which the
  // build roofs with fallen rock.
  const cave=pwCave();
  farAround(cave.x-cave.b/2,cave.z,cave.b,(k,x,z)=>{
    const a=cave.x-x,l=abs(z-cave.z);
    if(a<cave.a-.6||a>cave.b+.2)return;
    const t=clamp((a-cave.a)/(cave.b-cave.a)),hw=mix(1.25,.85,t);
    const y=RV.bed[0]+.03+.12*t,edge=smooth(hw-.3,hw+.15,l)+smooth(cave.b-.1,cave.b+.2,a);
    H[k]=min(H[k],mix(y,H[k],clamp(edge)));
    if(edge<.5){C[k*4]=max(C[k*4],floor(255*.6*(1-t)));C[k*4+2]=floor(C[k*4+2]*.5)}
  });
}
// The cave's slot: its axis runs west from the head's middle, from a to b metres out.
const pwCave=()=>({x:RV.x0,z:RV.z[0]+RV.c[0]*.5,a:RV.f[0]-.4,b:RV.f[0]+2.8});

// ---- The wood's plan. Every place here is on the ground north of the ravine unless
// it says otherwise; the shelter and spring in the west of the wood, the high seat at its
// south-eastern edge over the ravine, the fallen birch across the ravine to the west.
const PW={
  shelter:[-29,-176.5],spring:[-36,-176],seat:[12.5,-191],
  // The fallen birch: from its root plate on the north bank to where its crown begins on
  // the south bank, in x, z.
  log:{a:[-47.2,-196.9],b:[-44.2,-215.3]},
  // The brook from the spring to the lip of the ravine, where it falls in frozen.
  brook:[[-36,-176],[-35.2,-181],[-31.6,-186.5],[-27.2,-191.4],[-23.3,-196.1],[-21.3,-199.5],[-20.5,-201.1]]
};
// The wood's own paths, joined to phase 1's: through the wood from the end of the wood
// path to the start of the ravine path, from the end of the shore path, to the shelter,
// along the north rim to the fallen birch, from its far end along the south rim to the
// footbridge, and to the high seat.
const pwPaths={
  walk:[[-8,-152],[-9.6,-159],[-12,-166],[-12.6,-172],[-11,-179],[-9,-186],[-7.4,-193],[-6.2,-198]],
  shoreLink:[[-24,-156],[-19.5,-160.5],[-14.5,-164.5],[-12,-166]],
  shelter:[[-12.6,-172],[-17,-174.5],[-21.5,-176],[-25.4,-176.5]],
  rim:[[-9,-186],[-13.5,-190.5],[-18,-194],[-22,-196.3],[-27,-197.2],[-33,-197.3],[-38.5,-197.6],[-42.6,-198.6],[-45.1,-199.3]],
  south:[[-43.6,-213.6],[-40,-214.6],[-34,-215],[-28,-214.9],[-21,-215.2],[-14,-215.5],[-8,-214.3],[-4,-212.4],[-.6,-210.3],[2.4,-208]],
  seat:[[-7.4,-193],[-2,-192.1],[4,-191.2],[8.2,-189.2],[11.7,-186.3]]
};
const pwTracks=Object.fromEntries(Object.entries(pwPaths).map(([k,p])=>[k,farTrack(p,1.1,2.5)]));
// The fallen birch's own frame: s along it from the root plate, lat across it.
const PW_LOG=(()=>{
  const {a,b}=PW.log,l=hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/l,(b[1]-a[1])/l];
  return {c:a,u,n:[-u[1],u[0]],len:l};
})();

function woodShape(field){
  const g=(x,z)=>farGround(x,z);
  // The shelter's yard and the high seat's footing, levelled; the spring's pool; the
  // brook's bed down to the lip; the hollow the fallen birch's roots tore out.
  field.flatten(...PW.shelter,3.6,g(...PW.shelter),2.6);
  field.flatten(PW.seat[0],PW.seat[1]+1,2.2,g(PW.seat[0],PW.seat[1]+1),2);
  const springLip=g(...PW.spring)-.42;
  field.flatten(...PW.spring,1.5,springLip,1);
  field.carve(PW.brook,1.5,.5);
  // The narrow channel used to cut a second pit through the source,
  // burying the ice in the banks. Grade a shallow bowl after carving.
  field.flatten(...PW.spring,1.28,springLip-.117,.92);
  const plate=pwAt(PW_LOG,-1.1,0);
  field.raise(plate[0],plate[1],1.7,-.55);
  for(const t of Object.values(pwTracks))field.path(t,1.5);
  // The brook's own bed: a flat trough that only ever falls, so its ice can lie level
  // from bank to bank. PW.ice keeps [x, z, height of the ice] every half metre down it.
  const line=[];
  for(let k=1;k<PW.brook.length;k++){
    const [ax,az]=PW.brook[k-1],[bx,bz]=PW.brook[k],n=Math.ceil(hypot(bx-ax,bz-az)/.5);
    for(let i=k===1?0:1;i<=n;i++)line.push([mix(ax,bx,i/n),mix(az,bz,i/n)]);
  }
  const raw=line.map(([x,z])=>g(x,z)+.06);
  let level=raw[0];
  PW.ice=line.map(([x,z],i)=>{
    let sum=0,count=0;
    for(let o=-3;o<=3;o++)if(raw[i+o]!==undefined){sum+=raw[i+o];count++}
    level=min(level,sum/count);
    return [x,z,level];
  });
  farAlong(PW.brook,1.5,(k,x,z,d)=>{
    let best=Infinity,h=0;
    for(const [a,b,y] of PW.ice){const e=(a-x)**2+(b-z)**2;if(e<best){best=e;h=y}}
    // Just under the ice: whoever crosses it stands on the bed.
    if(hypot(x-PW.spring[0],z-PW.spring[1])>1.5)far.height[k]=mix(h-.05,far.height[k],smooth(.9,1.5,d));
  });
  // Snow on both banks, so that the drifts along the ice run out into ground of their own
  // colour and the steps of the ground never cut a dark edge into them. The path wears it off.
  farAlong(PW.brook,2.3,(k,x,z,d)=>{
    const C=far.cover,deep=1-smooth(1.2+.4*farNoise(x*.5+3,z*.5),1.7+.6*farNoise(x*.9,z*.9+7),d);
    C[k*4]=max(C[k*4],floor(255*deep*(1-.8*C[k*4+3]/255)));
  });
  // Snow lies in drifts through the wood, thinner under the thickest trees; hoarfrost
  // over the rest. Trodden mud round the shelter's door and the high seat's foot.
  for(let i=0;i<90;i++){
    const a=rnd(0,TAU),r=sqrt(rnd())*34;
    field.paint(-8+cos(a)*r*1.15,-176+sin(a)*r*.95,rnd(5,13),'snow',rnd(.6,.9));
  }
  field.paint(-8,-176,40,'frost',.85);
  field.paint(-26,-176.5,2.6,'mud',.7);
  field.paint(-29,-174.2,1.6,'ash',.5);
  field.paint(PW.seat[0],PW.seat[1]+2.6,1.4,'mud',.5);
}

// ---- Birches. Each kit grows its tree once, from a seed of its own name, as stems:
// polylines with a radius and a bark coordinate (metres up from the foot) at each point,
// and the points its twig sprays hang from. Each level of detail draws the same tree.
const pwBark=k=>mul(tint(0xe9e7e1),k),pwTwig=tint(0x4a3533),pwSpray=tint(0x6a4c4c);
function birchAxis(d,upright=.92){
  const x=norm(cross(d,abs(d[1])<upright?Y:Z));
  return [x,cross(x,d)];
}
// A stem of white bark: uv.x the bark's metres up the stem, uv.y metres round it.
function birchTube(a,b,ra,rb,col,K,ua,ub,ar,upright=false,start,end){
  const u=sub(b,a),l=hypot(...u),d=norm(u);
  // Each joint along a tall stem shares a horizontal section with the
  // next one, even when it changes direction. No open wedges of sky.
  const [x,y]=start||(upright?[X,Z]:birchAxis(d)),[ex,ey]=end||[x,y],delta=(ra-rb)/max(.0001,l);
  let pa,pb,pn,qn,qa,qb;
  for(let i=0;i<=K;i++){
    const f=i*TAU/K,r=add(mul(x,cos(f)),mul(y,sin(f)));
    const e=end?add(mul(ex,cos(f)),mul(ey,sin(f))):r;
    const a1=at(a,r,ra),b1=at(b,e,rb),va=ar+ra*f,vb=ar+rb*f;
    const n1=upright?norm(at(r,Y,(delta-dot(r,d))/d[1])):norm(at(r,d,delta));
    const n2=end?norm(at(e,d,delta)):n1;
    if(i){
      if(rb){V(pa,pn,ua,qa,col,BIRCH);V(pb,qn,ub,qb,col,BIRCH);V(b1,n2,ub,vb,col,BIRCH)}
      V(pa,pn,ua,qa,col,BIRCH);V(b1,n2,ub,vb,col,BIRCH);V(a1,n1,ua,va,col,BIRCH);
    }
    pa=a1;pb=b1;pn=n1;qn=n2;qa=va;qb=vb;
  }
}
// A branch or prone log shares a section on the bisector of each
// bend instead. Its two frayed ends can still use the end tangents.
function birchCurve(pts,rad,up,K,col,ar){
  const end=pts.length-1;
  let start=birchAxis(norm(sub(pts[1],pts[0])),.999);
  for(let i=1;i<=end;i++){
    const next=birchAxis(norm(sub(pts[min(end,i+1)],pts[i-1])),.999);
    birchTube(pts[i-1],pts[i],rad[i-1],rad[i],col,K,up[i-1],up[i],ar,false,start,next);
    start=next;
  }
}
// One stem from base along heading: points every step metres, bending slowly and drawn
// back toward the light. Returns the stem; radius(t) gives its radius at fraction t.
function birchStem(base,heading,L,step,radius,u0,order,pull=.1,wobble=.05){
  const pts=[base],r=[radius(0)],up=[u0];
  let d=norm(heading),p=base;
  const k=max(2,Math.ceil(L/step)),ph=rnd(0,TAU),turn=rnd(1.5,3.5);
  for(let i=1;i<=k;i++){
    const t=i/k;
    d=norm(add(d,[cos(ph+t*turn)*wobble,pull,sin(ph+t*turn*.8)*wobble]));
    p=at(p,d,L/k);pts.push(p);r.push(radius(t));up.push(u0+L*t);
  }
  return {pts,r,up,order};
}
function birchGrow(o){
  const {H,R,crown=.45,lean=.05,u0=0,stems=1,dead=0,broken=0,sapling=false,veteran=false}=o;
  const tree={stems:[],sprays:[],big:[],extras:[],ar:rnd(0,60),dead,
    bark:pwBark(rnd(.86,1.04)),twig:mul(pwTwig,rnd(.8,1.15)),spray:mul(pwSpray,rnd(.75,1.1)),H,crownLo:H*crown,sapling};
  const tilt=rnd(0,TAU);
  for(let m=0;m<stems;m++){
    // Coppiced stems lean out from the one stool; a lone stem stands near upright.
    const spread=stems>1?rnd(.1,.22):lean*rnd(.3,1),f=stems>1?m/stems*TAU+rnd(-.4,.4):tilt;
    const base=stems>1?[cos(f)*.16,0,sin(f)*.16]:[0,0,0];
    const h=H*(stems>1?rnd(.78,1):1),r0=R*(stems>1?rnd(.75,1):1);
    // Height of the stem: broken birches end in a snapped top.
    const len=broken?h*rnd(.38,.55):h;
    const flare=y=>1+.55*max(0,1-y/.7)**2;
    const radius=t=>(r0*(1-t*len/h)**.72+.008)*flare(t*len);
    const stem=birchStem([base[0],-.25,base[2]],[cos(f)*spread,1,sin(f)*spread],len+.25,sapling?.45:.85,radius,u0-.25,0,.06,sapling?.07:.035);
    tree.stems.push(stem);
    if(broken){
      // Splinters round the break, the bark peeling back from it.
      const top=stem.pts[stem.pts.length-1],rt=stem.r[stem.r.length-1]*1.4;
      stem.snapped=true;
      for(let j=0;j<7;j++){
        const a=j/7*TAU+rnd(-.3,.3),o2=add(top,[cos(a)*rt*.6,-.05,sin(a)*rt*.6]);
        tree.extras.push(['splinter',o2,add(o2,[cos(a)*rnd(0,.08),rnd(.12,.55),sin(a)*rnd(0,.08)]),rt*.28]);
      }
    }
    // Dead stubs below the crown, black at their bases.
    const lo=dead?.3:crown;
    for(let j=0;j<(sapling?1:5);j++){
      const t=rnd(.18,lo)*(len/h),p=pwStemAt(stem,t),f2=rnd(0,TAU);
      if(t*h<1.2)continue;
      const dir2=[cos(f2),rnd(-.25,.15),sin(f2)];
      // On the old veteran some snapped branches were wholly
      // inside the bark. Leave a few finger-widths of each exposed.
      const r=pwStemR(stem,t),reach=rnd(.15,dead?1.1:.55);
      tree.extras.push(['stub',p,at(p,dir2,max(reach,r+.081)),max(.012,r*.22)]);
    }
    // Branches from the bottom of the crown to the top, spiralling round the stem; the
    // longest about the crown's middle, rising, then arching out and weeping.
    let y=h*crown,phi=rnd(0,TAU);
    const gap=sapling?.35:mix(.42,.7,R/.3);
    while(y<len*.97){
      const t=(y-h*crown)/max(.01,h-h*crown);
      phi+=2.4+rnd(-.35,.35);
      if(dead&&rnd()<.45){y+=gap*rnd(.7,1.3);continue}
      const ts=y/len,base2=pwStemAt(stem,ts),rb=pwStemR(stem,ts);
      const L=(H*(sapling?.22:.27)*Math.sin(PI*min(1,t*1.12+.06))**.6*rnd(.65,1.12)+.25)*(dead?rnd(.4,.8):1);
      const e=mix(.4,1.1,t)+rnd(-.15,.18),r1=min(rb*.62,.012+L*.019);
      const pts=[base2],rr=[r1],ups=[pwStemUp(stem,ts)];
      let el=e,az=phi,p=base2;
      const k=sapling?2:4;
      for(let s=1;s<=k;s++){
        az+=rnd(-.15,.15);
        p=at(p,[cos(az)*cos(el),sin(el),sin(az)*cos(el)],L/k*(1.15-.08*s));
        pts.push(p);rr.push(max(.004,r1*(1-s/k*.85)));ups.push(ups[0]+L*s/k);
        el-=rnd(.2,.38);
      }
      const branch={pts,r:rr,up:ups,order:1};
      tree.stems.push(branch);
      tree.big.push([branch,L]);
      if(!dead){
        // Weeping branchlets along it and the twig sprays hanging from them.
        let side=rnd()<.5?1:-1;
        for(const fr of sapling?[.6,.95]:[.35,.55,.75,.93]){
          if(rnd()>.85)continue;
          side=-side;
          const a=pwBranchAt(branch,fr),dir0=norm(sub(pwBranchAt(branch,min(1,fr+.1)),pwBranchAt(branch,max(0,fr-.1))));
          const az2=atan2(dir0[2],dir0[0])+side*rnd(.6,1.2),L2=L*rnd(.3,.5)*(1-.35*fr);
          const el2=rnd(-.15,.25),mid=at(a,[cos(az2)*cos(el2),sin(el2),sin(az2)*cos(el2)],L2*.55);
          const end=at(mid,[cos(az2)*cos(el2-.6),sin(el2-.6),sin(az2)*cos(el2-.6)],L2*.45);
          tree.stems.push({pts:[a,mid,end],r:[.01,.0065,.003],up:[0,0,0],order:2});
          tree.sprays.push([end,1,2],[mid,rnd(.75,.95),2]);
          if(rnd()<.5)tree.sprays.push([a,rnd(.6,.85),1]);
        }
        tree.sprays.push([pts[pts.length-1],1.1,1],[pts[k-1],rnd(.8,1),1]);
      }
      y+=gap*rnd(.75,1.25)*(1-.35*t);
    }
    if(!dead&&!broken)tree.sprays.push([stem.pts[stem.pts.length-1],1.2,0]);
  }
  // A dead birch carries bracket fungi; old ones a black canker of chaga now and then.
  if(dead||veteran||rnd()<.25){
    const s0=tree.stems[0];
    for(let j=0;j<(dead?5:veteran?3:1);j++){
      const t=rnd(.08,dead?.85:.45)*(dead?1:.9),p=pwStemAt(s0,t),a=rnd(0,TAU),r=pwStemR(s0,t);
      tree.extras.push([dead?'bracket':'chaga',at(p,[cos(a),0,sin(a)],r*.85),a,r]);
    }
  }
  return tree;
}
// Points along a stem by fraction of its points, its radius and bark coordinate there.
function pwStemAt(s,t){const f=t*(s.pts.length-1),i=min(s.pts.length-2,floor(f));return lerp(s.pts[i],s.pts[i+1],f-i)}
function pwStemR(s,t){const f=t*(s.r.length-1),i=min(s.r.length-2,floor(f));return mix(s.r[i],s.r[i+1],f-i)}
function pwStemUp(s,t){const f=t*(s.up.length-1),i=min(s.up.length-2,floor(f));return mix(s.up[i],s.up[i+1],f-i)}
const pwBranchAt=pwStemAt;
// Birch twigs: whips that spring out from the branch, bend over and hang, a few finer ones
// leaving each. Opaque slivers, so no masks lie in layers over the near canopy. lod sets how
// many there are and how thick, since a twig thinner than a pixel only sparkles; the crowns
// high over the path need no more than the trees farther off.
function birchSpray(p,size,col,trunk,lod,turn=1){
  const out=norm([p[0]-trunk[0]+rnd(-.3,.3),0,p[2]-trunk[2]+rnd(-.3,.3)]),side=[-out[2],0,out[0]];
  const high=p[1]>6.5,w=high&&!lod?.009:[.0062,.014,.03][lod],shade=mul(col,rnd(.75,1.2)),tip=lerp(shade,pwIce,.26);
  for(let j=lod||high?1:2;j>0;j--){
    const L=size*rnd(.8,1.3)*(lod?1.43:1),fan=rnd(-.55,.55)*(j===2?-1:turn),o=norm(at(out,side,fan)),axis=norm(at(side,o,rnd(-.6,.6)));
    const reach=rnd(.16,.34)*L,m=at(at(p,o,reach),Y,-L*rnd(.12,.3)),e=at(at(m,o,reach*rnd(.1,.6)),Y,-L*rnd(.6,.8));
    const a=at(p,axis,-w),b=at(p,axis,w),c=at(m,axis,w*.72),d=at(m,axis,-w*.72);
    V(a,o,0,0,shade,GRASS);V(b,o,1,0,shade,GRASS);V(c,o,1,.4,shade,GRASS);
    V(a,o,0,0,shade,GRASS);V(c,o,1,.4,shade,GRASS);V(d,o,0,.4,shade,GRASS);
    V(d,o,0,.4,shade,GRASS);V(c,o,1,.4,shade,GRASS);V(e,Y,.5,1,tip,GRASS);
    // Finer twigs leave the whip on either side and hang beside it.
    for(let k=lod||high?lod<2&&rnd()<.5?2:1:0;k<2;k++){
      const q=lerp(m,e,k?rnd(.05,.4):rnd(0,.12)),f=at(at(at(q,axis,(k?-1:1)*rnd(.08,.24)*L),o,rnd(-.03,.1)*L),Y,-L*rnd(.24,.46));
      V(at(q,o,-w*.6),axis,0,0,shade,GRASS);V(at(q,o,w*.6),axis,1,0,shade,GRASS);V(f,Y,.5,1,tip,GRASS);
    }
  }
}
// Tangled roots and thin papery curls on the nearest trunks.
function birchFoot(s,tree){
  const o=s.pts[0],r=s.r[0],root=at(o,Y,.25);
  if(r<.095)return;
  for(let i=0;i<4;i++){
    // Broad buttresses, with a continuous crest round the bend.
    // Sink the sides and the toe where the ground drops away.
    const a=i*PI/2+rnd(-.43,.43),d=dir(a),side=cross(Y,d);
    const reach=r*rnd(2.34,3.19),sway=r*rnd(-.4,.4);
    skip(3); // The two old root sections.
    const section=(x,h,w,bend)=>{
      const p=at(at(at(root,d,x),side,bend*sway),Y,h);
      return [[-1,-.34],[-.21,-.024],[.22,0],[1,-.37]].map(([q,k])=>
        at(at(p,side,w*q),Y,abs(q)===1?min(k*r,-h-.12):k*r));
    };
    // The papery bark runs down over the knee. In the hollows it
    // darkens and splits at the same height as the trunk beside it.
    const rows=[section(.36*r,1.22*r,.42*r,0),section(.91*r,.45*r,.38*r,.1),
      section(1.33*r,.18*r,.29*r,.58),section(1.74*r,.093*r,.16*r,.83),section(reach,-.217,.024,1)];
    rvSheet(rows,Y,()=>tree.bark,BIRCH,(j,k)=>{
      const q=sub(rows[j][k],o);
      return [s.up[0]+q[1],tree.ar+(a-atan2(dot(q,side),dot(q,d)))*r];
    });
  }
  for(let i=0;i<5;i++){
    const t=rnd(.062,i<2?.131:.28),a=rnd(0,TAU),n=dir(a),u=dir(a+PI/2),p=at(pwStemAt(s,t),n,pwStemR(s,t)*.89);
    const reach=rnd(.045,.117),h=rnd(.017,.039),warm=tint(0xc4a582);
    // The thin skin rolls back on itself, showing buff inner bark.
    const edge=(x,y,z)=>at(at(at(p,u,x*reach),Y,h*y),n,z);
    let prev;
    for(const [x,y,z,k] of [[0,0,0,1],[.71,-.21,.043,.94],[.99,-.4,.059,.91],[.95,-.58,.082,.8],[.67,-.78,.088,.53]]){
      const a=edge(x,y,z),b=edge(x,y+k,z);
      if(prev)face(prev[0],a,b,prev[1],norm(cross(Y,sub(a,prev[0]))),x>.9?warm:tree.bark,CLOTH,.036,h);
      prev=[a,b];
    }
  }
}
// Bracket fungi growing out of a dead birch. The upper surface is
// domed where it meets the trunk and contracts into a wavy buff rim.
// A fan, two folded skirts and another fan cost the same as the old
// oval, even on the nearest tree. The outer arcs use its 28 draws.
function birchBracket(root,a,size,tone){
  const d=dir(a),across=dir(a+PI/2);
  const lower=at(root,Y,-.033*size),top=at(root,Y,.052*size);
  const wave=rnd(0,TAU);
  const edge=i=>{
    const t=i/9,f=(t-.5)*PI;
    const wobble=.014*sin(f*5+wave)*size;
    const p=at(at(root,across,.129*size*sin(f)),d,.188*size*cos(f));
    const point=(s,h)=>at(lerp(root,p,s),Y,h*size+wobble);
    const offset=i===9?0:rnd(-.046,.046);
    const width=i===9?1:rnd(.923,1.087);
    const lift=i===9?0:rnd(-.004,.004);
    return [point(.744+offset,.036+lift),point(width,.007),point(width*.948,-.014+lift)];
  };
  const cap=mul(tone,.683),underside=mul(tone,.496);
  const ochre=tint(0x985538),cream=tint(0xc5bda5);
  const triangle=(a,b,c,palette,axis)=>{
    let n=norm(cross(sub(b,a),sub(c,a)));
    const reverse=dot(n,axis)<0;
    if(reverse)n=mul(n,-1);
    for(const i of reverse?[0,2,1]:[0,1,2]){
      const p=[a,b,c][i],u=dot(p,across),v=dot(p,d);
      V(p,n,u,v,palette[i],ROCK);
    }
  };
  let prev=edge(0);
  for(let i=1;i<=9;i++){
    const next=edge(i);
    triangle(top,prev[0],next[0],[cap,ochre,ochre],Y);
    triangle(lower,prev[2],next[2],[underside,tone,tone],mul(Y,-1));
    const out=dir(a+((i-.5)/9-.5)*PI);
    for(let j=0;j<2;j++){
      const n=j?out:Y,k=j?cream:ochre;
      triangle(prev[j],prev[j+1],next[j+1],[k,cream,cream],n);
      triangle(prev[j],next[j+1],next[j],[k,cream,k],n);
    }
    prev=next;
  }
}

// A broken blackened branch with a small pale scar across the snap.
function birchStub(a,b,r){
  const elbow=at(lerp(a,b,.71),Y,r*.8),d=norm(sub(b,elbow));
  const [,edge]=farSweep([a,elbow,b],[r,r*.59,r*.29],4,tint(0x62514b));
  const chip=at(at(b,d,r*.51),Y,r*.09);
  for(let i=0;i<4;i++)rvFacet(edge[i][0],edge[i+1][0],chip,d,tint(0xab815b),END_GRAIN);
}
function birchEmit(tree,lod){
  // Points kept along each stem, sides round it, and which stems draw at each level. While a
  // sapling keeps all its sprays it keeps the wood they hang from.
  const stride=[1,2,3][lod],whole=tree.sapling&&lod<2;
  for(const s of tree.stems){
    if(s.order===2&&lod>0&&!whole)continue;
    if(s.order===1&&lod===2&&s.r[0]<.035)continue;
    if(s.order===1&&lod===1&&s.r[0]<.014&&!whole)continue;
    const keep=[];
    for(let i=0;i<s.pts.length;i+=s.order?(whole?1:lod===2?99:stride):stride)keep.push(i);
    if(keep[keep.length-1]!==s.pts.length-1)keep.push(s.pts.length-1);
    if(s.order){
      // A continuous whorl at each elbow. Taper the end down
      // to the actual point where the hanging whip grows from it.
      const pts=keep.map(i=>s.pts[i]),r=keep.map(i=>s.r[i]);
      r[r.length-1]=0;
      if(r[0]<=.026){
        farSweep(pts,r,3,tree.twig);
        skip(2*(keep.length-2));
      }else{
        birchCurve(pts,r,keep.map(i=>s.up[i]),lod?3:4,tree.bark,tree.ar);
        for(let i=0;i<r.length-1;i++)if(r[i]<=.026)skip(2);
      }
      continue;
    }
    for(let j=1;j<keep.length;j++){
      const a=keep[j-1],b=keep[j],ra=s.r[a],rb=s.r[b],K=[tree.H>15?11:9,6,4][lod];
      birchTube(s.pts[a],s.pts[b],ra,rb,tree.bark,K,s.up[a],s.up[b],tree.ar,true);
      if(s.snapped&&j===keep.length-1){
        const end=s.pts[b],colour=tint(0x87674c);
        for(let i=1;i<=K;i++){
          V(end,Y,0,0,colour,END_GRAIN);
          for(const k of [i,i-1]){
            const v=mul(dir(TAU*k/K),rb);
            V(add(end,v),Y,v[0],v[2],colour,END_GRAIN);
          }
        }
      }
    }
  }
  const trunk=tree.stems[0].pts[0];
  if(!lod)aside(farSeed('birch/base'+tree.ar),()=>birchFoot(tree.stems[0],tree));
  // The crown of a sapling is nothing but twigs, close to the path: farther off each spray
  // keeps the first of its two whips, twice as thick, where it was.
  if(whole)tree.sprays.forEach(([p,size],i)=>aside(farSeed('birch/spray'+i+tree.ar),()=>birchSpray(p,lod?size/1.43:size,tree.spray,trunk,lod,lod?-1:1)));
  else if(lod===0)for(const [p,size] of tree.sprays)birchSpray(p,size,tree.spray,trunk,0);
  else if(lod===1){
    // Fewer, larger sprays from the branches themselves.
    for(const [b,L] of tree.big){
      if(b.r[0]<.014)continue;
      for(const fr of [.5,1])birchSpray(pwStemAt(b,fr),min(1.2,.45+L*.16),tree.spray,trunk,1);
    }
  } else if(!tree.dead&&tree.big.length){
    // Four remote forks cost the same triangle count as six old cards.
    let left=4;
    for(const [b,L] of tree.big)if(b.r[0]>=.035){
      birchSpray(b.pts.at(-1),min(1.43,L*.44),tree.spray,trunk,2);
      if(--left===0)break;
    }
  }
  // Stubs, splinters, brackets and chaga.
  for(const [kind,a,b,c] of tree.extras){
    if(kind==='stub'){
      if(!lod)birchStub(a,b,c);
      else if(lod===1)tube(a,b,c,c*.29,tint(0x62514b),BARK,3);
    }
    else if(kind==='splinter'){if(lod<2)tube(a,b,c,.004,pwMix3(tree.bark,tint(0x8a6a4a),.6),WOOD,3)}
    else if(kind==='bracket'){
      if(lod<2){
        const f=b,k=rnd(.7,1.25),o=at(a,[cos(f),0,sin(f)],.07*k);
        const tone=tint(0xb8ab92,rnd(.7,1));
        if(lod)lump(o,[.1*k,.035*k,.1*k],tone,ROCK,6,3,.12);
        else birchBracket(a,f,k,tone);
      }
    } else if(kind==='chaga'&&lod<2){
      lump(a,[c*.45+.04,c*.6+.05,c*.45+.04],tint(0x1c1714),CHAR,lod?6:8,4,.3);
    }
  }
}
const pwMix3=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
// The kit: the tree grows on the first level built, and every level draws from the
// same seed of the kit's own name.
function birchKit(name,o,until=[11,42,Infinity],shadow=true){
  let tree=null;
  const build=lod=>aside(farSeed('pale-wood:'+name),()=>{
    if(!tree)tree=birchGrow(o);
    birchEmit(tree,lod);
  });
  return farKit(until.map(u=>[build,u]),{shadow});
}

// ---- The wood floor's kits, each from a seed of its own name.
function pwSeeded(name,kit){
  for(const l of kit.lods){const b=l.build;l.build=i=>aside(farSeed('pale-wood:'+name),()=>b(i))}
  return kit;
}
// A fern's frond along pts: a thin stalk and pairs of leaflets that shorten to the tip and
// curl under, wide the length of the longest. full ones are lances creased along the middle,
// with gaps where some have dropped. Dead ones are paler with frost at their tips.
function pwFrond(pts,wide,pairs,col,stalk,k,full=false){
  const n=pts.length-1,P=t=>{const f=t*n,i=min(n-1,floor(f));return lerp(pts[i],pts[i+1],f-i)},rim=lerp(col,pwIce,.3);
  // Both ends of a stalk segment use the local frond direction.
  // Keep one pair of edge vertices through the crook at the top.
  let a,b;
  for(let i=0;i<=n;i++){
    const u=norm(sub(pts[min(i+1,n)],pts[max(i-1,0)])),w=mul(norm(cross(u,Y)),k*(1-i/n*.8));
    const c=sub(pts[i],w),d=add(pts[i],w);
    if(i)face(a,b,d,c,norm(cross(w,sub(pts[i],pts[i-1]))),stalk,GRASS);
    a=c;b=d;
  }
  for(let j=0;j<pairs;j++){
    const t=.24+.74*j/pairs,p=P(t),u=norm(sub(P(min(1,t+.06)),p)),w=norm(cross(u,Y)),n2=norm(cross(w,u)),up=n2[1]<0?mul(n2,-1):n2;
    const L=wide*(1-((t-.24)/.8)**1.6)*(.82+.24*sin(j*2.3)),b=(full?.0135:pairs>6?.024:.05)*(wide/.26)*(1-.45*t);
    for(const s of [-1,1]){
      const fwd=L*rnd(.12,.42),drop=L*rnd(.05,.4);
      if(full&&rnd()<.09)continue;
      const tip=at(at(at(p,w,s*L),u,fwd),Y,-drop);
      if(full){
        // Across the leaflet, and out along it to where it is widest.
        const m=at(at(at(p,w,s*L*.38),u,fwd*.3),Y,-drop*.16),e=mul(u,b),tone=mul(col,rnd(.75,1.2)),fore=norm(at(up,u,.5)),aft=norm(at(up,u,-.5));
        V(p,fore,0,0,tone,GRASS);V(add(m,e),fore,1,.4,tone,GRASS);V(tip,fore,.5,1,rim,GRASS);
        V(p,aft,0,0,mul(tone,.8),GRASS);V(tip,aft,.5,1,rim,GRASS);V(sub(m,e),aft,1,.4,mul(tone,.8),GRASS);
      }else{
        V(at(p,u,-b),up,0,0,col,GRASS);V(at(p,u,b),up,1,0,col,GRASS);V(tip,up,.5,1,rim,GRASS);
      }
    }
  }
}
// Dead bracken, tawny, its fronds arching over and most of them broken down by the frost.
function brackenKit(){
  let fronds=null;
  const build=lod=>aside(farSeed('pale-wood:bracken'),()=>{
    fronds??=Array.from({length:6},(_,j)=>{
      const a=j*1.05+rnd(-.35,.35),down=rnd()<.45,h=down?rnd(.1,.24):rnd(.32,.66),L=rnd(.55,1),d=a+rnd(-.4,.4);
      const o=[cos(a)*rnd(0,.16),-.05,sin(a)*rnd(0,.16)],top=add(o,[cos(a)*.24*L,h,sin(a)*.24*L]);
      const pts=[o,top];
      for(let k=1;k<=3;k++)pts.push([top[0]+cos(d)*L*.3*k,max(.03+.015*k,top[1]+h*(.18*k-.24*k*k*(down?.8:.5))),top[2]+sin(d)*L*.3*k]);
      return {pts,wide:rnd(.2,.32),col:mul(tint(0x80623f),rnd(.4,.9))};
    });
    fronds.forEach((f,j)=>{
      if(lod===2&&j>2)return;
      // Carry the stem into the earth even on the distant frond.
      const pts=lod<2?f.pts:[f.pts[0],f.pts[1],f.pts[3],f.pts[4]];
      pwFrond(pts,f.wide*(lod===2?1.2:1),[17,9,4][lod],f.col,mul(f.col,.5),[.0045,.006,.011][lod],lod===0);
    });
  });
  return farKit([[build,4.5],[build,10],[build,30]],{shadow:false});
}
// What lies between the trees: birch leaves yellow, brown and grey, thick in one place and
// thin round it, and a few twigs come down with them.
function litterKit(){
  const heels=[];
  let parts=null;
  const build=lod=>aside(farSeed('pale-wood:litter'),()=>{
    parts??={leaves:Array.from({length:52},(_,j)=>{
      const a=rnd(0,TAU),r=1.2*rnd()**.6,b=j%4?0:rnd(.3,.7),tone=pick([0xa88c50,0x85683c,0x695034,0x857a63,0x93764a,0x5a4634]);
      return {p:[cos(a)*r+b,rnd(.006,.024),sin(a)*r*.8-b*.6],u:norm([rnd(-1,1),rnd(-.25,.25),rnd(-1,1)]),k:rnd(.014,.026),curl:rnd(.1,.55),col:tint(tone,rnd(.65,1.35))};
    }),twigs:Array.from({length:3},()=>{
      const a=rnd(0,TAU),r=rnd(.1,.9),d=rnd(0,TAU),L=rnd(.25,.7);
      const o=[cos(a)*r,.018,sin(a)*r],m=add(o,[cos(d)*L*.5,rnd(.01,.05),sin(d)*L*.5]),e=add(m,[cos(d+.4)*L*.5,rnd(-.03,.01),sin(d+.4)*L*.5]);
      return [o,m,e,rnd(.004,.009),rnd(-1,1)<0?-1:1];
    })};
    parts.leaves.forEach(({p,u,k,curl,col},j)=>{
      if(lod&&j%3)return;
      const s=k*(lod?1.4:1),v=norm(cross(u,Y));
      // The heel rests in the duff. The blade folds up along its
      // midrib, the pale tip still visible on the uphill side.
      const a=at(p,u,-s*1.91),b=at(p,u,s*1.5);
      a[1]=-.025;
      heels.push(a);
      const pale=lerp(col,pwIce,.16),base=mul(col,.65);
      if(!lod){
        // A birch leaf curls up from its midrib. Let the heel bury
        // itself on a rise without tipping the whole blade on edge.
        const rib=at(p,u,-s*.26);
        rib[1]=p[1]*.49-.004;
        b[1]=.58*p[1]+.006+.71*u[1]*s;
        for(const side of [-1,1]){
          const near=at(at(p,u,-s*.798),v,side*s*.86),far=at(at(p,u,s*.477),v,side*s*.81);
          near[1]=p[1]*.58+(curl-.18-side*.11)*s;
          far[1]=p[1]*.674+(curl-.085+side*.12)*s;
          const tone=side===1?mul(col,.89):col;
          const facet=(a,b,c,x,y,z)=>{
            if(side===1){[b,c]=[c,b];[y,z]=[z,y]}
            const n=norm(cross(sub(b,a),sub(c,a)));
            V(a,n,0,0,x,GRASS);V(b,n,1,0,y,GRASS);V(c,n,.5,1,z,GRASS);
          };
          facet(a,rib,near,base,base,tone);
          facet(rib,far,near,base,tone,tone);
          facet(rib,b,far,base,pale,tone);
        }
        return;
      }
      const edge=at(p,u,-s*.27),l=at(at(edge,v,-s*1.06),Y,s*curl),r=at(at(edge,v,s*1.06),Y,s*curl);
      const left=norm(cross(sub(b,a),sub(l,a))),right=norm(cross(sub(r,a),sub(b,a)));
      V(a,left,0,0,base,GRASS);V(b,left,1,0,pale,GRASS);V(l,left,.5,1,col,GRASS);
      V(a,right,0,0,base,GRASS);V(r,right,.5,1,mul(col,.8),GRASS);V(b,right,1,0,pale,GRASS);
    });
    parts.twigs.forEach(([o,m,e,r,s],j)=>{
      if(lod&&j)return;
      const col=mul(pwTwig,1.1);
      const foot=[o[0],-.029,o[2]],tip=[e[0],-.003,e[2]];
      if(!lod)heels.push(foot);
      farSweep([foot,m,tip],[r,r*.7,.002],3,j===1?pwBark(.6):col,j===1?BIRCH:BARK);
      skip(2);
      if(!lod)tube(m,add(m,[(e[2]-m[2])*s*.7,.02,-(e[0]-m[0])*s*.7]),r*.5,.002,col,BARK,3);
    });
    if(lod===1)for(const p of kit.places){
      // One transform carries both meshes. Set it once, after the
      // last heel has been built and before computing any bounds.
      const r=p.rows;
      let y=r[7];
      for(const a of heels){
        const w=j=>r[j]*a[0]+r[j+1]*a[1]+r[j+2]*a[2];
        y=min(y,farGround(p.x+w(0),p.z+w(8))-w(4)-.0002);
      }
      p.y=r[7]=y;
    }
  });
  const kit=farKit([[build,6],[build,14]],{shadow:false});
  return kit;
}
// Moss grown into one uneven cushion, and small hard ferns rooted in it.
function mossKit(){
  let parts=null;
  const build=lod=>aside(farSeed('pale-wood:moss'),()=>{
    parts??={cushions:Array.from({length:6},(_,j)=>{const a=j*2.4,r=j?rnd(.09,.2):0,k=j?rnd(.06,.11):.15;return {p:[cos(a)*r,-k*.25,sin(a)*r],r:[k*rnd(1.05,1.35),k*rnd(.8,1.05),k*rnd(1,1.3)],col:tint(0x5d613a,rnd(.5,.95))}}),
      fronds:Array.from({length:5},(_,j)=>{
        const a=j*1.26+rnd(-.3,.3),L=rnd(.16,.3),h=rnd(.08,.17),o=[.1,0,.06];
        return {pts:[o,add(o,[cos(a)*L*.4,h,sin(a)*L*.4]),add(o,[cos(a)*L*.8,h*.9,sin(a)*L*.8]),add(o,[cos(a)*L*1.15,h*.35,sin(a)*L*1.15])],wide:L*.26,col:tint(0x59683f,rnd(.55,1))};
      })};
    // Low domes, smooth, sunk into the ground at their rims.
    parts.cushions.forEach(({p,r,col},j)=>{
      if(lod&&j>2)return;
      const K=lod?6:9;
      // Keep the skirt sunk into the soil when a row drops out.
      const rings=lod?[0,.9,PI/2]:[0,.45,.95,PI/2];
      rvSheet(rings.map(e=>Array.from({length:K+1},(_,i)=>{const t=(i%K)/K*TAU,w=1+.12*sin(t*3+j);return add(p,[cos(e)*cos(t)*r[0]*w,sin(e)*r[1],cos(e)*sin(t)*r[2]*w])})),Y,(q)=>mul(col,[.55,.8,1.05,1.15][q+(lod?1:0)]),MOSS);
    });
    parts.fronds.forEach((f,j)=>{if(!lod||j%2)pwFrond(lod?[f.pts[0],f.pts[1],f.pts[3]]:f.pts,f.wide*(lod?1.3:1),lod?2:7,f.col,mul(f.col,.6),lod?.006:.003,!lod)});
  });
  return farKit([[build,7],[build,16]],{shadow:false});
}
// The slope of the ground at x, z.
function pwSlope(x,z,e=.4){return [(farGround(x+e,z)-farGround(x-e,z))/(2*e),(farGround(x,z+e)-farGround(x,z-e))/(2*e)]}
// Whether the ground stays within a few centimetres of that slope as far as r.
function pwLevel(x,z,r){
  const y=farGround(x,z),[gx,gz]=pwSlope(x,z);
  for(let j=0;j<36;j++){
    const a=j*2.4,q=r*sqrt((j+1)/36),u=cos(a)*q,v=sin(a)*q;
    if(abs(y+gx*u+gz*v-farGround(x+u,z+v))>.06)return false;
  }
  return true;
}
// A flat thing laid on the ground at x, z with the slope there.
function pwLay(kit,x,z,turn,scale,sink=0){
  const [gx,gz]=pwSlope(x,z),c=cos(turn),s=sin(turn);
  farPlace(kit,x,z,{y:farGround(x,z)-sink,turn,scale,lean:[Math.atan(gx*c+gz*s),-Math.atan(gz*c-gx*s)]});
}
// A patch of litter lies as one stiff sheet. Where the ground bends or breaks off under it a
// smaller one may still fit; otherwise its leaves would hang in the air.
function pwStrew(kit,x,z,turn,size){
  const fit=[size,size*.55].find(s=>pwLevel(x,z,1.4*s));
  if(!fit)return;
  // One tangent at the centre misses hollows between the birches.
  // Fit the plane to a circle through the middle of the scatter.
  const r=.8*fit;
  let y=0,gx=0,gz=0;
  for(let j=0;j<8;j++){
    const a=turn+j*PI/4,u=cos(a),v=sin(a),h=farGround(x+r*u,z+r*v);
    y+=h;gx+=u*h;gz+=v*h;
  }
  const c=cos(turn),s=sin(turn);
  farPlace(kit,x,z,{turn,scale:fit,y:y/8+.004,
    lean:[Math.atan((gx*c+gz*s)/(4*r)),-Math.atan((gz*c-gx*s)/(4*r))]});
}
// Litter lies thickest where one walks and stops to look, and under the trees; moss sits at
// the feet of trunks, stumps and stones.
function pwFloor(keep,feet){
  const litter=litterKit(),moss=mossKit();
  Object.assign(PW.plants,{litter,moss});
  for(let i=0;i<5200;i++){
    const x=rnd(-60,32),z=rnd(-216,-142),turn=rnd(0,TAU),size=rnd(.7,1.35),luck=rnd(),t=keep(x,z);
    const want=(.14+.8*(1-smooth(2,5.5,t)))*smooth(.05,.35,pwDensity(x,z))*smooth(.3,.5,farFbm(x*.16+4,z*.16,2));
    if(luck>want||t<.45||!pwClear(x,z,-.6))continue;
    pwStrew(litter,x,z,turn,size);
  }
  for(const [x,z] of feet){
    if(rnd()<.58||keep(x,z)>7)continue;
    const a=rnd(0,TAU),r=rnd(.42,.72),px=x+cos(a)*r,pz=z+sin(a)*r;
    if(keep(px,pz)<.8||!pwClear(px,pz,-.6))continue;
    pwLay(moss,px,pz,rnd(0,TAU),rnd(.7,1.35),.015);
  }
}
// One blade of grass: an arc from its root o over the point c to its tip e, dark at the foot,
// k half as wide as it is there. n pieces.
function pwBlade(o,c,e,a,k,col,n,heel=o){
  const w=dir(a+PI/2),up=norm(dir(a,1.3)),P=t=>lerp(lerp(o,c,t),lerp(c,e,t),t),tone=t=>mul(col,min(1.12,.35+1.1*t));
  let p=heel,t=0;
  for(let i=1;i<=n;i++){
    const u=i===n?1:i/n*1.06,q=P(u),r=k*(1-.5*t),s=k*(1-.5*u);
    V(at(p,w,r),up,0,t,tone(t),GRASS);V(at(p,w,-r),up,1,t,tone(t),GRASS);
    if(i===n)V(q,Y,.5,1,tone(1),GRASS);
    else{
      V(at(q,w,-s),up,1,u,tone(u),GRASS);
      V(at(p,w,r),up,0,t,tone(t),GRASS);V(at(q,w,-s),up,1,u,tone(u),GRASS);V(at(q,w,s),up,0,u,tone(u),GRASS);
    }
    p=q;t=u;
  }
}
// Tussocks of pale frost grass, blades arching out from a dense heart.
function tussockKit(name,tone){
  let blades=null;
  const build=lod=>aside(farSeed('pale-wood:'+name),()=>{
    if(!blades){
      blades=[];
      for(let j=0;j<27;j++){
        const a=j*2.39+rnd(-.3,.3),o=[cos(a)*rnd(0,.1),-.04,sin(a)*rnd(0,.1)],up=rnd(.22,.55),out=rnd(.08,.32);
        const far=out+rnd(.1,.26),b=a+rnd(-.2,.2);
        blades.push([o,add(o,[cos(a)*out*.55,up*1.25,sin(a)*out*.55]),[o[0]+cos(b)*far,up*rnd(.3,.95),o[2]+sin(b)*far],a,mul(tone,rnd(.65,1.2))]);
      }
    }
    // The steepest tussocks grow over the break of the bank. Extend
    // the first segment through it, leaving the visible arc in place.
    // Close by, finer blades with a softer bend and shorter ones standing in the heart.
    blades.forEach(([o,c,e,a,col],j)=>{if(lod<2||j%3===0)pwBlade(o,c,e,a,[.005,.0072,.014][lod],col,[5,3,2][lod],at(o,Y,-.095))});
    if(!lod)for(let j=0;j<14;j++){
      const a=rnd(0,TAU),h=rnd(.1,.26),o=[cos(a)*rnd(0,.07),-.03,sin(a)*rnd(0,.07)];
      pwBlade(o,at(o,Y,h),at(at(o,dir(a),rnd(.03,.12)),Y,h*rnd(.9,1.3)),a,.0045,mul(tone,rnd(.4,.85)),2,at(o,Y,-.073));
    }
  });
  return farKit([[build,5],[build,13],[build,42]],{shadow:false});
}
// A fallen birch along its local x axis, L long: the bark holds its shape long after
// the wood inside has rotted, so the ends show a pale ring round dark crumbled wood.
function birchLogKit(name,L,R){
  let shape=null;
  const build=lod=>aside(farSeed('pale-wood:'+name),()=>{
    if(!shape)shape={bend:rnd(-.25,.25),ar:rnd(0,40),k:rnd(.85,1),stubs:[0,1,2,3].map(()=>[rnd(.1,.9),rnd(-.6,3.6),rnd(.15,.7)]),
      fungus:[0,1,2].map(()=>[rnd(.15,.85),rnd(.3,2.6)])};
    const {bend,ar,k,stubs,fungus}=shape,bark=pwBark(k),rot=tint(0x3a2a1e);
    const pts=[0,.25,.5,.75,1].map(t=>[-L/2+L*t,R*.72,bend*sin(PI*t)]);
    const rad=t=>R*(1-.25*t);
    birchCurve(pts,pts.map((_,i)=>rad(i/4)),pts.map((_,i)=>L*i/4+3),lod?5:10,bark,ar);
    // The ends: the rotten heart, then the bark's ring standing proud of it.
    for(const [p,adj,r] of [[pts[0],pts[1],R],[pts[4],pts[3],R*.75]]){
      const n=norm(sub(p,adj)),K=lod?5:10,c=at(p,n,-.04),side=norm(cross(n,Y));
      const ring=(a,o,rad)=>add(o,add(mul(Y,cos(a)*rad),mul(side,sin(a)*rad)));
      for(let i=0;i<K;i++){
        // The outer vertices meet birchTube's final ring even where the log bends.
        const a0=i/K*TAU+Math.sign(n[0])*PI/2,a1=a0+TAU/K,u=ring(a0,c,r*.76),v=ring(a1,c,r*.76);
        face(ring(a0,p,r),ring(a1,p,r),v,u,n,tint(0x93785b),WOOD,r*.65,.05);
        V(c,n,0,0,rot,END_GRAIN);
        for(const q of [u,v])V(q,n,dot(sub(q,c),side),q[1]-c[1],mul(rot,1.3),END_GRAIN);
      }
    }
    const centre=t=>{
      const k=floor(t*4);
      return lerp(pts[k],pts[k+1],4*t-k);
    };
    if(!lod){
      for(const [t,f,l] of stubs){
        const p=centre(t);
        birchStub(p,add(p,[0,cos(f)*l,sin(f)*l]),R*.21);
      }
      for(const [t,f] of fungus){
        const p=at(centre(t),[0,cos(f),sin(f)],rad(t)*.8);
        const tone=tint(0xb3a78f,rnd(.7,1));
        aside(farSeed(name+'/lichen'+t),()=>birchBracket(p,PI/2,.804,tone));
        skip(15);
      }
    }
    // Two low, wind-scoured streaks follow the crown. The outer
    // edge of each turns back into the inscribed log at both LODs.
    for(const [a,b] of [[.04,.458],[.492,.919]]){
      const n=lod?4:8,angles=lod?[-1,0,1]:[-1,-.71,-.09,.65,1];
      const rows=Array.from({length:n+1},(_,i)=>{
        const t=mix(a,b,i/n),f=sin(PI*i/n),r=rad(t);
        return angles.map(v=>{
          const p=centre(t+.009*sin(v*2+t*34));
          const angle=(.27+.38*f+.17*sin(37*t+ar)+.068*cos(t*64))*v+.226*sin(19*t+ar)+.098*cos(38*t);
          const rim=i===0||i===n||abs(v)===1;
          const s=rim?r*(lod?.74:.91):r+.018+.011*sin(t*34+v*2);
          return at(p,[0,cos(angle),sin(angle)],s);
        });
      });
      rvSnowSheet(rows,Y,(r,c)=>!r||r===n||abs(angles[c])===1?-.1:.94,bark);
    }
  });
  return farKit([[build,30],[build,Infinity]]);
}
// Stumps: one snapped by wind, jagged, one sawn flat by whoever cut the shelter's wood.
function birchStumpKit(name,sawn){
  const build=lod=>aside(farSeed('pale-wood:'+name),()=>{
    const R=rnd(.14,.24),h=sawn?rnd(.28,.45):rnd(.6,1.3),ar=rnd(0,40);
    const bark=pwBark(rnd(.85,1)),heart=tint(sawn?0x957f62:0x372922),rim=tint(sawn?0xb79d74:0x988267);
    // Carry the bark right up to the fracture. The ridges run up one
    // side of the break and fold inward around a dark, recessed core.
    const K=lod?8:24,base=h-(sawn?.035:.19),top=[0,h-(sawn?0:.095),0];
    birchTube([0,-.23,0],[0,base,0],R*1.34,R,bark,K,.03,base+.26,ar);
    const fracture=[.032,.136,.17,.092,.048,.023,.016,.011,.007,.062,.051,.023,
      .003,.026,.012,.064,.16,.031,.14,.11,.259,.246,.089,.024];
    const rings=Array.from({length:K},(_,i)=>{
      const j=i*24/K,a=i*TAU/K,d=dir(a);
      const y=sawn?h:h+fracture[j]-.049+.053*cos(a+.62);
      const r=sawn?R:R*(.97+.033*sin(7*a));
      return {d,root:at([0,base,0],d,R),edge:at([0,y,0],d,r),
        lip:at([0,y-(sawn?0:.019),0],d,.83*r),
        core:at([0,sawn?h:h-.079,0],d,.59*r)};
    });
    for(let i=0;i<K;i++){
      const a=rings[i],b=rings[(i+1)%K],u=ar+i*R*TAU/K,v=ar+(i+1)*R*TAU/K;
      const skin=(p,n,t)=>V(p,n,p[1]+.26,t,bark,BIRCH);
      skin(a.root,a.d,u);skin(a.edge,a.d,u);skin(b.edge,b.d,v);
      skin(a.root,a.d,u);skin(b.edge,b.d,v);skin(b.root,b.d,v);
      const cut=(p,q,r,c)=>{
        const n=norm(cross(sub(q,p),sub(r,p)));
        for(const k of [p,q,r])V(k,n,k[0]*.47,k[2]*.45,c,END_GRAIN);
      };
      cut(a.edge,a.lip,b.edge,rim);cut(a.lip,b.lip,b.edge,rim);
      const grain=sawn?heart:mul(rim,.54+.31*sin(i*7));
      cut(a.lip,a.core,b.lip,grain);cut(a.core,b.core,b.lip,grain);
      // Fine radial splits interrupt the rings of the sawn heart.
      if(sawn&&!lod&&[3,9,16].includes(i)){
        const p=lerp(a.core,b.core,.108);
        cut(top,b.core,p,heart);cut(top,p,a.core,pwDark);
      }else cut(top,b.core,a.core,heart);
    }
    if(!lod)for(let j=0;j<5;j++){
      const d=dir(j/5*TAU+rnd(-.33,.33)),side=cross(Y,d);
      const knee=at([0,.046,0],d,R*1.41);
      skip(2);
      const toe=at(at([0,-.151,0],d,R*rnd(2.1,3.4)),side,R*.41*sin(j*3));
      farSweep([at([0,.192,0],d,R*.67),knee,toe],[R*.46,R*.258,.016],5,tint(0x74645b));
    }
    if(sawn&&!lod){
      // A cap of powder on the lee edge, leaving the cut readable.
      const rows=Array.from({length:7},(_,i)=>{
        const d=dir(.16+.41*i),peak=i===0||i===6?-.013:.008+.015*sin(i*.5);
        return [[.37+.16*sin(i*2),-.009],[.697,peak],[.89,peak*.82],[.972,-.004]]
          .map(([r,y])=>at(at(top,d,R*r),Y,y));
      });
      rvSnowSheet(rows,Y,(i,j)=>!i||i===6||!j||j===3?-.12:1,rim);
    }
  });
  return farKit([[build,30],[build,Infinity]]);
}

// ---- Lamps: storm lanterns, hung from a hook at p. lit ones carry a lamp of their own.
const pwIron=tint(0x262422),pwTin=tint(0x45433f);
function pwLantern(p,lit,glow=1){
  const o=add(p,[0,-.42,0]);
  // Turn the rims back into the globe. From below the eaves the
  // underside of the cowl and the amber foot of the glass both show.
  lathe(o,[[0,0],[.074,.004],[.08,.045],[.047,.069]],10,pwTin,IRON);
  const glass=lit?[tint(0xc55d25),tint(0xffc175,1.96),tint(0xffb56a,1.64),tint(0x974223)]:null;
  weatheredTurn(o,[[.05,.065],[.074,.12],[.074,.18],[.042,.235]],10,
    lit?j=>glass[j]:tint(0x2c3134),lit?LAMP:GLASS);
  lathe(add(o,[0,.235,0]),[[.038,-.006],[.068,0],[.058,.03],[.02,.075],[.012,.1],[0,.104]],10,pwTin,IRON);
  // The guards bow out to clear the glass. The bail bears on a
  // cross pin through the cowl, just above the folded brass rim.
  for(let j=0;j<4;j++){
    const d=dir(j*PI/2+.4),pin=(r,h)=>at(at(o,d,r),Y,h);
    farSweep([pin(.07,.042),pin(.089,.105),pin(.084,.188),pin(.058,.241)],
      [.004,.004,.004,.004],4,pwIron,IRON);
  }
  lathe(o,[[.054,.232],[.07,.235],[.07,.241],[.06,.242]],10,tint(0x956c40),BRASS);
  aside(farSeed('wood/hinge'),()=>tube(add(o,[-.069,.249,0]),add(o,[.069,.249,0]),.009,.009,pwTin,IRON,5,true));
  farMoulding([add(o,[-.064,.249,0]),add(o,[-.05,.36,0]),p,add(o,[.05,.36,0]),add(o,[.064,.249,0])],.005,pwIron,IRON,4);
  return lit?farLight(add(o,[0,.13,0]),[5.6*glow,3*glow,1.35*glow],13):null;
}
// A fold crosses several strips. Share the tangent there so a
// lantern does not catch the two halves of a quad differently.
function pwRibbon(cols,rows,point,out,cloth,edge=cloth){
  const grid=Array.from({length:rows+1},(_,r)=>
    Array.from({length:cols+1},(_,c)=>point(c,r/rows)));
  rvSheet(grid,out,(r,c)=>!c||c===cols?edge:cloth,BROCADE,(r,c)=>[c/cols,r/rows]);
}
// The gate and the fork in the paths share a brass knop and a strip
// of old red cloth. The cloth falls beside the post, away from the
// trail. The hem splits where it has caught on the bark.
function pwPostTrim(top,arm){
  const brass=tint(0xa87947),across=cross(arm,Y);
  const P=(s,h,d=0)=>at(at(at(top,arm,s),Y,h),across,d);
  lathe(P(0,-.016),[[.038,0],[.079,0],[.086,.039],[.049,.096],[.069,.145],[0,.281]],6,pwTin,IRON);
  lathe(P(0,.033),[[.067,0],[.086,0],[.077,.024],[.056,.024]],6,brass,BRASS);
  skip(2);
  const scroll=[];
  for(let i=0;i<=11;i++){
    const f=i*.413,r=.218-.014*i;
    scroll.push(P(.214-r*cos(f),-.341+r*sin(f)));
  }
  farMoulding(scroll,.016,pwTin,IRON,4);
  const p=scroll.at(-1);
  tube(at(p,across,-.032),at(p,across,.032),.027,.026,brass,BRASS,6,true);
  const cloth=tint(0x792633);
  tube(P(0,-.872),P(0,-.658),.071,.067,cloth,BROCADE,7);
  for(const h of [-.91,-.663]){
    tube(P(0,h),P(0,h+.042),.079,.074,pwTin,IRON,7,true);
  }
  const ends=[.791,.73,.499,.41,.67,.598];
  lathe(P(0,-.719),[[.065,0],[.078,.007],[.077,.026],[.063,.032]],7,brass,BRASS);
  pwRibbon(5,7,(i,t)=>{
    const h=.536*t+(ends[i]-.536)*t*t*t;
    return P((i-2.5)*.033+.072*t,-.702-h,.067+.093*t+.033*sin(t*5+i)*t);
  },across,cloth,tint(0x9e513b));
  // The arm and the knee are strapped through the lamp post.
  for(const h of [-.079,-.54]){
    lathe(P(0,h-.038),[[.046,0],[.073,.008],[.076,.066],[.05,.074]],7,pwTin,IRON);
    tube(P(0,h,-.086),P(0,h,.086),.019,.017,brass,BRASS,6,true);
  }
}

// Wet treads lose their sharp upper edges first. Carry the grain
// round both bevels and cut the growth rings across the ends.
function pwBoard(a,b,height,width,col){
  const u=norm(sub(b,a)),side=norm(cross(u,Y)),up=cross(side,u),L=hypot(...sub(b,a));
  const h=height*.5,w=width*.5,s=rnd(0,8),t=rnd(0,8),cut=.007+.003*s/8;
  const edges=[[-w,-h],[-w,h-cut],[-w+cut,h],[w-cut,h],[w,h-cut],[w,-h]];
  const ring=p=>edges.map(([x,y])=>at(at(p,side,x),up,y));
  const A=ring(a),B=ring(b);
  for(let i=0;i<6;i++){
    const j=(i+1)%6,d=sub(A[j],A[i]);
    const shade=i===1||i===3?mul(col,1.16):col;
    face(A[i],B[i],B[j],A[j],norm(cross(d,u)),shade,WOOD,L,hypot(...d),s,t+3+edges[i][0]+w);
  }
  const end=mul(col,.83);
  for(const [R,n] of [[A,mul(u,-1)],[B,u]])for(let i=1;i<5;i++){
    for(const k of R===A?[0,i+1,i]:[0,i,i+1]){
      const [x,y]=edges[k];
      V(R[k],n,y+(s-4)*.035,x+(t-4)*.035,end,END_GRAIN);
    }
  }
}

// Four facets on a hand-forged nail head. Drive all four corners
// into the tread, including on the slightly tilted bridge planks.
function pwNail(head,u,v,iron,out=Y){
  const p=at(head,out,-.005),rim=[sub(sub(p,u),v),sub(add(p,u),v),add(add(p,u),v),add(sub(p,u),v)];
  for(let k=0;k<4;k++)rvFacet(rim[k],rim[(k+1)%4],head,out,iron,IRON);
}

// A lantern on a crooked birch pole by a path, its arm reaching over the track.
function pwLanternPost(x,z,toward,lit){
  const g=farGround(x,z),a=atan2(toward[1]-z,toward[0]-x),arm=[cos(a),0,sin(a)];
  const top=[x,g+2.5,z];
  birchTube([x,g-.3,z],top,.075,.055,pwBark(.78),8,0,2.8,rnd(0,40));
  const end=add(top,mul(arm,.62));end[1]-=.05;
  aside(farSeed('wood/post'+x),()=>pwPostTrim(top,arm));
  beam(add(top,[0,-.08,0]),end,.05,.06,tint(0x5a4a3a),WOOD);
  beam(add(top,[0,-.55,0]),at(add(top,[0,-.074,0]),arm,.42),.04,.04,tint(0x5a4a3a),WOOD);
  tube(at(end,arm,-.03),add(at(end,arm,-.03),[0,-.08,0]),.006,.006,pwIron,IRON,4);
  farPillar(x,z,.12);
  return pwLantern(add(at(end,arm,-.03),[0,-.08,0]),lit);
}

// ---- Where things may stand: how far from the nearest path (the wood's own and phase
// 1's), as a raster over the wood and the ravine round it.
function pwKeepOff(){
  const x0=-76,z0=-232,s=.5,nx=244,nz=184,grid=new Float32Array(nx*nz).fill(9);
  const tracks=[...Object.values(pwTracks),farTracks.wood,farTracks.shore,farTracks.ravine,farTracks.halt];
  for(const t of tracks)for(let k=1;k<t.length;k++){
    const [ax,az]=t[k-1],[bx,bz]=t[k],R=6;
    const i0=max(0,floor((min(ax,bx)-R-x0)/s)),i1=min(nx-1,Math.ceil((max(ax,bx)+R-x0)/s));
    const j0=max(0,floor((min(az,bz)-R-z0)/s)),j1=min(nz-1,Math.ceil((max(az,bz)+R-z0)/s));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const d=segmentDistance(x0+i*s,z0+j*s,ax,az,bx,bz),q=j*nx+i;
      if(d<grid[q])grid[q]=d;
    }
  }
  return (x,z)=>{const i=Math.round((x-x0)/s),j=Math.round((z-z0)/s);return i<0||j<0||i>=nx||j>=nz?9:grid[j*nx+i]};
}
// Distance from the ravine's middle line (north positive) and its half width there.
function pwRavine(x,z){const i=rvIndex(x);return [(z-RV.z[i])*RV.tx[i],RV.w[i]]}
// How thick the birches grow: thickest about the wood's heart, thinning to its edges,
// opening in a few glades, and a fringe of them along both lips of the ravine.
function pwDensity(x,z){
  const e=hypot((x+8)/40,(z+176)/33);
  let dn=(1-smooth(.72,1.1,e))*(1-.85*smooth(.6,.74,farFbm(x*.045+2,z*.045-6,2)));
  const [d,w]=pwRavine(x,z),q=abs(d)-w;
  if(q>0&&q<6)dn=max(dn,.55*(1-smooth(3,6,q))*(1-smooth(26,36,x))*(1-smooth(-58,-66,x)));
  return dn;
}
const pwBrookDistance=(x,z)=>{let b=9;for(let k=1;k<PW.brook.length;k++)b=min(b,segmentDistance(x,z,...PW.brook[k-1],...PW.brook[k]));return b};
// Clear of the shelter, the high seat, the spring, the brook, the fallen birch and the
// bridgeheads, by at least r more than they need.
function pwClear(x,z,r){
  if(hypot(x-PW.shelter[0],z-PW.shelter[1])<4.6+r)return false;
  if(hypot(x-PW.seat[0],z-PW.seat[1])<3+r)return false;
  if(hypot(x-PW.spring[0],z-PW.spring[1])<2.2+r)return false;
  if(pwBrookDistance(x,z)<1.1+r)return false;
  const [s,l]=pwLocal(PW_LOG,x,z);
  if(s>-3.5&&s<PW_LOG.len+4&&abs(l)<2.2+r)return false;
  const [bs,bl]=pwLocal(PW_BRIDGE,x,z);
  if(abs(bs)<8+r&&abs(bl)<2.6+r)return false;
  const [d,w]=pwRavine(x,z);
  return abs(d)>w+.5+r*.5;
}

function woodBuild(){
  const keep=pwKeepOff();
  // Birches: three sizes of single stem in several shapes, coppiced clumps, dead and
  // snapped ones, saplings, and one old veteran by the path.
  const tall=[birchKit('tall-a',{H:19,R:.24,crown:.5}),birchKit('tall-b',{H:17.5,R:.21,crown:.46,lean:.07}),birchKit('tall-c',{H:20.5,R:.27,crown:.55})];
  const mid=[birchKit('mid-a',{H:13,R:.15,crown:.42}),birchKit('mid-b',{H:11.5,R:.13,crown:.38,lean:.09})];
  const pole=birchKit('pole',{H:8.5,R:.075,crown:.4,u0:.9}),clump=birchKit('clump',{H:13,R:.12,stems:4,crown:.45});
  const snag=birchKit('snag',{H:15,R:.2,dead:1,broken:1,crown:.45});
  const saplings=[birchKit('sapling-a',{H:3.6,R:.03,sapling:true,crown:.3,u0:.6},[7,30],false),birchKit('sapling-b',{H:2.5,R:.022,sapling:true,crown:.25,u0:.6},[7,30],false)];
  const veteran=birchKit('veteran',{H:21,R:.46,crown:.5,u0:-1.4,veteran:true},[14,50,Infinity]);
  const vet=[-19.5,-183.6];
  farPlace(veteran,vet[0],vet[1],{y:farGround(...vet)-.05,turn:rnd(0,TAU)});
  farPillar(vet[0],vet[1],.62);
  const stands=[vet];
  const step=2.6;
  for(let z=-219;z<-138;z+=step)for(let x=-64;x<36;x+=step){
    const px=x+rnd(0,step),pz=z+rnd(0,step),choice=rnd(),grow=rnd(),turn=rnd(0,TAU),size=rnd(.82,1.16),lr=rnd(-.05,.05),ll=rnd(-.05,.05),tip=rnd();
    const dn=pwDensity(px,pz);
    if(grow>dn*.82)continue;
    if(keep(px,pz)<1.8||!pwClear(px,pz,.4)||hypot(px-vet[0],pz-vet[1])<3.6)continue;
    const [d,w]=pwRavine(px,pz),q=abs(d)-w;
    let kit,R;
    if(choice<.52){kit=tall[floor(choice/.52*3)%3];R=.25}
    else if(choice<.76){kit=mid[floor(choice*97)%2];R=.15}
    else if(choice<.87){kit=pole;R=.08}
    else if(choice<.92){kit=clump;R=.34}
    else {kit=snag;R=.21}
    // Along the lips the birches lean out over the drop.
    const lean=q<4&&tip<.6?[lr,-Math.sign(d)*mix(.06,.24,tip/.6)]:[lr,ll];
    farPlace(kit,px,pz,{y:farGround(px,pz)-.04,turn,scale:size,lean});
    stands.push([px,pz]);
    if(farWalkable(px,pz))farPillar(px,pz,R*size*1.05);
  }
  for(let z=-217;z<-140;z+=2.1)for(let x=-62;x<34;x+=2.1){
    const px=x+rnd(0,2.1),pz=z+rnd(0,2.1),grow=rnd(),k=rnd()<.55?0:1,turn=rnd(0,TAU),size=rnd(.7,1.35);
    const dn=pwDensity(px,pz),glade=1-smooth(.2,.5,dn);
    if(grow>dn*.16+.22*glade*smooth(.05,.15,dn+pwDensity(px+6,pz)+pwDensity(px-6,pz)))continue;
    if(keep(px,pz)<1.3||!pwClear(px,pz,.1))continue;
    farPlace(saplings[k],px,pz,{turn,scale:size,lean:[rnd(-.08,.08),rnd(-.08,.08)]});
  }
  // The floor: dead bracken in drifts, frost grass in the glades and along the paths.
  const bracken=brackenKit(),tussocks=[tussockKit('tussock-a',tint(0xbcae8a)),tussockKit('tussock-b',tint(0xa49a7e))];
  PW.plants={keep,bracken,tussocks,saplings};
  for(let i=0;i<4200;i++){
    const x=rnd(-62,34),z=rnd(-214,-142),turn=rnd(0,TAU),size=rnd(.7,1.3),keepIt=rnd();
    const want=(pwDensity(x,z)*.85+.1)*smooth(.4,.58,farFbm(x*.07+9,z*.07+1,2));
    if(keepIt>want||keep(x,z)<1.1||!pwClear(x,z,-.4)||pwBrookDistance(x,z)<1.7)continue;
    farPlace(bracken,x,z,{turn,scale:size});
  }
  for(let i=0;i<3200;i++){
    const x=rnd(-64,36),z=rnd(-216,-140),k=rnd()<.6?0:1,turn=rnd(0,TAU),size=rnd(.7,1.4),keepIt=rnd();
    const t=keep(x,z),dn=pwDensity(x,z),want=.12+.35*(1-dn)*smooth(.02,.2,dn+.05)+.45*(1-smooth(1.2,3.5,t))*smooth(.8,1.2,t);
    if(keepIt>want||t<.85||!pwClear(x,z,-.5))continue;
    farPlace(tussocks[k],x,z,{turn,scale:size});
  }
  // Fallen birches and stumps.
  const logs=[birchLogKit('log-a',5,.17),birchLogKit('log-b',8,.22)];
  const stumps=[birchStumpKit('stump-snapped',false),birchStumpKit('stump-sawn',true)];
  const fallen=[];
  let placed=0;
  for(let i=0;i<200&&placed<26;i++){
    const x=rnd(-56,30),z=rnd(-205,-146),k=rnd()<.55?0:1,turn=rnd(0,TAU),size=rnd(.8,1.2);
    const L=[5,8][k]*size/2,dx=cos(turn)*L,dz=sin(turn)*L;
    if(pwDensity(x,z)<.35||keep(x,z)<L+.8||!pwClear(x,z,L)||stands.some(([a,b])=>segmentDistance(a,b,x-dx,z-dz,x+dx,z+dz)<.6))continue;
    const ya=farGround(x-dx,z-dz),yb=farGround(x+dx,z+dz);
    // The model runs along +X. Match the tested footprint and settle both ends on the slope.
    // farPlace's first lean raises the local +X end for positive angles.
    // Reversing these two heights left the downhill end in mid-air.
    const pitch=atan2(yb-ya,2*L);
    fallen.push([x-dx,z-dz,x+dx,z+dz]);
    farPlace(logs[k],x,z,{y:(ya+yb)/2-.04,turn,scale:[size/cos(pitch),size,size],lean:[pitch,0]});
    if(farWalkable(x,z))farWall(x-dx,z-dz,x+dx,z+dz,[.17,.22][k]*size*2,min(ya,yb)-1,max(ya,yb)+.45*size);
    placed++;
  }
  for(let i=0;i<60;i++){
    const x=rnd(-58,30),z=rnd(-206,-146),sawn=hypot(x-PW.shelter[0],z-PW.shelter[1])<16&&rnd()<.7,turn=rnd(0,TAU),size=rnd(.8,1.25);
    if(pwDensity(x,z)<.3||keep(x,z)<1.4||!pwClear(x,z,.3))continue;
    if(stands.some(([a,b])=>hypot(a-x,b-z)<.72)||fallen.some(log=>segmentDistance(x,z,...log)<.605))continue;
    farPlace(stumps[sawn?1:0],x,z,{turn,scale:size});
    stands.push([x,z]);
    if(farWalkable(x,z))farPillar(x,z,.222*size);
  }
  // A few grey boulders the wood grew round.
  const rocks=[pwSeeded('rock-a',farRockKit([.9,.55,.75],tint(0x5f5c57))),pwSeeded('rock-b',farRockKit([.45,.3,.5],tint(0x67635c)))];
  for(let i=0;i<70;i++){
    const x=rnd(-60,32),z=rnd(-210,-144),k=rnd()<.4?0:1,turn=rnd(0,TAU),size=rnd(.7,1.4);
    if(keep(x,z)<2||!pwClear(x,z,1)||stands.some(([a,b])=>hypot(a-x,b-z)<(k?.46:.85)*size+.214))continue;
    farPlace(rocks[k],x,z,{y:farGround(x,z)-.1*size,turn,scale:size});
    if(k===0&&farWalkable(x,z))farPillar(x,z,.8*size);
  }
  // Lanterns along the walk through the wood, and a dark one where the rim path ends at
  // the fallen birch.
  pwLanternPost(-14.2,-170.4,[-12.6,-171.8],true);
  pwLanternPost(-7.6,-183.6,[-9.4,-185.6],true);
  pwLanternPost(-43.6,-197.2,[-45.2,-198.8],false);
  woodBrook(keep);
  woodSignpost();
  pwShelter();
  pwHighSeat();
  aside(farSeed('wood/floor'),()=>pwFloor(keep,stands));
  aside(farSeed('wood/antlers'),pwStag);
  aside(farSeed('wood/bier'),pwBier);
  // The two turns away from the footbridge have matching sentries.
  aside(farSeed('wood/crows'),()=>{
    pwCrow(-31.394,-196.326,-.595);
    pwCrow(3.783,-190.255,-2.68);
  });
}

// ---- Shared pieces for the built things.
const pwGrey=tint(0x8a8379),pwPlank=tint(0x6e6152),pwDark=tint(0x3c3229),pwSnow=tint(0xe4e8ee),pwIce=tint(0xbcd2dc);
// A peeled log, weathered grey, from a to b.
const pwLogPiece=(a,b,r,k=1)=>tube(a,b,r,r*.94,mul(pwGrey,k*rnd(.85,1.1)),WOOD,7,true);
// An icicle hanging from p, l long.
const pwIcicle=(p,l,r)=>tube(p,add(p,[rnd(-.02,.02),-l,rnd(-.02,.02)]),r,.002,mul(pwIce,rnd(.85,1.1)),ICE,4);
// A flat floor over a rectangle in a frame F (s from s0 to s1, lat from l0 to l1), at
// height fn(s).
function pwFrameFloor(F,s0,s1,l0,l1,fn){
  const corners=[[s0,l0],[s0,l1],[s1,l0],[s1,l1]].map(([s,l])=>pwAt(F,s,l));
  const xs=corners.map(c=>c[0]),zs=corners.map(c=>c[1]);
  farFloor((x,z)=>{const [s,l]=pwLocal(F,x,z);return s>=s0&&s<=s1&&l>=l0&&l<=l1?fn(s,l):null},
    [min(...xs),max(...xs),min(...zs),max(...zs)]);
}
// The x, z of a point in frame F and its world position at height y.
const pwP=(F,s,lat,y)=>{const [x,z]=pwAt(F,s,lat);return [x,y,z]};

// A stag's skull strapped to a peeled pole. Look through the antlers
// on the way into the wood. The knockers underneath are hollow tines,
// strung to a line and weighted with brass and worn red thread.
function pwStag(){
  const path=pwTracks.walk,k=3,[x,z]=path[k],g=farGround(x,z);
  const n=norm([path[k-1][0]-path[k+1][0],0,path[k-1][1]-path[k+1][1]]),u=cross(Y,n);
  const p=(a,h,d=0)=>at(at([x,g+h,z],u,a),n,d);
  const brass=tint(0xbf975d),bone=tint(0xd1be9c),red=tint(0x7a2831),pitch=tint(0x171315);
  const antler=tint(0x987651),leather=tint(0x453123);
  const bar=3.03;
  pwLogPiece(p(-2.12,bar),p(2.12,bar),.11);
  for(const s of [-1,1]){
    const a=1.64*s,tip=p(a,bar+.34,-.113),foot=p(a,0,-.113);
    foot[1]=farGround(foot[0],foot[2])-.21;
    birchTube(foot,tip,.126,.092,pwBark(.88),9,0,tip[1]-foot[1],rnd(0,38));
    farPillar(foot[0],foot[2],.14);
    lathe(at(tip,Y,-.034),[[.071,0],[.106,0],[.108,.051],[.074,.127],[.089,.172],[0,.414]],8,pwIron);
    pwLogPiece(p(a,bar-.759,-.106),p(s*.924,bar,-.039),.068);
    // The straps go over the beam and around the upright.
    for(const t of [-1,1]){
      farMoulding([p(a+.112*t,bar+.14,-.136),p(a+.085*t,bar+.125,.067),
        p(a+.073*t,bar+.042,.119),p(a+.078*t,bar-.098,.089),
        p(a+.11*t,bar-.153,-.145)],.023,leather,CLOTH,5);
      const collar=p(a,bar+t*.139,-.113);
      lathe(collar,[[.084,0],[.107,0],[.11,.031],[.102,.051],[.083,.051]],9,t<0?brass:pwIron,t<0?BRASS:IRON);
    }
    for(const h of [1.1,1.25,1.4,2.14]){
      const r=.092+.034*(bar+.34-h)/(tip[1]-foot[1]);
      lathe(p(a,h,-.113),[[r-.012,0],[r+.008,.004],[r+.007,.11],[r-.013,.114]],
        9,h===2.14?brass:red,h===2.14?BRASS:CLOTH);
      skip(2);
    }
    // Brow, bez and trez tines spring from the beam at actual joints.
    const beamPath=[[.127,3.252,.173,.055],[.27,3.424,.159,.05],[.575,3.54,.044,.042],
      [.81,3.778,-.036,.039],[.921,4.074,.018,.03],[.893,4.286,.149,.016],[.835,4.436,.226,0]];
    const branch=list=>{
      // A continuous ivory tip, with a warmer, darker burr.
      const points=list.map(([x,y,z])=>p(x*s,y,z));
      farSweep(points,list.map(q=>q[3]),6,i=>i===list.length-1?bone:i===list.length-2?lerp(bone,antler,.45):antler,ROCK);
      skip(2*(list.length-2));
    };
    branch(beamPath);
    branch([beamPath[1],[.327,3.585,.387,.032],[.323,3.77,.511,.015],[.29,3.92,.552,0]]);
    branch([beamPath[2],[.54,3.732,.091,.024],[.477,3.979,.172,0]]);
    branch([beamPath[3],[1.014,3.88,-.08,.026],[1.174,4.111,-.045,.014],[1.202,4.28,.002,0]]);
    branch([beamPath[4],[.757,4.166,-.075,.018],[.67,4.354,-.081,0]]);
    for(let i=0;i<4;i++){
      const o=p(s*(.56+i*.216),bar-.081,.044),end=at(o,Y,-rnd(.19,.532));
      tube(o,end,.006,.006,leather,CLOTH,4);
      const tilt=[rnd(-.015,.03),-.128,rnd(-.029,.024)];
      const q=i%2?add(end,tilt):at(end,Y,-.128);
      if(i%2){
        // A carved tooth, narrowing to a tip and bent in toward the post.
        farSweep([at(end,Y,.005),lerp(end,q,.2),q,at(at(q,u,.019*s),Y,-.054)],
          [.006,.024,.014,0],6,bone,PLASTER);
      }else{
        // Brass cones with rolled mouths, seen from directly below.
        lathe(q,[[0,.09],[.02,.067],[.036,0],[.045,0],[.027,.046],[.021,.123],[0,.133]],
          7,brass,BRASS);
        tube(at(q,Y,.099),at(q,Y,-.014),.005,.012,brass,BRASS,5,true);
      }
      // A knot round the suspension cord and a wrap of old red wool.
      const band=[.01,.07,.22,.27].map(t=>lerp(end,q,t));
      farSweep(band,[.009,.028,.028,.017],6,red,CLOTH);
      aside(farSeed('wood/tine'+i),()=>{
        const v=norm(sub(q,end));
        tube(at(o,Y,.044),at(o,Y,-.018),.012,.014,brass,BRASS,5,true);
        tube(at(end,Y,.014),at(end,v,.008),.009,.014,red,CLOTH,6,true);
      });
    }
  }
  // A taper from the broad forehead to the split nose.
  // The narrowing snout tips out from the timber as it descends.
  const rows=[[3.32,.068,.164,.068],[3.237,.187,.17,.118],[3.101,.209,.201,.126],
    [3.009,.139,.233,.106],[2.9,.087,.29,.099],[2.694,.062,.408,.053],[2.647,.051,.415,.03]];
  const point=([h,w,d,r],j)=>{
    const a=j*TAU/12;
    // Hollow the sides behind the orbits and notch the muzzle.
    if(h===3.101&&j>0&&j<6&&j!==3)d-=.031;
    if(h===2.647&&j===3)h+=.026;
    return p(w*cos(a),h,d+r*sin(a));
  };
  const grain=Array.from({length:72},()=>mul(bone,rnd(.89,1)));
  rvSheet(rows.map(row=>Array.from({length:13},(_,i)=>point(row,i))).reverse(),
    null,(r,c)=>grain[min(r,5)*12+c%12],ROCK,(r,c)=>[c*.028,r*.044]);
  for(const [row,s] of [[rows[0],1],[rows.at(-1),-1]]){
    for(let j=0;j<12;j++){
      rvFacet(p(0,row[0],row[2]),point(row,j+s),point(row,j),mul(Y,s),bone,PLASTER);
    }
  }
  for(const s of [-1,1]){
    // Sloping, slightly uneven eye sockets. A flared rim returns
    // into the forehead above the brow and descends to a dark bowl.
    const socket=p(s*.129,3.139,.253),v=norm(at(at(n,u,.66*s),Y,-.317));
    const w=norm(cross(Y,v)),brow=cross(v,w);
    const orbit=(i,r,d)=>{
      const a=TAU*i/10;
      return at(at(at(socket,w,r*cos(a)),brow,r*(.813*sin(a)+.084*s*cos(2*a))),v,d+.004*sin(a*3));
    };
    for(let i=0;i<10;i++){
      const a=orbit(i,.057,.046),b=orbit(i+1,.057,.046);
      const c=orbit(i,.046,.043),d=orbit(i+1,.046,.043);
      rvQuad(a,b,orbit(i+1,.091,-.029),orbit(i,.091,-.029),sub(a,socket),bone,PLASTER);
      rvQuad(a,b,d,c,v,bone,PLASTER);
      rvFacet(c,d,at(socket,v,.026),v,pitch,PLASTER);
    }
    skip(4);
    farSweep([p(.067*s,3.218,.248),p(.157*s,3.189,.297),p(.208*s,3.128,.252),p(.176*s,3.101,.198)],
      [.017,.022,.019,.009],5,bone,PLASTER);
    skip(2);
    tube(p(.022*s,2.699,.455),p(.032*s,2.831,.402),.012,.006,pitch,PLASTER,5);
    farSweep([p(.161*s,3.094,.265),p(.149*s,2.966,.325),p(.072*s,2.885,.349),p(.052*s,2.84,.308)],
      [.026,.019,.015,.004],5,bone,PLASTER);
    skip(2);
  }
  aside(farSeed('wood/stag-mount'),()=>{
    // A timber saddle under the skull and wrought staples through
    // the beam. The bridge between bone and wood shows from behind.
    tube(p(0,3.103,-.041),p(0,3.103,.182),.116,.105,pwDark,WOOD,9,true);
    for(const s of [-1,1]){
      tube(p(.082*s,3.061,-.139),p(.082*s,3.061,.138),.02,.014,pwTin,IRON,6,true);
      const horn=norm(sub(p(.27*s,3.424,.159),p(.127*s,3.252,.173)));
      const start=p(.127*s,3.252,.173);
      farSweep([.061,.077,.115,.125].map(t=>at(start,horn,t)),[.045,.061,.061,.043],9,brass,BRASS);
    }
    tube(p(1.953,bar-.054),p(1.953,bar-.124),.023,.01,pwIron,IRON,6,true);
  });
  pwLantern(p(1.953,bar-.104),true,.57);
}

// A cast raven, the feathers picked out in blue-black enamel, on
// the sawn-off posts beside the hunter's tracks. The birds face in
// opposite directions but both heads turn to look down the paths.
function pwCrow(x,z,a){
  const base=[x,farGround(x,z),z],up=1.558,v=dir(a),u=cross(v,Y);
  const point=(s,h,d=0)=>at(at(at(base,v,s),Y,h+up),u,d);
  const black=tint(0x252129),plume=tint(0x34333f),wing=tint(0x383642),gold=tint(0xad8150);
  tube(at(base,Y,-.187),point(0,-.078),.116,.098,pwDark,WOOD,7,true);
  farPillar(x,z,.118);
  for(const h of [-1.383,-.483,-.174]){
    // A broad lead-in and return seat each ferrule on the taper.
    lathe(point(0,h),[[.087,0],[.118,0],[.122,.039],[.114,.058],[.086,.058]],7,pwIron);
    lathe(point(0,h+.011),[[.115,0],[.126,0],[.126,.02],[.113,.02]],7,gold,BRASS);
    skip(2);
  }
  lathe(point(0,-.117),[[.102,0],[.152,.057],[.163,.094],[.154,.122],[0,.122]],9,pwTin);
  tube(point(-.028,.14),point(.119,.304),.074,.102,black,IRON,9,true);
  lump(point(-.028,.205),[.117,.124,.114],black,IRON,9,5,.055);
  // Sweep the layered feathers down into a fan at the end of the tail.
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const base=point(.061,.246-j*.013,s*(.05+j*.011));
      const tail=point(-.37+j*.045,.026+j*.027,s*(.013+j*.016));
      const ridge=norm(cross(sub(tail,base),u));
      // A raised ridge down each quill. The barbs turn out around
      // the belly and draw together at the tips of the primaries.
      let prev;
      for(const [t,w,h,arc] of [[0,.013,.025,0],[.34,.021,.043,.038],[.82,.016,.028,.013],[.958,.01,.017,.003]]){
        const p=at(lerp(base,tail,t),u,s*arc);
        const row=[at(p,u,-s*w),at(p,ridge,h),at(p,u,s*w),at(p,ridge,-h)];
        if(prev)for(let k=0;k<4;k++){
          const i=(k+1)%4,a=prev[k],b=prev[i];
          const n=norm(sub(lerp(row[k],row[i],.5),p));
          face(a,b,row[i],row[k],n,j%2?plume:wing,IRON);
        }
        prev=row;
      }
      for(let k=0;k<4;k++)rvFacet(prev[k],prev[(k+1)%4],tail,sub(tail,base),plume,IRON);
      skip(2);
    }
    tube(point(.027,.009,.044*s),point(-.01,.13,.047*s),.014,.021,black,IRON,5);
    for(const t of [-1,0,1])tube(point(.027,.016,.044*s),point(.115,.009,.044*s+.022*t),.008,.004,pwTin,IRON,4);
  }
  const head=point(.138,.365),b=dir(a+.394),eye=cross(b,Y);
  lump(head,[.077,.087,.076],plume,IRON,9,5,.019);
  const beak=at(at(head,b,.137),Y,-.024);
  tube(at(head,b,.035),beak,.047,.019,pwIron,IRON,7);
  tube(beak,at(at(head,b,.192),Y,-.063),.021,0,pwIron,IRON,7);
  for(const s of [-1,1]){
    const p=at(at(head,Y,.018),b,.026);
    tube(at(p,eye,.063*s),at(p,eye,.079*s),.017,.012,gold,BRASS,6,true);
    tube(at(p,eye,.078*s),at(p,eye,.082*s),.009,.008,tint(0x8f1e21),GARNET,7,true);
    lump(at(p,eye,.082*s),[.006,.006,.006],[.66,.038,.017],LAMP,6,4,0);
  }
  // A scrap of ribbon hangs on the brass tack on the path side.
  const out=u[2]>0?mul(u,-1):u;
  const t=at(point(0,-.261),out,.114);
  pwRibbon(4,6,(i,j)=>at(at(at(t,v,(i-2)*.042+.071*j),Y,-j*(.531+i*.058)),
    out,.035*sin(j*8+i)*j+.052*j),out,tint(0x81283c));
  tube(at(t,out,-.048),at(t,out,.018),.032,.026,gold,BRASS,7,true);
}

// On the path looping back from the fallen tree someone has left a
// funeral sledge. Both runners follow the fall of the bank. The pall
// folds over the tapered coffin lid and trails down one side.
function pwBier(){
  const x=-26,z=-218,l=1.16,ya=farGround(x-l,z),yb=farGround(x+l,z);
  const u=[1,(yb-ya)/(2*l),0],o=[x,(ya+yb)/2,z];
  const p=(a,h,b=0)=>at(at(at(o,u,a),Y,h),Z,b);
  const ebony=tint(0x30201e),brass=tint(0xba9253),red=tint(0x7e2033),silk=tint(0xc99b59);
  // Mitre the runners in elevation and the coffin mouldings in plan.
  // Both use the bank's incline. One section at a bend replaces two
  // overlapping boards and the hidden end grain between them.
  const trim=(path,point,w,d,col,mat,offset=0,closed=false)=>{
    const count=path.length,steps=closed?count:count-1;
    const across=path.slice(0,steps).map(([x,y],i)=>{
      const [a,b]=path[(i+1)%count];
      return norm([y-b,a-x,0]);
    });
    const rows=path.map(([x,y],i)=>{
      const a=across[i-1]||(closed?across.at(-1):across[0]),b=across[i]||a;
      const joint=mul(add(a,b),1/(1+dot(a,b)));
      const at2=(s,t)=>point(x+joint[0]*(offset+w*s),y+joint[1]*(offset+w*s),d*t);
      return [at2(-.5,-.5),at2(.5,-.5),at2(.5,.5),at2(-.5,.5),at2(0,0)];
    });
    const panel=(a,b,c,d,inside,material,length,width,s=0,t=0)=>{
      const n=norm(cross(sub(b,a),sub(d,a)));
      face(a,b,c,d,dot(n,sub(a,inside))<0?mul(n,-1):n,col,material,length,width,s,t);
    };
    let s=rnd(0,8),t=rnd(0,8);
    skip((steps-1)*2);
    for(let i=0;i<steps;i++){
      const a=rows[i],b=rows[(i+1)%count],length=hypot(...sub(b[4],a[4]));
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        panel(a[j],b[j],b[k],a[k],a[4],mat,length,j%2?d:w,s,t+j);
      }
      s+=length;
    }
    if(!closed)for(const i of [0,count-1]){
      const [a,b,c,e]=rows[i];
      panel(a,b,c,e,rows[i?i-1:1][4],mat===WOOD?END_GRAIN:mat,w,d);
    }
  };
  farBox(x-1.33,x+1.58,z-.54,z+.54,min(ya,yb)-.25,max(ya,yb)+1.06);
  for(const s of [-1,1]){
    const b=.41*s;
    const runner=[[-1.324,.14],[-1.103,.054],[1.118,.054],[1.363,.138],[1.548,.33],[1.564,.48],[1.452,.554],[1.377,.501]];
    const rail=(x,h,z)=>p(x,h,b+z);
    trim(runner,rail,.121,.078,pwDark,WOOD);
    trim(runner,rail,.019,.081,pwIron,IRON,-.057);
    for(const a of [-.97,0,.97]){
      beam(p(a,.092,b),p(a,.336,b),.093,.09,pwGrey);
      tube(p(a,.212,b),p(a,.212,b+s*.053),.025,.016,brass,BRASS,6,true);
    }
    beam(p(-1.347,.333,b),p(1.31,.333,b),.091,.097,pwDark);
  }
  for(let i=-6;i<=6;i++)beam(p(i*.189,.39,-.501),p(i*.189,.39,.501),.058,.183,mul(pwPlank,rnd(.72,1.06)));
  const rim=[[-1.03,-.242],[-.57,-.397],[1.037,-.216],[1.037,.216],[-.57,.397],[-1.03,.242]];
  for(const [h,w,t,col] of [[.614,.397,.043,ebony],[.447,.059,.071,pwDark],[.805,.062,.09,pwDark],[.764,.021,.054,brass]])
    trim(rim,(x,z,y)=>p(x,h+y,z),t,w,col,col===brass?BRASS:WOOD,0,true);
  for(let i=0;i<rim.length;i++){
    const [a,b]=rim[i],[c,d]=rim[(i+1)%rim.length];
    const n=norm([-u[1],1,0]);
    for(const q of [p(0,.831),p(c,.831,d),p(a,.831,b)])V(q,n,dot(q,u),q[2],ebony,WOOD);
  }
  for(const s of [-1,1])for(const a of [-.326,.667]){
    const b=s*(.397-(a+.57)*.181/1.607+.052);
    for(const e of [-1,1]){
      const q=p(a+e*.092,.63,b-e*.0104*s);
      tube(at(q,Z,-.041*s),at(q,Z,.029*s),.033,.026,brass,BRASS,7,true);
    }
    farMoulding([p(a-.092,.63,b+.032*s),p(a-.09,.556,b+.047*s),
      p(a+.091,.55,b+.026*s),p(a+.092,.63,b+.017*s)],.012,brass,BRASS,5);
  }
  const folds=i=>{
    const a=.034+i*.077,f=.021*sin(i*2.3),b=.394-.112*a;
    return [p(a,.717,-b-f*.4),p(a,.848,-b),p(a,.862+f,0),p(a,.852,b),p(a,.542,b+.015+f),
      p(a,.446,.526+f),p(a-.034,.18+.053*sin(i*.573),.571+f)];
  };
  // The braid runs without a seam over the lid and down the near
  // side. Use the fold's own normal through both turns of the pall.
  const cloth=Array.from({length:8},(_,i)=>folds(7-i));
  rvSheet(cloth,null,r=>!r||r===7?silk:red,BROCADE,(r,c)=>[r/7,c/6]);
  for(let i=0;i<cloth.length;i++){
    const length=.09+.018*sin(i*1.3);
    lathe(cloth[i].at(-1),[[0,-length],[.017,.006-length],[.006,-.02],[.013,-.012],[0,.006]],5,silk,CLOTH);
  }
  skip(14);
  // A single spine with shoulders fitted to it, clear of the pall.
  block(p(-.58,.843),mul(u,.461),mul(Y,.026),mul(Z,.058),brass,BRASS);
  skip(2);
  aside(farSeed('bier/mounts'),()=>{
    const trim=tint(0x815531),gold=tint(0xe1c891);
    for(const sign of [-1,1]){
      block(p(-.69,.843,.095*sign),mul(u,.054),mul(Y,.026),mul(Z,.134),brass,BRASS);
      // Mitred corner irons follow the sloping lid and touch both
      // adjacent boards. A thin dark strap locks the runners below.
      for(const [x,z] of [[-1.03,.242],[-.57,.397],[1.037,.216]]){
        const o=p(x,.755,z*sign);
        tube(o,p(x,.839,z*sign),.051,.046,trim,BRASS,7,true);
        tube(p(x,.837,z*sign),p(x,.856,z*sign),.033,.017,gold,BRASS,7,true);
      }
      for(const x of [-1.111,1.036]){
        block(p(x,.329,.41*sign),mul(u,.064),mul(Y,.094),mul(Z,.109),pwIron,IRON);
      }
    }
    tube(p(-.69,.849),p(-.69,.871),.036,.024,gold,BRASS,8,true);
    for(const [x,z] of [[-.768,0],[-.393,0],[-.69,-.125],[-.69,.125]])
      tube(p(x,.855,z),p(x,.862,z),.011,.008,trim,BRASS,6,true);
  });
  // A stranded lamp on a low fork, one of the drag ropes still looped
  // around its foot.
  const f=p(2.281,0,-.221);
  f[1]=farGround(f[0],f[2]);
  tube(at(f,Y,-.116),at(f,Y,1.382),.072,.048,pwPlank,WOOD,7,true);
  farPillar(f[0],f[2],.088);
  const hook=add(f,[-.217,1.305,.134]);
  tube(at(f,Y,1.056),hook,.026,.021,pwPlank,WOOD,5,true);
  pwLantern(hook,true,.441);
  for(const b of [-.41,.41]){
    const rope=[p(1.532,.365,b)];
    for(let j=1;j<=8;j++){
      const t=j/8,q=lerp(rope[0],at(f,Y,.158),t);
      q[1]=max(q[1]-.162*sin(t*PI),farGround(q[0],q[2])+.011);
      rope.push(q);
    }
    farMoulding(rope,.012,tint(0x76593d),CLOTH,4);
  }
}

// ---- The brook: ice over its bed from the spring to the lip, open dark water where
// the spring rises, stones along its banks, and planks where the rim path crosses it.
function woodBrook(keep){
  const [sx,sz]=PW.spring,y=farGround(sx,sz)+.097;
  const pts=[];
  for(let k=1;k<PW.brook.length;k++){
    const [ax,az]=PW.brook[k-1],[bx,bz]=PW.brook[k],n=Math.ceil(hypot(bx-ax,bz-az)/.6);
    for(let i=k===1?0:1;i<=n;i++)pts.push([mix(ax,bx,i/n),mix(az,bz,i/n)]);
  }
  aside(farSeed('wood/brook-ice'),()=>pwBrookIce(y,keep));
  for(let i=0;i<pts.length;i+=2){
    const [x,z]=pts[i],side=rnd()<.5?-1:1,o=rnd(.45,.8),[ax,az]=pts[max(0,i-1)],[bx,bz]=pts[min(pts.length-1,i+1)];
    const edge=i===0?1.431:o;
    const l=hypot(bx-ax,bz-az)||1,sx=x-(bz-az)/l*edge*side,sz=z+(bx-ax)/l*edge*side,r=rnd(.12,.3);
    if(rnd()<.55)lump([sx,farGround(sx,sz)+r*.2,sz],[r,r*.55,r*rnd(.7,1)],tint(0x5d5a55,rnd(.8,1.2)),ROCK,7,4,.14);
  }
  // The spring's pool: ice round a black eye of open water where it wells up.
  aside(farSeed('spring/ice'),()=>pwSpringIce([sx,y,sz]));
  aside(farSeed('spring/windlass'),()=>pwWindlass(sx,y,sz));
  for(let j=0;j<11;j++){
    const a=j/11*TAU+rnd(-.2,.2),d=rnd(1.25,1.6),r=rnd(.14,.34),p=[sx+cos(a)*d,0,sz+sin(a)*d];
    p[1]=farGround(p[0],p[2])+r*.15;
    lump(p,[r,r*.6,r*rnd(.8,1.1)],tint(0x5b5852,rnd(.8,1.15)),ROCK,8,4,.13);
    if(rnd()<.6)for(let m=0;m<3;m++)pwIcicle(add(p,[-cos(a)*r*.8+rnd(-.05,.05),r*.3,-sin(a)*r*.8]),rnd(.05,.16),.008);
  }
  // A tin cup on a stake by the pool, for drinking.
  const stake=[sx+1.7,farGround(sx+1.7,sz+.6),sz+.6];
  tube(add(stake,[0,-.2,0]),add(stake,[0,.9,0]),.025,.02,pwPlank,WOOD,5);
  const cup=add(stake,[.06,.81,0]);
  lathe(cup,[[0,0],[.03,0],[.038,.075],[.034,.08],[.032,.075],[.026,.005],[0,.005]],8,pwTin,IRON);
  aside(farSeed('spring/cup'),()=>{
    farMoulding([[-.035,.061],[-.057,.069],[-.073,.057],[-.073,.027],[-.057,.011],[-.03,.019]]
      .map(([x,y])=>add(cup,[x,y,0])),.004,pwTin,IRON,4);
    const bronze=tint(0x986543);
    lathe(cup,[[.034,.068],[.04,.072],[.04,.078],[.034,.08]],9,bronze,BRASS);
    lathe(at(stake,Y,.89),[[.025,0],[.038,.053],[.023,.081],[0,.147]],7,bronze,BRASS);
    for(const h of [.57,.69,.762])tube(at(stake,Y,h),at(stake,Y,h+.024),.027,.027,pwTin,IRON,6,true);
    farMoulding([[.004,.619],[.07,.491],[.112,.486],[.125,.554],[.087,.768],[.078,.811]]
      .map(([x,h])=>add(stake,[x,h,.016])),.005,bronze,BRASS,4);
  });
  // Where the rim path crosses the brook: three split planks over the ice.
  const rim=pwTracks.rim;
  for(let k=1;k<rim.length;k++)for(let j=1;j<PW.brook.length;j++){
    const [ax,az]=rim[k-1],[bx,bz]=rim[k],[cx,cz]=PW.brook[j-1],[dx,dz]=PW.brook[j];
    const den=(bx-ax)*(dz-cz)-(bz-az)*(dx-cx);
    if(abs(den)<1e-6)continue;
    const t=((cx-ax)*(dz-cz)-(cz-az)*(dx-cx))/den,u=((cx-ax)*(bz-az)-(cz-az)*(bx-ax))/den;
    if(t<0||t>1||u<0||u>1)continue;
    const x=mix(ax,bx,t),z=mix(az,bz,t),l=hypot(bx-ax,bz-az),ux=(bx-ax)/l,uz=(bz-az)/l;
    const ya=farGround(x-ux*1.2,z-uz*1.2),yb=farGround(x+ux*1.2,z+uz*1.2),top=max(ya,yb,farGround(x,z))+.1;
    for(const o of [-.27,0,.27]){
      const a=[x-ux*1.25-uz*o,0,z-uz*1.25+ux*o],b=[x+ux*1.25-uz*o,0,z+uz*1.25+ux*o];
      a[1]=top+rnd(-.015,.015);b[1]=top+rnd(-.015,.015);
      pwBoard(a,b,.06,.24,mul(pwGrey,rnd(.8,1.05)));
    }
    for(const o of [-1.1,1.1]){
      const P=(q,h)=>[x+ux*o-uz*q,top+h,z+uz*o+ux*q];
      beam(P(.5,-.07),P(-.5,-.07),.1,.127,pwDark,WOOD);
      aside(farSeed('brook/sleeper'+o),()=>{
        for(const side of [-1,1]){
          const p=P(side*.447,-.057);
          tube([p[0],min(top-.18,farGround(p[0],p[2])-.15),p[2]],p,.066,.052,pwGrey,WOOD,6,true);
        }
        for(const q of [-.27,0,.27])tube(P(q,.011),P(q,.048),.018,.016,pwTin,IRON,6,true);
      });
    }
    farFloor((px,pz)=>{const s=(px-x)*ux+(pz-z)*uz,q=-(px-x)*uz+(pz-z)*ux;return abs(s)<=1.25&&abs(q)<=.42?top+.03:null},[x-1.6,x+1.6,z-1.6,z+1.6]);
  }
}

// The brook's ice: plates from bank to bank, black where it is clear and white where it is
// full of air, stepping down in little falls, with shelves of snow over its edges and a few
// holes where the water still shows.
function pwBrookIce(pool,keep){
  const L=PW.ice,ice=[],tone=[],banks=[[],[]],holes=[];
  L.forEach(([x,z,h],i)=>{
    // Begin under the pool's outer shelf, leaving the water in the middle of it open.
    if(hypot(x-PW.spring[0],z-PW.spring[1])<1.15)return;
    const [px,pz]=L[max(0,i-1)],[qx,qz]=L[min(L.length-1,i+1)],l=hypot(qx-px,qz-pz),u=[(qx-px)/l,0,(qz-pz)/l],n=[-u[2],0,u[0]];
    const y=ice.length?h:min(h,pool-.017),w=.72+.2*farNoise(x*.8,z*.8),lat=[-1,-.62,-.22,.2,.62,1];
    ice.push(lat.map((t,k)=>at([x,y+(k%5?rnd(-.006,.008):0),z],n,t*w)));
    tone.push(lat.map((t,k)=>pwIceTone(x*2.1+k*.8,z*2.1,abs(t))));
    if(i%14===9)holes.push([[x,y-.012,z],u,i]);
    [1,-1].forEach((s,j)=>{
      // The first row of all dips under the stones of the pool.
      const first=ice.length===1,inner=first?w:w*mix(.5,.98,farNoise(x*1.3+j*7,z*1.3)),last=rnd(2.1,2.5),lift=rnd(.025,.06),t=smooth(.3,.68,farNoise(x*.7+j*5,z*.7));
      const P=(q,e)=>at([x,e,z],n,s*q),soil=(q,t=0)=>{const p=at(P(q,0),u,t);return farGround(p[0],p[2])},over=q=>max(soil(q,-.12),soil(q,.12))+.02;
      // Up over the steps of the bank to its crest, and out on the level ground behind, where it
      // thins to nothing. The path has worn it away down to the soil. Where the ground breaks off
      // into the ravine it ends at that edge and curls over it.
      const lies=smooth(.35,1.1,keep(...at(P(1.6,0),Y,0).filter((_,k)=>k!==1))),worn=mix(-.3,1,lies),trod=(q,h)=>mix(min(h,soil(q)-.03),h,lies);
      const row=[[inner-.03,y-.03],[inner+.03,max(y+lift,over(inner+.03))],[w+.12,max(y+.08,over(w+.12))],[1.36,trod(1.36,max(y,over(1.36)))],[1.7,trod(1.7,max(y-.3,over(1.7)))],[last,max(y-.5,min(soil(last,-.25),soil(last),soil(last,.25))-.01)]];
      let brink=w+.02;
      while(brink<last&&soil(brink+.08)>y-.5)brink+=.08;
      row.forEach((p,c)=>{if(c>1&&p[0]>brink){p[0]=brink+.05*(c-1);p[1]=max(y,soil(brink))+.05-.07*(c-2)}});
      // Each point carries, after its place, how high it may be lifted below: more where the
      // ground falls away into the ravine, for its edge stands up between the points.
      banks[j].push({deep:first?[.5,.5,.3,.15,0,-.12]:[.6,.9+.2*t,(.8+.3*t)*mix(.5,1,lies),(.75+.35*t)*worn,(.35+.6*t)*worn,-.12],
        rows:row.map(([q,h],c)=>[...P(q,first?min(h,soil(q)-.04):h),first||c===5?-Infinity:soil(q)+.14*lies+(soil(last)<y?.12:0)])});
    });
  });
  rvSheet(ice,Y,(r,c)=>tone[r][c],ICE);
  RV.brookEdge=ice.at(-1);
  RV.brookTone=tone.at(-1);
  for(const bank of banks){
    // Lift it clear of the ridges of soil that stand up between its points, each corner of a
    // triangle by its share.
    for(let r=1;r<bank.length;r++)for(let c=2;c<6;c++)for(const f of [0,.2,.4,.6,.8])for(const g of [.1,.3,.5,.7,.9]){
      const [m,s,t]=g>f?[bank[r-1].rows[c],g,f]:[bank[r].rows[c-1],f,g],three=[bank[r-1].rows[c-1],m,bank[r].rows[c]],share=[1-s,s-t,t];
      const [x,y,z]=[0,1,2].map(k=>dot(three.map(q=>q[k]),share)),up=(farGround(x,z)-y+.012)/dot(share,share);
      if(up>0)three.forEach((q,k)=>{q[1]=max(q[1],min(q[1]+up*share[k],q[3]))});
    }
    // It ends as it began, thin and in the soil, unless the ravine lies open under its end.
    const end=bank.at(-1);
    if(end.rows.every(q=>q[1]-farGround(q[0],q[2])<.5)){
      for(const q of end.rows)q[1]=min(q[1],farGround(q[0],q[2])-.04);
      end.deep=bank[0].deep;
    }
    rvSheet(bank.map(b=>b.rows),Y,()=>pwWet,SNOW,(r,c)=>[bank[r].deep[c],c>1?1:0]);
  }
  const step=hypot(L[1][0]-L[0][0],L[1][1]-L[0][1]),height=f=>{const i=clamp(floor(f),0,L.length-2);return mix(L[i][2],L[i+1][2],clamp(f-i))};
  for(const [o,u,i] of holes)pwIceHole(o,u,rnd(.4,.8),rnd(.12,.2),18,a=>height(i+a/step)-L[i][2]);
}

// A little hand windlass at the west edge of the spring. Leave the
// black circle of open water and the approach from the shelter clear.
// The bucket hangs behind the pool, just above the frozen lip.
function pwWindlass(x,y,z){
  const W=(u,h,v=0)=>[x-.887+v,y+h,z+u];
  const gold=tint(0xac8855),slate=tint(0x544943),wood=tint(0x534534),rope=tint(0xa48a67);
  const spacing=1.068,axle=1.777;
  for(const s of [-1,1]){
    const t=spacing*s,base=W(t,0),g=farGround(base[0],base[2]);
    // Stone shoes, a post worn by the spindle and a saddle casting.
    const bottom=min(g,y)-.382;
    farPillar(base[0],base[2],.187,bottom,y+2.398);
    tube([base[0],bottom,base[2]],W(t,.376),.248,.201,slate,SLATE,7,true);
    tube(W(t,.344),W(t,.448),.254,.224,pwGrey,SLATE,7,true);
    post(...W(t,1.399),.213,1.962,.177,wood);
    for(const h of [.448,.53,1.578,1.943,2.265]){
      box(...W(t,h),.237,.047,.192,pwTin,IRON);
      tube(W(t,h,.109),W(t,h,.137),.023,.013,gold,BRASS,5,true);
    }
    tube(W(t,axle),W(t+s*.136,axle),.153,.117,pwTin,IRON,8,true);
    for(const sign of [-1,1]){
      plumbBeam(W(t,2.006),W(t,2.374,.403*sign),.084,.072,pwDark);
    }
    beam(W(t,2.321,-.493),W(t,2.321,.493),.096,.126,pwPlank);
  }
  // The winding drum is capped by a crank on one end. The final turn
  // of rope pays off tangentially onto the bucket's handle.
  tube(W(-1.282,axle),W(1.311,axle),.067,.071,wood,WOOD,8,true);
  tube(W(-.49,axle),W(.49,axle),.118,.118,pwPlank,WOOD,9,true);
  for(const s of [-1,1]){
    tube(W(.458*s,axle),W(.534*s,axle),.159,.158,pwIron,IRON,9,true);
    tube(W(1.228*s,axle),W(1.268*s,axle),.097,.082,gold,BRASS,8,true);
  }
  const crank=W(1.286,axle-.263,.177);
  beam(W(1.286,axle),crank,.053,.054,pwTin,IRON,Z);
  tube(crank,at(crank,Z,.252),.034,.043,wood,WOOD,7,true);
  tube(at(crank,Z,.197),at(crank,Z,.241),.052,.053,gold,BRASS,7,true);
  const line=Array.from({length:61},(_,i)=>{
    // Leave the winding drum on a downward tangent, in line with
    // the loaded end of the rope.
    const t=i/60,a=-t*TAU*6;
    return W(-.188+.211*t,axle+.128*sin(a),.128*cos(a));
  });
  const handle=W(.023,.978,.128);
  farMoulding([...line,handle],.017,rope,CLOTH,4);
  // Wrought return on the sheltered cheek, clear of the crank and bail.
  aside(farSeed('spring/hook'),()=>{
    const hook=W(-spacing,1.53,.434);
    farMoulding([W(-spacing,1.574,.046),W(-spacing,1.574,.408),hook],.014,pwTin,IRON,6);
    farMoulding([W(-spacing,1.273,.043),W(-spacing,1.497,.252),W(-spacing,1.574,.271)],.012,pwTin,IRON,5);
    for(const h of [1.276,1.574])tube(W(-spacing,h,.092),W(-spacing,h,.136),.043,.023,gold,BRASS,7,true);
    pwLantern(hook,true,.26).radius=4.3;
  });

  // A battered pail with a hollow interior and slightly uneven staves.
  const p=W(.023,.419,.128);
  const peg=(i,r,h)=>at(at(p,dir(i*TAU/10),r),Y,h);
  tube(p,at(p,Y,.037),.151,.152,pwDark,WOOD,10,true);
  for(let i=0;i<10;i++){
    const a=i+.014,b=i+.986,h=rnd(.293,.327),col=mul(pwPlank,rnd(.75,1.08));
    const out=dir((i+.5)*TAU/10);
    // The grain runs up each stave. A shallow open joint on the
    // outside narrows to a closed seam on the wet face.
    face(peg(a,.15,0),peg(a,.196,h),peg(b,.196,h),peg(b,.15,0),out,col,WOOD,h,.107,i*.37,.13*i);
    face(peg(i,.133,.012),peg(i,.179,h),peg(i+1,.179,h),peg(i+1,.133,.012),mul(out,-1),mul(col,.62),WOOD,h,.092,i*.37,.13*i);
    face(peg(i,.179,h),peg(i+1,.179,h),peg(b,.196,h),peg(a,.196,h),Y,pwGrey,END_GRAIN,.117,.017);
    for(const [k,j,s] of [[a,i,-1],[b,i+1,1]]){
      face(peg(k,.15,0),peg(j,.133,.012),peg(j,.179,h),peg(k,.196,h),
        mul(cross(out,Y),s),pwDark,WOOD,.019,h);
    }
  }
  for(const t of [.176,.801]){
    const r=mix(.15,.196,t);
    lathe(at(p,Y,.31*t),[[r-.009,-.019],[r+.004,-.017],[r+.009,.017],[r-.005,.019]],10,pwTin,IRON);
    skip(2);
  }
  const bail=Array.from({length:13},(_,i)=>at(at(p,Z,.195*cos(i*PI/12)),Y,.241+.318*sin(i*PI/12)));
  farMoulding(bail,.009,pwIron,IRON,4);
  aside(farSeed('spring/hitch'),()=>{
    // The end of the hoist passes under the bail and turns up
    // beside the standing part, held by two windings of twine.
    const point=(u,h)=>at(at(handle,X,u),Y,h);
    farMoulding([point(0,.089),point(-.028,.026),point(-.021,-.023),point(.019,-.025),
      point(.032,.019),point(.029,.143)],.014,rope,CLOTH,5);
    for(const h of [.066,.088])lathe(point(.014,h),[[.018,0],[.037,.004],[.036,.014],[.015,.017]],8,pwDark,CLOTH);
  });
  for(const s of [-1,1]){
    const q=at(at(p,Z,.17*s),Y,.241);
    tube(q,at(q,Z,.043*s),.028,.023,gold,BRASS,6,true);
  }
  // Snow-heavy roof, vulnerable joints sheathed in tin. The narrow
  // ridge is offset along the spindle so the crank has room to turn.
  for(const s of [-1,1]){
    const a=W(0,2.813),b=W(0,2.266,s*.62),across=sub(b,a);
    const up=norm([s*.547,.62,0]);
    const middle=lerp(a,b,.5);
    block(middle,mul(Z,2.576),across,mul(Y,.074/up[1]),slate,SHINGLE);
    skip(2);
    pwSnowPad(at(middle,up,.037),mul(Z,1.29),mul(across,.485),.07,{slip:.25});
    beam(at(b,Z,-1.352),at(b,Z,1.352),.114,.056,pwDark);
    for(const k of [-1,1]){
      const e=W(k*1.317,2.266,s*.62),high=W(k*1.317,2.813);
      plumbBeam(e,high,.083,.058,wood);
      plumbBeam(W(k*1.317,2.28),at(e,X,-s*.014),.065,.069,pwDark);
      for(let j=0;j<4;j++){
        const drop=lerp(e,high,(j+.45)/4);
        tube(drop,at(drop,Y,-.132),.043,0,pwPlank,WOOD,4);
      }
    }
    for(let i=0;i<13;i++){
      const q=at(b,Z,rnd(-1.24,1.24));
      pwIcicle(at(q,Y,-.035),rnd(.058,.293),rnd(.012,.025));
    }
  }
  beam(W(-1.398,2.836),W(1.398,2.836),.164,.139,pwPlank);
  for(const s of [-1,1]){
    const p=W(1.312*s,2.71);
    lathe(p,[[.041,0],[.051,.155],[.073,.236],[.039,.309],[.061,.344],[0,.53]],6,pwTin);
    lathe(at(p,Y,.207),[[.071,0],[.079,.036],[.038,.067]],6,gold,BRASS);
  }
}

// The spring's pool: a shelf of ice, dark where it is clear and white with air toward the
// bank, round a crooked hole where the water wells up and keeps itself open. Rushes stand
// frozen into its rim.
function pwSpringIce(o){
  const N=30,water=at(o,Y,.003),pool=tint(0x0b1216),ph=rnd(0,TAU);
  const hole=a=>.36*(1+.2*sin(a*2+ph)+.13*sin(a*3-ph*2)+.07*sin(a*7+ph*3)),rim=a=>1.33+.15*sin(a*3+ph)+.08*sin(a*5-ph)+.05*sin(a*9);
  const rows=[[0,-.05],[.03,.012],[.1,.022]].map(([d,h])=>[a=>hole(a)+d,h]).concat([[.3,.012],[.55,.004],[.8,.014],[1,.03],[1.02,-.2]].map(([f,h])=>[a=>mix(hole(a),rim(a),f),h]));
  // At the lamp-lit opening, shallow shelves of clear ice project
  // under the opaque outer crust and irregularly into the water.
  const P=(row,i)=>{
    const a=(i%N)/N*TAU,d=dir(a);
    const shelf=.067*smooth(-.3,.77,cos(a*5+ph)+.7*sin(a*8-ph))+.026*smooth(.15,.85,cos(a*11+ph));
    const r=row[0](a)-shelf*(row===rows[0]?1:row===rows[1]?.86:0);
    const h=row[1]+(row[1]>0?.012*(farNoise(d[0]*r*3+7,d[2]*r*3)-.5):0);
    return at(at(o,d,r),Y,h);
  };
  rvSheet(rows.map(row=>Array.from({length:N+1},(_,i)=>P(row,i))),Y,(r,c)=>{
    const a=c/N*TAU,air=farFbm(cos(a)*r*.5+3,sin(a)*r*.5+9,2);
    return mul(pwMix3(pwClearIce,pwMilkIce,clamp([.1,.5,.35,.1,.05,.25,.5,.3][r]+smooth(.4,.65,air)*.35)),.8);
  },ICE);
  for(let i=0;i<N;i++){const a=P(rows[1],i),b=P(rows[1],i+1);for(const q of [water,b,a])V([q[0],water[1],q[2]],Y,q[0],q[2],pool,WATER)}
  for(let i=0;i<9;i++){
    const a=i*TAU/9+rnd(-.25,.25),d=dir(a);
    if(d[2]<-.74)continue;
    // A clump of old rushes, some snapped over by the frost.
    const root=at(o,d,rim(a)-rnd(-.02,.16));
    for(let j=0;j<11;j++){
      const f=rnd(0,TAU),q=dir(f),s=at(root,q,rnd(.01,.13)),h=rnd(.2,.72),col=tint(pick([0x8a7350,0x75603f,0x9c8763]),rnd(.6,1.1));
      s[1]=farGround(s[0],s[2])-.05;
      const lean=h*rnd(.05,.25),top=at(at(s,q,lean),Y,h);
      if(rnd()<.3){
        const knee=at(at(s,q,lean*.6),Y,h*.6);
        pwBlade(s,lerp(s,knee,.5),knee,f,.006,col,1);pwBlade(knee,at(knee,q,h*.2),at(at(knee,q,h*.42),Y,-h*rnd(.1,.45)),f,.005,col,2);
      }else pwBlade(s,at(at(s,q,lean*.2),Y,h*.6),top,f,.006,col,2);
    }
  }
}

// A fingerpost where the shelter's path leaves the walk, its arms blank with weather.
function woodSignpost(){
  const p=[-11,-173.6],g=farGround(...p);
  tube([p[0],g-.3,p[1]],[p[0],g+2.05,p[1]],.06,.055,pwGrey,WOOD,6,true);
  for(const [tx,tz,h] of [[-8,-152,1.82],[-25.4,-176.5,1.6],[-6.2,-198,1.38]]){
    const a=atan2(tz-p[1],tx-p[0]),d=[cos(a),0,sin(a)],o=[p[0],g+h,p[1]];
    const side=norm(cross(d,Y)),col=mul(pwGrey,rnd(.8,1));
    // Plane the arrowhead from the same plank. Carry its grain
    // through the point on both sides, with the cuts picked out in
    // end grain. The bevel catches the lamp at the path junction.
    const q=(t,y,s)=>at(at(at(o,d,t),Y,y),side,s);
    const u=rnd(0,8),v=rnd(0,8),end=mul(pwGrey,rnd(.8,1));
    skip(2);
    const edge=[[.039,-.075],[.618,-.075],[.758,0],[.618,.075],[.039,.075]];
    const inset=[[.044,-.068],[.616,-.068],[.743,0],[.616,.068],[.044,.068]];
    for(const s of [-1,1]){
      const n=mul(side,s);
      for(let i=1;i<4;i++)for(const k of s>0?[0,i,i+1]:[0,i+1,i]){
        const [x,y]=inset[k];V(q(x,y,s*.0165),n,u+x,v+y,col,WOOD);
      }
    }
    for(let k=0;k<5;k++){
      const j=(k+1)%5,[x,y]=edge[k],dx=edge[j][0]-x,dy=edge[j][1]-y;
      const n=norm(at(mul(d,dy),Y,-dx)),len=hypot(dx,dy);
      const a=h=>q(...edge[k],h),b=h=>q(...edge[j],h);
      face(a(-.01),b(-.01),b(.01),a(.01),n,end,dx&&dy?END_GRAIN:WOOD,len,.02);
      for(const s of [-1,1]){
        face(a(s*.01),b(s*.01),q(...inset[j],s*.0165),q(...inset[k],s*.0165),norm(at(n,side,s)),col,WOOD,len,.009);
      }
    }
    aside(farSeed('wood/sign'+h),()=>{
      const gold=tint(0xa57e50);
      for(const off of [-.088,.088])tube(at(o,Y,off-.017),at(o,Y,off+.017),.067,.067,pwTin,IRON,6,true);
      for(const t of [.122,.569])tube(q(t,0,-.031),q(t,0,.031),.019,.019,gold,BRASS,6,true);
      for(const s of [-1,1])farMoulding([q(.075,0,s*.017),q(.1,-.055,s*.017),q(.234,-.059,s*.017),q(.645,0,s*.017)],
        .006,gold,BRASS,4);
    });
  }
  lump([p[0],g+2.044,p[1]],[.104,.028,.102],pwSnow,PLASTER,6,3,.05);
  lathe([p[0],g+1.978,p[1]],[[.042,0],[.073,0],[.077,.03],[.108,.05],[.055,.136],[.073,.183],[0,.411]],7,pwTin,IRON);
  farPillar(p[0],p[1],.08);
}

// ---- The hunter's shelter: a cabin of peeled logs with a bark roof under snow, its door
// ajar and its lamp lit. Its frame: x along the ridge, east to the door.
// A split sill with a projecting weather lip, housed uprights and a
// shallow hood. Both window openings use the same section, turned 90°.
function pwSash(origin,u,out,w,h,outer,inner){
  const brass=tint(0xb68952),sawn=tint(0x685040);
  const p=(x,y,z)=>at(at(at(origin,u,x),Y,y),out,z);
  const bar=(x,y,z,width,height,depth,c)=>block(p(x,y,z),mul(u,width),mul(Y,height),mul(out,depth),c);
  // A pool of lamplight in the middle of each window. The old panes
  // go smoky at the rebates, a little more so in the top corners.
  for(const sign of [-1,1]){
    const n=mul(out,sign),c=tint(0xffb36c,sign>0?outer:inner);
    const row=v=>[0,.14,.5,.86,1].map(t=>{
      const lit=1.1-.25*(2*t-1)**2-.35*(v-.36)**2;
      return [p((t-.5)*w,v*h,.005*sign),mul(c,lit)];
    });
    let prev=row(0);
    for(const v of [.18,.68,.92,1]){
      const next=row(v);
      for(let i=1;i<next.length;i++){
        const a=prev[i-1],b=prev[i],d=next[i-1],e=next[i];
        for(const [q,tone] of dot(cross(u,Y),n)>0?[a,b,e,a,e,d]:[a,e,b,a,d,e])
          V(q,n,q[0]+q[2],q[1],tone,LAMP);
      }
      prev=next;
    }
  }
  // Single full-depth head and stepped sill. The inside and outside
  // muntins meet the same pair of jambs on either side of the glass.
  bar(0,-.061,.081,w+.235,.128,.281,sawn);
  bar(0,-.018,.188,w+.263,.036,.138,pwGrey);
  bar(0,-.041,-.134,w+.213,.072,.179,pwPlank);
  bar(0,h+.056,.049,w+.214,.119,.305,sawn);
  for(const sign of [-1,1]){
    bar(0,h/2,.032*sign,.03,h,.046,pwDark);
    for(const side of [-1,1])
      bar(side*(w/4+.0075),h/2,.031*sign,(w-.03)/2,.028,.039,pwDark);
  }
  // Cut the cap on a slight fall so the leading edge sheds water.
  block(p(0,h+.128,.118),mul(u,w+.274),mul(Y,.04),add(mul(out,.246),mul(Y,-.052)),pwDark);
  for(const s of [-1,1]){
    const x=s*(w/2+.03);
    bar(x-s*.018,h/2,-.01,.071,h-.003,.184,pwGrey);
    post(...p(x,h/2,.123),.092,h,.092,pwPlank);
    bar(x,h/2,.169,.044,h-.03,.017,sawn);
    for(const y of [.039,h-.039])tube(p(x,y,.17),p(x,y,.19),.016,.012,brass,BRASS,6,true);
    bar(x,-.158,.119,.067,.096,.097,pwDark);
    beam(p(x,-.203,.121),p(x,-.039,.222),.036,.046,sawn);
  }
}

// The snow pack thins over the verge. The outer edge sags in short
// scallops and curls down over a fascia supporting the icicles.
function pwShelterEave(edge,half,along,up,side){
  const out=mul(Z,side);
  beam(at(edge,X,-half),at(edge,X,half),.133,.106,pwDark);
  const point=(x,t,d)=>at(at(at(edge,X,x),along,t),up,d);
  let prev;
  for(let i=0;i<=24;i++){
    const x=half*(i/12-1),lip=rnd(-.027,.047),drop=rnd(.014,.089);
    const q=[point(x,-.201,.131),point(x,-.093,.152+rnd(-.004,.022)),point(x,lip,.109),point(x,lip,.041-drop)];
    if(prev)for(let j=0;j<3;j++){
      const a=prev[j],b=q[j],c=q[j+1],d=prev[j+1];
      let n=norm(cross(sub(b,a),sub(d,a)));
      if(dot(n,add(up,out))<0)n=mul(n,-1);
      const deep=[[.6,1.1],[1.1,.9],[.9,.35]][j];
      if(dot(cross(sub(b,a),sub(d,a)),n)<0)for(const [p,k] of [[a,0],[c,1],[b,0],[a,0],[d,1],[c,1]])V(p,n,deep[k],0,pwDark,SNOW);
      else for(const [p,k] of [[a,0],[b,0],[c,1],[a,0],[c,1],[d,1]])V(p,n,deep[k],0,pwDark,SNOW);
    }
    prev=q;
  }
}

// A small set of antlers mounted on the gable. Sweep the south
// antler under the purlin, with a broken tine just below the timber.
function pwAntlers(skull){
  const bone=tint(0xe2d3b6),ivory=tint(0xeee4cd),dark=tint(0x3c3127);
  const p=(x,y,z=0)=>add(skull,[x,y,z]);
  lump(p(.057,.003),[.064,.067,.072],bone,ROCK,7,4,.093);
  tube(p(.079,-.013),p(.137,-.124),.046,.021,ivory,ROCK,7,true);
  for(const s of [-1,1]){
    const q=(z,y,x)=>p(x,y,z*s);
    tube(q(.033,.007,.086),q(.055,.002,.111),.022,.017,dark,ROCK,7,true);
    tube(q(.005,-.098,.135),q(.01,-.121,.149),.006,.005,dark,ROCK,5,true);
    const a=q(.051,.034,.068),b=q(.119,.079,.112),c=q(.21,s<0?.088:.107,.139);
    const d=q(.291,s<0?.113:.151,.166),e=q(.363,s<0?.19:.256,.188);
    farSweep([a,b,c,d,e],[.024,.018,.015,.012,0],6,i=>i<3?bone:ivory,PLASTER);
    tube(a,lerp(a,b,.37),.026,.027,bone,PLASTER,6,true);
    const elbow=q(.132,.147,.14);
    farSweep([b,elbow,q(.116,.241,.19)],[.014,.009,0],5,bone,PLASTER);
    skip(8);
    if(s<0)tube(c,q(.205,.134,.16),.012,.007,bone,ROCK,5,true);
    else tube(c,q(.24,.261,.203),.014,0,ivory,ROCK,5);
  }
}

// Bent ash with crossed rawhide lacing. The toe turns up beyond
// the lashings and the leather binding arches over the instep.
function pwSnowshoe(base,tip){
  const pale=tint(0xb4986b),ash=tint(0xb27d49),leather=tint(0x8a3922);
  const axis=norm(sub(tip,base)),front=norm(cross(axis,Z));
  const p=(t,w,h=0)=>at(at(lerp(base,tip,t),Z,w),front,h+.037*smooth(.82,1,t));
  const rows=[[0,0],[.104,.028],[.187,.061],[.316,.102],[.476,.129],
    [.641,.14],[.783,.134],[.886,.111],[.957,.072],[1,0]];
  for(const s of [-1,1]){
    farMoulding(rows.map(([t,w])=>p(t,w*s)),.013,ash,WOOD,5);
    for(let j=1;j<=6;j++){
      const [t,w]=rows[j],[v,k]=rows[j+2];
      const a=p(t,w*s,s*.002),b=p(v,-k*s,s*.002),d=mul(axis,.008);
      face(a,b,add(b,d),add(a,d),front,pale,CLOTH,.22,.008);
    }
    const foot=p(.494,.128*s),knee=p(.515,.081*s,.077);
    beam(foot,knee,.013,.058,leather,CLOTH,front);
    const pin=p(.494,.128*s,.021);
    tube(foot,pin,.012,.009,tint(0xba9254),BRASS,6,true);
  }
  beam(p(.515,-.081,.077),p(.515,.081,.077),.014,.059,leather,CLOTH,front);
  for(const j of [3,4,6]){
    const [t,w]=rows[j];
    beam(p(t,-w),p(t,w),.017,.023,ash,WOOD,front);
  }
}

function pwShelter(){
  const [cx,cz]=PW.shelter,g=farGround(cx,cz),F=g+.26,hx=2.1,hz=1.8,R=.12,course=.22,eave=F+1.86,rise=1.15;
  const X0=cx-hx,X1=cx+hx,Z0=cz-hz,Z1=cz+hz;
  const door=[cz-1.15,cz-.15],doorTop=F+1.842,win=[cz+.65,cz+1.2],sill=F+.95,lintel=F+1.42;
  // Sill logs, then the courses: north and south walls on the even heights, east and west
  // half a course up, every log running past the corners.
  pwLogPiece([X0-.3,g+.02,Z0],[X1+.3,g+.02,Z0],.15,.8);pwLogPiece([X0-.3,g+.02,Z1],[X1+.3,g+.02,Z1],.15,.8);
  const cut=(from,to,holes,k)=>{
    let parts=[[from,to]];
    const recess=k%2?.006:0;
    for(const [h0,h1] of holes)parts=parts.flatMap(([s,e])=>[[s,min(e,h0-recess)],[max(s,h1+recess),e]]).filter(([s,e])=>e-s>.05);
    return parts;
  };
  for(let k=0;k<9;k++){
    // The saw left each course a little proud or shy of its neighbours.
    // Perfectly flush log ends overlap by up to two centimetres.
    const end=i=>.249+.062*farHash(k,i),y=F-.1+k*course;
    pwLogPiece([X0-end(1),y,Z0],[X1+end(2),y,Z0],R);
    for(const [s,e] of cut(X0-end(3),X1+end(4),y>sill-.15&&y<lintel+.15?[[cx-1.25,cx-.55]]:[],k))pwLogPiece([s,y,Z1],[e,y,Z1],R);
    const ye=y+course/2;
    pwLogPiece([X0,ye,Z0-end(5)],[X0,ye,Z1+end(6)],R);
    const holes=[];
    if(ye<doorTop+.1)holes.push(door);
    if(ye<lintel+R&&ye>sill-R)holes.push(win);
    for(const [s,e] of cut(Z0-end(7),Z1+end(8),holes,k))pwLogPiece([X1,ye,s],[X1,ye,e],R);
    if(k===7)skip(3); // One continuous log over the east window.
  }
  // The gables: logs shortening up to the ridge, and the ridge pole and purlins.
  for(let j=1;j<=5;j++){
    const y=eave+j*course-.05,half=hz*(1-(j*course)/rise)+.1;
    if(half<.15)continue;
    for(const x of [X0,X1])pwLogPiece([x,y,cz-half],[x,y,cz+half],R*.95);
  }
  const ridge=eave+rise;
  pwLogPiece([X0-.55,ridge-.08,cz],[X1+.55,ridge-.08,cz],.1,.9);
  for(const t of [.5,1])for(const sg of [-1,1])pwLogPiece([X0-.55,eave+rise*(1-t)-.08,cz+sg*hz*t],[X1+.55,eave+rise*(1-t)-.08,cz+sg*hz*t],.075,.9);
  // The roof: bark slabs on boards, snow over them, an overhang at the eaves.
  for(const sg of [-1,1]){
    const top=[cx,ridge+.02,cz],low=[cx,eave-rise*.45/hz+.02,cz+sg*(hz+.45)],dirv=norm(sub(low,top));
    const nrm=norm(cross([1,0,0],dirv)),up=nrm[1]<0?mul(nrm,-1):nrm,len=hypot(...sub(low,top));
    const mid=lerp(top,low,.5);
    block(at(mid,Y,.04/up[1]),[2*hx+1.15,0,0],sub(low,top),mul(Y,.08/up[1]),tint(0x4b3d32),SHINGLE);
    skip(2);
    pwSnowPad(at(mid,up,.078),[hx+.525,0,0],mul(dirv,len/2-.05),.07,{nu:10});
    aside(farSeed('shelter/eave'+sg),()=>pwShelterEave(low,hx+.527,dirv,up,sg));
    // Icicles along the eave.
    for(let x=X0-.5;x<X1+.5;x+=rnd(.12,.3))if(rnd()<.65)pwIcicle([x,low[1]-.02,low[2]-sg*.03],rnd(.05,.42),rnd(.008,.018));
  }
  // The stovepipe through the south slope, with a cap.
  const pipe=[cx-1.25,0,cz-1.05];
  const flue=(x,h)=>[pipe[0]+x,h,pipe[2]];
  farSweep([flue(-.3,F+.68),flue(-.075,F+.882),flue(0,F+.95),flue(0,F+1.05),flue(0,ridge+.55)],
    Array(5).fill(.065),8,pwIron,IRON);
  tube(flue(0,ridge+.6),flue(0,ridge+.78),.16,.03,pwIron,IRON,8,true);
  for(const y of [eave-.3,ridge+.2]){
    lathe(flue(0,y),[[.051,0],[.073,0],[.079,.016],[.075,.03],[.049,.03]],8,pwTin);
    skip(2);
  }
  // The window, lit, in a frame of split poles, and its sash bars.
  const wz=(win[0]+win[1])/2,ww=win[1]-win[0],wh=lintel-sill;
  // A second, smaller window in the north wall, toward the heart of the wood.
  const nx=cx-.9;
  skip(20); // Both old window frames, now built as a pair below.
  aside(farSeed('shelter/reveals'),()=>{
    pwSash([X1,sill,wz],Z,X,ww,wh,.95,.7);
    pwSash([nx,sill,Z1],X,Z,.7,wh,.85,.6);
    // Iron dogs turn round the pintle to bear on the shutter boards.
    for(const y of [sill+.055,lintel-.055]){
      const pivot=[X1+.185,y,win[1]+.053];
      tube(at(pivot,Y,-.052),at(pivot,Y,.052),.023,.023,pwIron,IRON,7,true);
      tube(at(pivot,X,-.072),pivot,.019,.019,pwTin,IRON,6);
    }
  });
  aside(farSeed('shelter/trim'),()=>{
    skip(12); // Outer trim, now part of the sash.
    // A collar bedded into the snowy roof and stays under the chimney cap.
    const collar=ridge-rise*1.05/hz;
    tube([pipe[0],collar,pipe[2]],[pipe[0],collar+.3,pipe[2]],.19,.07,pwTin,IRON,8);
    for(const sign of [-1,1])beam([pipe[0]+sign*.059,ridge+.51,pipe[2]],[pipe[0]+sign*.1,ridge+.62,pipe[2]],.014,.02,pwIron,IRON);
    skip(10); // Interior trim.
    // Iron rail, gathered brocade and brass tiebacks. The inner hems
    // pull away from the panes where the curtain is tied.
    const brass=tint(0xad8048),red=tint(0x6d1c2c),rod=Z1-.156;
    tube([nx-.61,lintel+.105,rod],[nx+.61,lintel+.105,rod],.014,.014,pwIron,IRON,6);
    for(const side of [-1,1]){
      const end=[nx+side*.592,lintel+.105,rod];
      tube(end,at(end,X,side*.072),.044,.019,brass,BRASS,6,true);
      tube(at(end,X,-side*.05),at(at(end,X,-side*.05),Z,.134),.015,.016,pwIron,IRON,4);
      const pleat=(i,v)=>{
        const u=i/9,gather=exp(-((v-.6)**2)*13),w=.27-gather*.159;
        return [nx+side*(.494-u*w+.034*gather),lintel+.108-.68*v+.023*v*sin(u*8),
          rod-(.036+.031*sin(u*19+v*.79))*(1-.72*gather)*min(1,v*5)-.087*smooth(.54,.79,v)];
      };
      pwRibbon(9,10,pleat,Z,red);
      const tie=at(pleat(4,.6),Z,-.026);
      // Tiebacks pass round the bunched folds to meet the wall pegs.
      aside(farSeed('shelter/cord'+side),()=>{
        const a=at(tie,X,-side*.082),b=at(tie,X,side*.082);
        farMoulding([a,at(a,Z,.048),at(tie,Z,.076),at(b,Z,.052),b],.009,brass,BRASS,4);
      });
      tube(at(tie,X,-.082),at(tie,X,.082),.015,.012,brass,BRASS,4,true);
      lathe(at(tie,Y,-.115),[[.025,0],[.011,.064],[.019,.08],[.006,.12]],6,brass,BRASS);
    }
  });
  // The door: planks on two ledges, hung on its south jamb and swung out into the yard.
  const hinge=[X1+.06,door[0]],swing=1.45,dv=[sin(swing),0,cos(swing)],dw=door[1]-door[0];
  for(let i=0;i<5;i++){
    const o=(i+.5)/5*dw,p=[hinge[0]+dv[0]*o,(F+doorTop)/2,hinge[1]+dv[2]*o];
    block(p,[0,doorTop-F-.028,0],mul(dv,dw/5-.008),[dv[2]*.045,0,-dv[0]*.045],mul(pwPlank,rnd(.75,1)),WOOD);
  }
  for(const y of [F+.3,F+1.4])block([hinge[0]+dv[0]*dw/2+dv[2]*.036,y,hinge[1]+dv[2]*dw/2-dv[0]*.036],mul(dv,dw*.92),[0,.12,0],[dv[2]*.03,0,-dv[0]*.03],pwDark,WOOD);
  tube([hinge[0]+dv[0]*.7+dv[2]*.07,F+.95,hinge[1]+dv[2]*.7-dv[0]*.07],[hinge[0]+dv[0]*.7+dv[2]*.07,F+1.12,hinge[1]+dv[2]*.7-dv[0]*.07],.012,.012,pwIron,IRON,4);
  for(const z of door)post(X1+.012,(F+doorTop)/2,z,.217,doorTop-F,.084,pwGrey);
  beam([X1+.013,doorTop+.048,door[0]-.103],[X1+.013,doorTop+.048,door[1]+.103],.098,.227,pwGrey);
  // The doorstep: a split log.
  beam([X1+.35,g+.08,door[0]-.15],[X1+.35,g+.08,door[1]+.15],.16,.32,pwGrey,WOOD);
  // Antlers over the door, bleached.
  const skull=[X1+.12,doorTop+.3,(door[0]+door[1])/2];
  skip(54); // The old skull and sixteen branches.
  aside(farSeed('shelter/antlers'),()=>pwAntlers(skull));
  aside(farSeed('shelter/snow'),()=>{
    // Recess the clay behind the cut ends, under the jambs.
    const clay=tint(0x4e4539),mid=F+.84;
    wallWithOpening([X1,mid,cz],Z,X,hz*2,2.04,.073,
      [[skull[2]-cz,(doorTop-mid-1.02)/2,dw+.028,doorTop-mid+1.02],[wz-cz,(sill+lintel)/2-mid,ww+.028,wh]],clay,PLASTER);
    wallWithOpening([cx,mid,Z1],X,Z,hx*2-.073,2.04,.073,[[nx-cx,(sill+lintel)/2-mid,.728,wh]],clay,PLASTER);
    box(cx,mid,Z0,hx*2-.073,2.04,.073,clay,PLASTER);
    box(X0,mid,cz,.073,2.04,hz*2,clay,PLASTER);
    for(const side of [-1,1]){
      const x=cx+side*hx,n=mul(X,side);
      const base=[[x,eave,Z0],[x,eave,Z1]];
      V(base[side>0?0:1],n,0,0,clay,PLASTER);V([x,ridge,cz],n,hz,rise,clay,PLASTER);
      V(base[side>0?1:0],n,hz*2,0,clay,PLASTER);
      // Raking boards cover the stepped ends of the short logs inside.
      // The tie lands just over the door, below the first short course.
      aside(farSeed('shelter/gable'+side),()=>{
        const q=(u,y,d=.128)=>[x-side*d,y,cz+u];
        for(const s of [-1,1])
          plumbBeam(q(s*1.803,eave-.089),q(0,ridge-.087),.177,.096,pwPlank);
        beam(q(-1.778,eave+.048,.113),q(1.778,eave+.048,.113),.132,.133,pwGrey);
        for(const s of [-1,1]){
          const t=q(1.524*s,eave+.048,.169);
          tube(t,at(t,n,-.028),.032,.023,pwTin,IRON,6,true);
        }
      });
      for(const s of [-1,1]){
        const a=[x+side*.537,ridge+.022,cz],b=[a[0],eave-.3,cz+s*2.27];
        plumbBeam(a,b,.16,.1,pwDark);
        const lip=[0,.099*hypot(1,(a[1]-b[1])/2.27),0];
        plumbBeam(add(a,lip),add(b,lip),.038,.128,pwGrey);
        for(let k=0;k<13;k++){
          const t=(k+.4)/13,q=lerp(a,b,t);
          if(k%3===0)tube(at(q,X,.03*side),at(q,X,.063*side),.03,.023,pwTin,IRON,6,true);
          if(t>.38&&rnd()>.21)pwIcicle(at(q,Y,-.058),rnd(.11,.43),rnd(.014,.033));
        }
      }
    }
    // A brass-edged dormer shutter folded flat to the left of the window.
    for(let i=0;i<3;i++)post(X1+.157,F+1.18,win[1]+.126+i*.115,.044,.61,.112,pwGrey);
    for(const y of [sill+.055,lintel-.055]){
      beam([X1+.189,y,win[1]+.041],[X1+.189,y,win[1]+.396],.053,.027,pwIron,IRON);
      for(const off of [.059,.31])tube([X1+.201,y,win[1]+off],[X1+.223,y,win[1]+off],.016,.011,tint(0xb58d4f),BRASS,6,true);
    }
    // The lamp and its hook. Warm spill picks out the antlers and the latch.
    const hook=[X1+.462,F+1.9,cz+.24];
    beam(at(hook,X,-.475),hook,.058,.043,pwDark);
    wire([at(at(hook,X,-.39),Y,-.27),at(hook,X,-.054)],.014,pwIron,IRON,5);
    tube(hook,at(hook,Y,-.057),.008,.008,pwIron,IRON,4);
    pwLantern(at(hook,Y,-.057),true,.31).radius=4.8;
    // Return brackets tie the handle to the door.
    const n=[dv[2],0,-dv[0]],grip=y=>[hinge[0]+dv[0]*.7,y,hinge[1]+dv[2]*.7];
    for(const y of [F+.95,F+1.12])tube(grip(y),at(grip(y),n,.078),.022,.012,pwTin,IRON,5,true);
    for(const y of [F+.3,F+1.4]){
      beam(at([hinge[0],y,hinge[1]],n,-.031),at(at([hinge[0],y,hinge[1]],dv,.61),n,-.031),.062,.023,pwIron,IRON);
      tube([hinge[0],y-.08,hinge[1]],[hinge[0],y+.08,hinge[1]],.034,.034,pwTin,IRON,6,true);
    }
    // Escutcheon and the iron pull on the face seen from the path.
    const brass=tint(0xa47845),plate=at(grip(F+1.035),n,-.031);
    // The floorboards end shy of the wall. A worn sill bridges the gap.
    beam([X1+.018,F-.04,door[0]],[X1+.018,F-.04,door[1]],.077,.24,pwPlank);
    for(const z of [door[0]+.112,door[1]-.112]){
      const head=[X1+.061,F-.002,z];
      tube(head,at(head,Y,.009),.013,.012,pwTin,IRON,6,true);
    }
    block(plate,mul(dv,.092),mul(Y,.264),mul(n,.024),brass,BRASS);
    const eye=at(at(plate,Y,.048),n,-.049);
    tube(plate,eye,.019,.021,pwTin,IRON,6,true);
    wire(Array.from({length:11},(_,i)=>{
      const a=i*TAU/10;
      return at(at(at(eye,dv,.046*sin(a)),Y,.065*(cos(a)-1)),n,.01*(cos(a)-1));
    }),.008,pwTin,IRON,4);
    // Scalloped verge boards just under the snow, with a carved
    // king post and a pair of open scrolls over the door.
    const P=(v,h)=>[X1+.555,ridge+h,cz+v];
    for(const s of [-1,1]){
      for(let i=0;i<12;i++){
        const u=.074+.18*i,h=-u*.646-.048;
        const root=P(s*u,h);
        tube(root,at(root,Y,-(i%3?.147:.238)),.062,.009,pwPlank,WOOD,5);
      }
      farMoulding([[0,-.361],[.239,-.434],[.413,-.423],[.495,-.343],[.419,-.294],[.339,-.344]]
        .map(([v,h])=>P(s*v,h)),.025,pwDark,WOOD,5);
      const out=P(s*2.15,-1.395);
      lathe(at(out,Y,-.37),[[0,0],[.047,.086],[.035,.121],[.069,.194],[.045,.24],[.058,.344]],6,pwGrey,WOOD);
    }
    lathe(P(0,-.614),[[0,0],[.049,.083],[.031,.121],[.069,.182],[.047,.264],[.068,.656],
      [.087,.785],[.043,.86],[.074,.936],[0,1.128]],7,pwDark,WOOD);
    tube(P(0,.126),P(0,.205),.085,.085,brass,BRASS,7);
    // Shield-shaped mount beneath the antlers, anchored in the gable logs.
    const centre=at(skull,X,.009),point=(z,h)=>add(centre,[0,h,z]);
    const rim=[[-.115,.134],[.115,.134],[.11,-.073],[0,-.181],[-.11,-.073],[-.115,.134]];
    for(let i=0;i<5;i++){
      const a=point(...rim[i]),b=point(...rim[i+1]);
      for(const q of [centre,a,b])V(q,X,q[2],q[1],pwDark,WOOD);
      face(a,b,at(b,X,-.098),at(a,X,-.098),norm(cross(sub(b,a),X)),pwPlank,WOOD,.18,.095);
      tube(a,b,.009,.009,brass,BRASS,4);
    }
  });
  // Inside: a plank floor, the stove, a cot, a table under the window with a cup and a
  // plate, a shelf of tins, pans on the wall, and the lamp.
  for(let z=Z0+.1;z<Z1-.05;z+=.2)box(cx,F-.025,z,2*hx-.16,.05,.194,mul(pwPlank,rnd(.7,1)),WOOD);
  const stove=[X0+.55,cz-1.05];
  box(stove[0],F+.38,stove[1],.62,.5,.44,pwIron,IRON);
  box(stove[0],F+.66,stove[1],.66,.06,.48,pwIron,IRON);
  for(const [dx,dz] of [[-.25,-.17],[.25,-.17],[-.25,.17],[.25,.17]])box(stove[0]+dx,F+.07,stove[1]+dz,.05,.14,.05,pwIron,IRON);
  box(stove[0]+.32,F+.4,stove[1],.01,.18,.22,tint(0xff8a3c,.55),LAMP);
  skip(2); // Lower bend, continuous with the flue above.
  box(X0+1.35,F+.3,Z1-.45,1.9,.08,.72,pwPlank);
  for(const [dx,dz] of [[-.88,-.3],[.88,-.3],[-.88,.3],[.88,.3]])box(X0+1.35+dx,F+.14,Z1-.45+dz,.06,.28,.06,pwPlank);
  box(X0+1.35,F+.38,Z1-.45,1.8,.08,.66,tint(0x5a2e26),CLOTH);
  // Set the pillow inside the headboard, clear of its upright iron rods.
  pwPillow(X0+.695,F+.42,Z1-.45);
  skip(2);
  for(const x of [nx-.474,nx+.474])tube([x,F+1.126,Z1-.04],[x,F+1.126,Z1-.185],.012,.012,pwTin,IRON,4);
  const table=[X1-.45,cz+.95];
  aside(farSeed('shelter/table'),()=>{
    for(const i of [-1,0,1]){
      const x=table[0]+i*.2,z=table[1];
      beam([x,F+.72,z-.475],[x,F+.72,z+.475],.05,.197,mul(pwPlank,.94+.129*i));
    }
  });
  skip(2);
  for(const [dx,dz] of [[-.24,-.4],[.24,-.4],[-.24,.4],[.24,.4]])post(table[0]+dx,F+.35,table[1]+dz,.05,.7,.05,pwPlank);
  aside(farSeed('shelter/supper'),()=>pwTable(table,F));
  box(X0+.172,F+1.25,cz+.4,.22,.03,1.1,pwPlank);
  const brass=tint(0xae874d);
  for(let i=0;i<5;i++){
    const base=[X0+.191,F+1.265,cz-.05+i*.21];
    const r=[.048,.042,.054,.039,.047][i],h=[.105,.143,.097,.129,.16][i];
    // The paper and its gilt stripe share their edges with the tin.
    // Turn the shoulder back out under the rolled lip of the lid.
    const metal=mul(pwTin,rnd(.7,1.3)),paper=i%2?pwGrey:tint(0x681927);
    lathe(base,[[r,0],[r,.018]],8,metal,IRON);
    lathe(base,[[r,.018],[r+.001,h*.695]],8,paper,CLOTH);
    lathe(base,[[r+.001,h*.695],[r+.001,h*.74]],8,brass,BRASS);
    lathe(base,[[r+.001,h*.74],[r,h*.76]],8,paper,CLOTH);
    lathe(base,[[r,h*.76],[r,h*.89],[r*.81,h],[r*.94,h]],8,metal,IRON);
    lathe(at(base,Y,h),[[r*.94,0],[r*.94,.019],[r*.63,.025],[.01,.025],[.009,.035],[0,.035]],8,brass,BRASS);
  }
  aside(farSeed('shelter/hearth'),()=>{
    // A cast frame around the glowing stove door, a brass latch and fire bars.
    const [x,z]=stove;
    for(const s of [-1,1]){
      box(x+.33,F+.4,z+s*.12,.045,.23,.024,pwTin,IRON);
      box(x+.33,F+.4+s*.1,z,.045,.024,.216,pwTin,IRON);
    }
    for(let i=-2;i<=2;i++)box(x+.337,F+.4,z+i*.042,.02,.19,.014,pwIron,IRON);
    tube([x+.35,F+.46,z+.12],[x+.358,F+.36,z+.19],.011,.016,tint(0xa18153),BRASS,6,true);
    pwBedAndHearth(X0,Z1,cz,F,stove);
  });
  for(let i=0;i<2;i++){
    const p=[X0+.142,F+1.29,cz-.817+i*.387],r=i?.103:.141;
    const peg=at(p,Y,.326);
    tube(at(peg,X,-.09),at(peg,X,.047),.012,.01,pwTin,IRON,5,true);
    tube(at(p,Y,.067),at(peg,Y,.024),.017,.021,pwTin,IRON,6,true);
    // A shallow hammered basin inside a rolled iron lip.
    villageLatheX(p,[[0,0],[r*.93,0],[r,.009],[r+.016,.057],[r+.008,.06],[r-.009,.017]],12,pwIron,IRON);
    villageLatheX(p,[[r-.009,.017],[r*.79,.014],[0,.014]],12,tint(0x49423b),IRON);
    skip(2);
    aside(farSeed('shelter/pan'+i),()=>{
      villageLatheX(p,[[r+.009,.047],[r+.02,.047],[r+.021,.059],[r+.009,.062]],12,pwTin,IRON);
      for(const k of [-1,1]){
        const q=at(at(p,Y,r*.79),Z,k*.012);
        tube(q,at(q,X,.024),.008,.006,pwTin,IRON,6,true);
      }
      tube(at(peg,X,.039),at(peg,X,.062),.026,.019,tint(0x9c7943),BRASS,6,true);
    });
  }
  const lamp=pwLantern([cx-.2,ridge-.12,cz+.1],true,.5);
  lamp.radius=6.5;
  tube([cx-.2,ridge-.12,cz+.1],[cx-.2,ridge-.055,cz+.054],.009,.009,pwIron,IRON,5);
  // Outside: snowshoes against the wall, a frozen bucket, the chopping block and its
  // axe, and a stack of birch firewood under the south eave.
  skip(76); // Two frames and their old crossbars.
  aside(farSeed('shelter/lacing'),()=>{
    for(let i=0;i<2;i++){
      // The first frame leans against the projecting log ends.
      const z=Z0+.047+i*.33,x=X1+(i?.47:.573);
      pwSnowshoe([x,farGround(x,z)-.01,z],[X1+(i?.078:.238),F+.866,z-.024]);
    }
  });
  const bucket=[X1+.55,farGround(X1+.55,door[1]+.4)-.012,door[1]+.4];
  aside(farSeed('shelter/roses'),()=>pwDriedRoses(X1,F,cz));
  lathe(bucket,[[.123,0],[.127,.018],[.124,.025],[.148,.248],[.156,.26],[.15,.27],[.142,.26],[.137,.21]],10,pwTin,IRON);
  lathe(add(bucket,[0,.22,0]),[[.145,0],[0,.004]],10,pwIce,ICE);
  skip(4);
  aside(farSeed('shelter/bail'),()=>{
    const p=(w,h)=>at(at(bucket,dir(1.17),w),Y,h);
    for(const s of [-1,1])tube(p(.13*s,.225),p(.17*s,.225),.02,.015,brass,BRASS,6,true);
    const bail=Array.from({length:9},(_,j)=>p(.161*cos(j*PI/8),.225+.198*sin(j*PI/8)));
    farMoulding([...bail.slice(0,4),...bail.slice(5)],.006,pwTin,IRON,4);
    tube(bail[3],bail[5],.015,.015,pwPlank,WOOD,6,true);
  });
  const block0=[cx+3.4,farGround(cx+3.4,cz-2.3),cz-2.3];
  birchTube(add(block0,[0,-.1,0]),add(block0,[0,.48,0]),.3,.28,pwBark(.85),10,0,.6,3);
  const stump=at(block0,Y,.48);
  for(let k=0;k<10;k++){
    // Match the bark's actual rim and lay rings across the cut.
    for(const i of [null,k+1,k]){
      const d=i===null?[0,0,0]:mul(dir(TAU*i/10),.28);
      V(add(stump,d),Y,d[0]*.34,d[2]*.33,tint(i===null?0x957050:0xb59a74),END_GRAIN);
    }
  }
  skip(4); // Former straight handle and bar.
  aside(farSeed('shelter/split'),()=>pwAxe(block0));
  // Six-sided sections rest on their flat faces. Accumulate each
  // depth separately so the split logs never float above their row.
  const stack=[];
  for(let row=0;row<5;row++)for(let x=X0+.1,j=0;x<X1-.1;x+=.17,j++){
    const r=rnd(.073,.085),z=Z0-.48+rnd(-.03,.03),lift=r*sin(PI/3),y=(stack[j]??g+.129)+lift,ar=rnd(0,40);
    if(row===4&&rnd()<.4)continue;
    stack[j]=y+lift;
    birchTube([x,y,z-.22],[x,y,z+.22],r,r,pwBark(rnd(.8,1)),6,0,.44,ar);
    // Saw cuts face along the billets, matching the bark's six-sided section.
    for(const s of [-1,1]){
      const cap=[x,y,z+s*.22],col=tint(0xb29a78,rnd(.8,1.1)),n=mul(Z,s);
      const rim=i=>add(cap,[-cos(i*TAU/6)*r,sin(i*TAU/6)*r,0]);
      for(let i=0;i<6;i++){
        V(cap,n,0,0,mul(col,.68),END_GRAIN);
        for(const q of [rim(i),rim(i-s)])V(q,n,q[0]-x,q[1]-y,col,END_GRAIN);
      }
    }
  }
  for(const x of [X0-.05,X1+.05])tube([x,g-.2,Z0-.48],[x,g+.95,Z0-.48],.03,.025,pwGrey,WOOD,5);
  aside(farSeed('shelter/support'),()=>{
    for(const z of [Z0-.63,Z0-.33])beam([X0-.06,g+.04,z],[X1+.06,g+.04,z],.18,.12,pwDark);
  });
  farWall(X0,Z0-.48,X1+.05,Z0-.48,.5,g-1,g+.95);
  // Walls (the door's gap left open), the door's leaf, the floor and the room inside.
  const t=.16,y0=g-1,y1=ridge+.3;
  farWall(X0,Z0,X1,Z0,t,y0,y1);farWall(X0,Z1,X1,Z1,t,y0,y1);farWall(X0,Z0,X0,Z1,t,y0,y1);
  farWall(X1,Z0,X1,door[0]-.02,t,y0,y1);farWall(X1,door[1]+.02,X1,Z1,t,y0,y1);
  farWall(hinge[0],hinge[1],hinge[0]+dv[0]*dw,hinge[1]+dv[2]*dw,.06,y0,y1);
  farBox(stove[0]-.33,stove[0]+.33,stove[1]-.24,stove[1]+.24,y0,F+.7);
  farBox(X0+.35,X0+2.35,Z1-.85,Z1-.05,y0,F+.45);
  farBox(table[0]-.3,table[0]+.3,table[1]-.48,table[1]+.48,y0,F+.75);
  farPillar(block0[0],block0[2],.3,y0,block0[1]+.5);
  farFloor((x,z)=>x>X0&&x<X1+.12&&z>Z0&&z<Z1?F:null,[X0,X1+.12,Z0,Z1]);
  farRoom([X0,F-.3,Z0],[X1,ridge,Z1],[0,rise/hz]);
}

// A bundle of winter roses dries upside down beside the threshold.
// Petals fold round a dark heart. A small pressed-leaf impression
// remains on the brass-banded crock below the window.
function pwDriedRoses(X1,F,cz){
  const red=tint(0x852532),heart=tint(0x452125),stem=tint(0x494932),gold=tint(0xba8a57);
  const P=(x,y,z)=>[X1+x,F+y,cz+z],pin=P(.272,1.216,.48);
  tube(P(.031,1.242,.48),pin,.012,.014,pwTin,IRON,5);
  tube(at(pin,X,-.014),at(pin,X,.02),.023,.028,gold,BRASS,6,true);
  const tie=at(pin,X,-.031);
  for(let i=0;i<5;i++){
    const angle=i*TAU/5,dir0=dir(angle);
    const spread=i===0?.043:.09;
    const lip=at(at(tie,dir0,spread),Y,-(.307+.115*sin(i*4.622)));
    const cut=lerp(tie,lip,-.326);
    tube(cut,lip,.005,.006,stem,BARK,4);
    const branch=lerp(tie,lip,.611);
    const tip=at(at(branch,dir0,.061),Y,-.044);
    const u=mul(cross(dir0,Y),.027),mid=lerp(branch,tip,.671);
    face(branch,add(mid,u),tip,sub(mid,u),Y,mul(stem,1.27),CLOTH,.061,.04);
    // The stem enters a closed green calyx. Each petal curls
    // out at the scallop and folds back toward the dark heart.
    lathe(lip,[[0,-.013],[.02,-.018],[.013,.002],[.004,.014],[0,.019]],6,stem,CLOTH);
    const point=(j,r,y)=>at(at(lip,Y,y),dir(angle+j*TAU/7),r);
    const centre=at(lip,Y,-.046),down=mul(Y,-1);
    for(let j=0;j<7;j++){
      const a=point(j,.037,-.054),b=point(j+1,.037,-.054);
      const high=point(j+.43,.056,-.056-rnd(.003,.016));
      const curl=point(j+.62,.045,-.077);
      const fold=point(j+.5,.014,-.056);
      const n=dir(angle+(j+.5)*TAU/7),tone=mul(red,rnd(.76,1.17));
      const petal=point(j+.5,.029,-.022);
      rvQuad(a,lip,petal,high,n,tone,CLOTH);
      rvQuad(b,high,petal,lip,n,mul(tone,.79),CLOTH);
      rvQuad(curl,a,high,b,n,mul(tone,1.18),CLOTH);
      rvFacet(a,curl,fold,down,heart,CLOTH);
      rvFacet(fold,curl,b,down,heart,CLOTH);
      rvFacet(centre,a,fold,down,heart,CLOTH);
      rvFacet(centre,fold,b,down,heart,CLOTH);
    }
    tube(at(lip,Y,-.046),at(lip,Y,-.067),.014,.012,heart,CLOTH,5,true);
  }
  tube(at(tie,Y,-.017),at(tie,Y,.018),.028,.032,gold,BRASS,6);
  const crock=P(.278,-.26,.984);
  crock[1]=farGround(crock[0],crock[2])-.019;
  lathe(crock,[[.093,0],[.102,.054],[.143,.118],[.119,.26],[.092,.291],[.102,.334],
    [.087,.338],[.074,.285],[0,.209]],9,tint(0x635648),SLATE);
  for(const h of [.12,.318]){
    const r=h===.12?.144:.103;
    tube(at(crock,Y,h),at(crock,Y,h+.019),r,r-.001,gold,BRASS,9);
  }
  for(const sign of [-1,1]){
    const point=(x,y,z)=>add(crock,[x,y,sign*z]);
    farMoulding([point(.137,.155,0),point(.124,.204,.04),point(.118,.244,0)],.006,gold,BRASS,4);
  }
}

// The poll, eye and cutting bevel share the haft's frame. The toe of the
// blade disappears into the end grain, leaving the heel proud of the stump.
function pwAxe(stump){
  const o=add(stump,[-.051,.582,-.038]),u=norm([.57,.83,.215]);
  const v=norm(cross(u,Y)),d=cross(u,v),wood=tint(0x946846);
  const p=(s,h,r=0)=>at(at(at(o,u,s),d,h),v,r);
  const sections=[[-.071,-.032,.033,.018],[.017,-.039,.043,.029],[.078,-.048,.044,.015],
    [.147,-.076,.067,.009],[.172,-.085,.073,.002]];
  let prev;
  for(const [h,a,b,r] of sections){
    const edge=[p(a,h,-r),p(a,h,r),p(b,h,r),p(b,h,-r)];
    if(prev){
      for(let i=0;i<4;i++){
        const j=(i+1)%4,n=norm(cross(sub(edge[i],prev[i]),sub(prev[j],prev[i])));
        face(prev[i],prev[j],edge[j],edge[i],n,h>.16?pwTin:pwIron,IRON,.067,.091);
      }
    }else face(...edge,mul(d,-1),pwIron,IRON);
    prev=edge;
  }
  face(...prev,d,pwTin,IRON);
  tube(p(-.051,0),p(.357,.016),.02,.017,wood,WOOD,8,true);
  tube(p(.352,.016),p(.613,-.016),.017,.024,wood,WOOD,8,true);
  for(const s of [.074,.104,.134])tube(p(s,.005),p(s+.024,.006),.021,.021,pwIron,IRON,7);
  tube(p(.467,.002),p(.578,-.012),.024,.025,tint(0x512622),CLOTH,8);
  for(let i=0;i<8;i++){
    const a=rnd(0,TAU),r=rnd(.121,.223),q=at(at(stump,dir(a),r),Y,.483);
    beam(q,at(at(q,dir(a+1.64),rnd(.034,.089)),Y,rnd(.002,.025)),.012,.026,tint(i%3?0xaf8f68:0x95734f));
  }
}

function pwTable([x,z],F){
  const t=(a,b,h=0)=>[x+a,F+.745+h,z+b],brass=tint(0xa57848);
  for(const s of [-1,1]){
    beam(t(.24*s,-.375,-.092),t(.24*s,.375,-.092),.09,.037,pwDark);
    for(const h of [-.092,-.56])beam(t(-.215,.4*s,h),t(.215,.4*s,h),.09,.038,pwDark);
    for(const b of [-.4,.4]){
      lathe(t(.24*s,b,-.744),[[.041,0],[.036,.047],[.039,.062],[.026,.092]],6,pwDark);
      const p=t(-.26,b,-.107);
      if(s<0)tube(p,at(p,X,-.015),.019,.011,brass,BRASS,6,true);
    }
  }
  beam(t(0,-.4,-.56),t(0,.4,-.56),.055,.042,pwPlank);
  const cup=t(-.05,-.2),plate=t(-.08,.15);
  lathe(cup,[[.04,0],[.045,.085],[.048,.089],[.04,.092],[.035,.006],[0,.006]],12,pwTin,IRON);
  farMoulding([[.04,.07],[.065,.078],[.082,.066],[.075,.032],[.04,.016]]
    .map(([dx,dy])=>add(cup,[dx,dy,0])),.006,brass,BRASS,5);
  lathe(plate,[[.084,0],[.13,.015],[.122,.02],[.09,.007],[0,.007]],16,tint(0x919697),IRON);
  lathe(plate,[[.119,.02],[.124,.021],[.128,.016]],16,brass,BRASS);
  // A bent, blackened spoon and a lidded crock.
  const p=t(.112,.229);
  farSweep([add(p,[.018,.009,-.195]),add(p,[.013,.007,-.126]),add(p,[0,.012,-.031])],
    [.01,.006,.005],6,pwTin,IRON);
  const bowl=[0,.59,1].map(k=>Array.from({length:11},(_,i)=>{
    const a=(i%10)*TAU/10;
    return add(p,[.023*k*cos(a),.014*k*k,.037*k*sin(a)]);
  }));
  rvSheet(bowl,Y,()=>pwTin,IRON);
  const crock=t(.15,-.333);
  lathe(crock,[[.057,0],[.084,.089],[.081,.132],[.051,.162],[.055,.176],[0,.176]],10,tint(0x884536),PLASTER);
  lathe(crock,[[.043,.168],[.059,.172],[.064,.187],[.018,.196],[.014,.212],[0,.214]],10,pwTin,IRON);
  lathe(crock,[[.08,.087],[.087,.09],[.086,.101],[.08,.103]],10,brass,BRASS);
  lathe(crock,[[.011,.197],[.021,.21],[.018,.221],[0,.224]],8,brass,BRASS);
}

// A well-used room. Keep the walking line between stove and cot clear.
// The two faces of the ticking meet in a pinched seam. The underside
// settles into the mattress, while the top dips where a head would lie.
function pwPillow(x,y,z){
  const linen=tint(0xa79e87),welt=tint(0x77634a);
  const point=(i,j,side)=>{
    const u=i/4-1,v=j/5-1,w=(1-u*u)*(1-v*v),t=sin(11*v+5*u);
    const h=side>0?.094-.049*w**4+.008*t*(1-w):-.048;
    return [x+.19*u*(1-.083*v*v)+.005*t,y+.036+.007*t+Math.sqrt(w)*h,
      z+.264*v*(1-.097*u*u)+.004*cos(14*u)];
  };
  for(const s of [-1,1])for(let i=0;i<8;i++)for(let j=0;j<10;j++){
    const a=point(i,j,s),b=point(i+1,j,s),c=point(i+1,j+1,s),d=point(i,j+1,s);
    const n=mul(norm(cross(sub(d,b),sub(c,a))),s);
    // At the two opposite corners keep the diagonal inside the seam.
    if((i===0&&j===9)||(i===7&&j===0))face(d,c,b,a,n,linen,CLOTH,.05,-.053,i*.05,(j+1)*.053);
    else face(a,b,c,d,n,linen,CLOTH,.05,.053,i*.05,j*.053);
  }
  aside(farSeed('shelter/pillow'),()=>{
    for(const k of [0,1]){
      farMoulding(Array.from({length:11},(_,j)=>point(k*8,j,1)),.003,welt,CLOTH,3);
      farMoulding(Array.from({length:9},(_,i)=>point(i,k*10,1)),.003,welt,CLOTH,3);
    }
  });
}

function pwBedAndHearth(X0,Z1,cz,F,stove){
  const brass=tint(0xae874d),red=tint(0x681927),[x,z]=stove;
  // A sheet of riveted iron and a copper kettle with a raised bail.
  box(x+.09,F+.001,z,.926,.012,.683,pwIron,IRON);
  for(const side of [-1,1]){
    for(const dx of [-.299,.114,.505]){
      const o=[x+dx,F+.007,z+side*.299];
      tube(o,at(o,Y,.009),.018,.012,pwTin,IRON,5,true);
    }
    const a=[X0+.104,F+1.028,cz+.4+side*.387];
    post(...at(a,Y,.099),.048,.219,.052,pwDark);
    beam(a,add(a,[.127,.218,0]),.037,.039,pwGrey);
    tube(at(a,Y,.154),add(a,[.136,.154,0]),.012,.013,brass,BRASS,4,true);
  }
  // The four feet used to stop just short of the stove body.
  box(x,F+.131,z,.592,.046,.407,pwTin,IRON);
  box(x,F+.212,z,.641,.034,.466,pwTin,IRON);
  box(x+.316,F+.252,z,.037,.065,.321,pwIron,IRON);
  tube([x+.319,F+.252,z],[x+.37,F+.252,z],.023,.014,brass,BRASS,7,true);
  for(const h of [.856,1.09,1.923]){
    const xx=x+min(.3,(h-.68)*.3/.27);
    const axis=h<.95?norm([.3,.27,0]):Y,p=[xx,F+h,z];
    tube(at(p,axis,-.026),at(p,axis,.026),.073,.073,pwTin,IRON,9,true);
  }
  const o=[x-.116,F+.689,z+.038],copper=tint(0x985d3e);
  lathe(o,[[.072,0],[.091,.038],[.09,.087],[.071,.115],[.059,.136],[.068,.142],[.032,.157],[0,.157]],10,copper,BRASS);
  lathe(at(o,Y,.154),[[.009,0],[.017,.018],[.013,.026],[0,.028]],6,pwIron);
  farMoulding(Array.from({length:11},(_,i)=>add(o,[.091*cos(i*PI/10),.089+.164*sin(i*PI/10),0])),.009,pwTin,IRON,4);
  const elbow=add(o,[.024,.073,.128]),mouth=add(o,[.043,.14,.169]);
  farSweep([add(o,[0,.055,.071]),elbow,lerp(elbow,mouth,.8),mouth],
    [.031,.025,.014,.019],7,i=>i>1?brass:copper,BRASS);
  skip(2);
  aside(farSeed('shelter/kettle'),()=>{
    // A turned lid rises clear of the shoulder, between the bail pins.
    lathe(o,[[.066,.138],[.075,.14],[.072,.15],[.048,.161],[.012,.163]],10,brass,BRASS);
    tube(add(o,[-.096,.089,0]),add(o,[.096,.089,0]),.014,.014,brass,BRASS,7,true);
    const p=[x+.36,F+.464,z+.115];
    tube(at(p,X,-.029),at(p,X,.018),.021,.014,brass,BRASS,7,true);
    for(const s of [-1,1]){
      const hinge=[x+.34,F+.4+s*.065,z-.13];
      tube(at(hinge,Y,-.027),at(hinge,Y,.027),.018,.018,pwTin,IRON,6,true);
      tube(at(hinge,Y,-.007),at(hinge,Y,.007),.021,.021,brass,BRASS,6,true);
    }
  });
  // Curved iron bedstead with cast brass finials.
  for(const end of [-1,1]){
    const xx=X0+1.35+end*.898,h=end<0?.767:.571;
    for(const s of [-1,1]){
      const p=[xx,F+.302,Z1-.45+s*.319];
      lathe(p,[[.024,0],[.018,h-.305],[.044,h-.262],[.022,h-.22],[0,h-.213]],7,brass,BRASS);
    }
    const arch=i=>[xx,F+h+.108*sin(PI*i/8),Z1-.769+i*.07975];
    farMoulding(Array.from({length:9},(_,i)=>arch(i)),.021,brass,BRASS,5);
    for(const i of [2,4,6])tube([xx,F+.351,arch(i)[2]],arch(i),.012,.011,pwTin,IRON,5);
  }
  farLight([x+.477,F+.351,z],[.54,.137,.038],1.72);
  // Pinched folds at the edge of the mattress and a loose fringe.
  const row=i=>{
    const u=i/16,fold=(.026+.023*sin(19*u+.33))*sin(PI*u);
    const x=X0+1.46+u*.742;
    return [[x,F+.419,Z1-.136],[x-.022,F+.422+fold*.61,Z1-.54],
      [x,F+.422+fold,Z1-.778],[x,F+.374+fold*.83,Z1-.839-fold],
      [x-.018,F+.167+.031*cos(u*9),Z1-.85-fold]];
  };
  const folds=Array.from({length:17},(_,i)=>row(i));
  rvSheet(folds,[0,1,-1],()=>red,BROCADE,(r,c)=>[r/16,c*.25]);
  for(let i=1;i<=16;i++){
    const p=folds[i][4];
    tube(p,at(p,Y,-rnd(.034,.071)),.006,.002,tint(0x936447),CLOTH,3);
  }
  // A worn runner, laid between the bedstead and the iron hearth plate.
  const centre=[X0+1.971,F+.002,cz+.179],length=1.894,width=.941;
  const Q=(u,v)=>add(centre,[length*u,0,width*v]);
  face(Q(-.5,.5),Q(.5,.5),Q(.5,-.5),Q(-.5,-.5),Y,mul(red,.68),BROCADE);
  for(const s of [-1,1])for(let j=0;j<21;j++){
    const v=-.48+.048*j,a=Q(.5*s,v),b=at(a,X,s*rnd(.038,.087));
    face(a,b,at(b,Z,.009),at(a,Z,.018),Y,tint(0xa07e59),CLOTH);
  }
}

// ---- The high seat: a hunter's stand of birch poles at the wood's edge, looking south
// over the ravine, with an open stair up its north side and a roof of boards.
// Folded waxed cloth, strapped up for the wet climb. On end the
// two folded edges and the dark crease are still visible.
function pwSeatBundle(seat){
  const fold=tint(0x918064),shade=tint(0x514639),leather=tint(0x894434);
  const edge=[[-.128,.445],[-.144,.451],[-.147,.478],[-.134,.501],[-.099,.51],
    [.114,.511],[.144,.504],[.147,.484],[.119,.48],[.146,.472],[.141,.453],[.118,.445]];
  const ends=[-.251,-.17,-.053,.085,.17,.251],N=edge.length;
  let prev;
  for(const z of ends){
    const ring=edge.map(([x,y],k)=>{
      const tied=abs(z)===.17;
      return seat(x*(tied?.962:1),y+(y>.45?(tied?-.003:.004*cos(22*z+k)):0),.216+z);
    });
    for(let i=0;i<N;i++){
      const j=(i+1)%N;
      if(prev){
        const n=norm(cross(sub(ring[i],prev[i]),sub(prev[j],prev[i])));
        face(prev[i],ring[i],ring[j],prev[j],n,i===7||i===8?shade:fold,CLOTH,.135,.033);
      }
      if(abs(z)===.251){
        const n=mul(Z,Math.sign(z));
        rvFacet(seat(0,.48,.216+z),ring[i],ring[j],n,i>=8?shade:fold,CLOTH);
      }
    }
    prev=ring;
  }
  const brass=tint(0xb99660);
  for(const s of [-1,1]){
    const z=.216+s*.17;
    const path=[[-.12,.446],[-.144,.456],[-.141,.504],[-.104,.512],[.1,.514],[.144,.506],[.146,.456],[.106,.446]];
    for(let i=1;i<path.length;i++){
      const a=seat(...path[i-1],z),b=seat(...path[i],z),w=mul(Z,.013);
      face(sub(a,w),sub(b,w),add(b,w),add(a,w),norm(cross(Z,sub(b,a))),leather,CLOTH,.076,.025);
    }
    box(...seat(.073,.514,z),.039,.007,.036,brass,BRASS);
    box(...seat(.073,.517,z),.025,.004,.019,leather,CLOTH);
  }
}
function pwHighSeat(){
  const [cx,cz]=PW.seat,gs=farGround(cx,cz+1),P=gs+3.2,h=.9,lean=.32;
  // The legs, splayed, and their braces.
  const legs=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sz])=>{
    const top=[cx+sx*h,P-.05,cz+sz*h],foot=[cx+sx*(h+lean),0,cz+sz*(h+lean)];
    foot[1]=farGround(foot[0],foot[2])-.25;
    birchTube(foot,top,.085,.07,pwBark(.9),8,0,3.6,rnd(0,40));
    farPillar(foot[0],foot[2],.1,gs-1,P-.4);
    return [foot,top];
  });
  for(let i=0;i<4;i++){
    const [fa,ta]=legs[i],[fb,tb]=legs[(i+1)%4];
    tube(lerp(fa,ta,.12),lerp(fb,tb,.62),.04,.04,pwBark(.8),BARK,5);
    tube(lerp(fa,ta,.45),lerp(fb,tb,.45),.035,.035,pwBark(.8),BARK,5);
  }
  // The platform: bearers and boards.
  for(const sz of [-1,1])beam([cx-h-.15,P-.13,cz+sz*(h-.05)],[cx+h+.15,P-.13,cz+sz*(h-.05)],.14,.1,pwGrey,WOOD);
  for(let x=cx-h;x<cx+h-.01;x+=.15)block([x+.075,P-.032,cz],mul(Z,2*h+.1),mul(Y,.064),mul(X,.14),mul(pwPlank,rnd(.75,1)));
  // Corner posts up to the roof, a rail round three sides at hip height, a shooting rail.
  const roofLo=P+1.85,roofHi=P+2.15;
  for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const x=cx+sx*(h-.05),z=cz+sz*(h-.05);
    const high=mix(roofLo,roofHi,.5+(z-cz)/(2*h+.7))+.034;
    birchTube([x,P-.1,z],[x,high,z],.05,.045,pwBark(.83),6,3.6,3.7+high-P,rnd(0,40));
    skip(1);
    farPillar(x,z,.06,P-.2,roofHi);
  }
  const rail=(a,b,y)=>tube([a[0],y,a[1]],[b[0],y,b[1]],.035,.035,pwBark(.85),BARK,5);
  const c=(sx,sz)=>[cx+sx*(h-.05),cz+sz*(h-.05)];
  for(const y of [P+.5,P+1.0]){rail(c(-1,-1),c(1,-1),y);rail(c(-1,-1),c(-1,1),y);rail(c(1,-1),c(1,1),y)}
  rail(c(-1,1),[cx-.5,cz+h-.05],P+1);rail([cx+.5,cz+h-.05],c(1,1),P+1);
  box(cx,P+1.05,cz-h+.05,2*h,.04,.22,pwPlank);
  for(let x=cx-h+.08;x<cx+h-.05;x+=.12)box(x,P+.75,cz-h-.03,.1,.5,.025,mul(pwGrey,rnd(.7,1)));
  // Tuck the bench against the windbreak. The stair used to land
  // through its middle. Keep the case on the bench, off the wet deck.
  const seat=(x,y,z)=>[cx-.657+x,P+y,cz+z];
  beam(seat(0,.42,-.639),seat(0,.42,.639),.05,.318,pwPlank);
  for(const z of [-.536,.536])post(...seat(0,.199,z),.28,.398,.055,pwPlank);
  aside(farSeed('seat/cloth'),()=>pwSeatBundle(seat));
  skip(2);
  box(...seat(0,.475,-.314),.134,.06,.233,tint(0x6e2e23),CLOTH);
  farBox(cx-.818,cx-.498,cz-.639,cz+.639,P,P+.514);
  pwLantern([cx+.55,roofLo-.05,cz-.2],false);
  // The roof: boards falling to the front, under snow.
  const front=[cx,roofLo,cz-h-.35],back=[cx,roofHi,cz+h+.35],dv=norm(sub(front,back)),len=hypot(...sub(front,back));
  const up=norm(cross(dv,[1,0,0])),upv=up[1]<0?mul(up,-1):up,mid=lerp(front,back,.5);
  block(at(mid,upv,.04),[2*h+.5,0,0],mul(dv,len),mul(upv,.05),tint(0x5a4c40),WOOD);
  skip(2);
  pwSnowPad(at(mid,upv,.064),[h+.2,0,0],mul(dv,len/2-.05),.07);
  aside(farSeed('seat/trim'),()=>{
    const brass=tint(0xb4915e);
    beam(seat(0,.174,-.542),seat(0,.174,.542),.075,.048,pwDark);
    box(...seat(0,.508,-.314),.143,.024,.244,pwDark,CLOTH);
    box(...seat(.073,.489,-.314),.014,.037,.033,brass,BRASS);
    for(const s of [-1,1]){
      box(...seat(0,.484,-.314+s*.079),.147,.082,.013,tint(0x80492c),CLOTH);
      tube(seat(0,.517,-.314+s*.079),seat(0,.529,-.314+s*.079),.011,.008,brass,BRASS,6,true);
      // Side joists lap underneath the transverse bearers. Two
      // string courses on the shooting rail catch every loose paling.
      const a=cx+.842*s;
      beam([a,P-.119,cz-.813],[a,P-.119,cz+.813],.12,.082,pwDark);
      const y=P+.75+s*.208;
      beam([cx-.88,y,cz-.898],[cx+.88,y,cz-.898],.089,.062,pwPlank);
      for(let i=0;i<14;i++){
        const p=[cx-h+.08+.12*i,y,cz-.947];
        pwNail(p,mul(X,.011),mul(Y,.011),pwTin,mul(Z,-1));
        skip(2);
      }
    }
    for(const side of [-1,1]){
      const off=[side*(h-.05),-.025,0];
      beam(add(front,off),add(back,off),.09,.09,pwDark);
      const verge=[side*1.122,-.01,0];
      beam(add(front,verge),add(back,verge),.124,.068,pwGrey);
      // Diagonal braces stay outside the climber's headroom.
      for(const s of [-1,1]){
        const p=[cx+side*.85,P+1.55,cz+s*.85];
        beam(p,add(p,[0,.414+s*.04,-s*.504]),.064,.063,pwPlank);
        tube(at(p,X,-side*.061),at(p,X,side*.063),.022,.023,brass,BRASS,6,true);
      }
    }
    // Knees under the seat deck, each mortised into its own pole.
    for(const [foot,top] of legs){
      const side=Math.sign(top[0]-cx),sd=Math.sign(top[2]-cz);
      beam(lerp(foot,top,.752),[cx+side*.28,P-.141,cz+sd*.85],.074,.069,pwGrey);
      tube([cx+side*.9,P-.116,cz+sd*.86],[cx+side*.9,P-.116,cz+sd*.985],.034,.026,pwTin,IRON,6,true);
    }
    // An extended brass glass resting on the shooting rail, held
    // between a pair of low wooden stops. A silk strap drops over it.
    const p=(x,h,d=0)=>[cx+x,P+1.07+h,cz-.85+d];
    const lens=tint(0x284856),leather=tint(0x66302b),height=.0645;
    for(const s of [-1,1]){
      for(const d of [-1,1])box(...p(-.15+.248*s,.018,d*(s>0?.063:.053)),.062,.036,.034,pwDark);
    }
    const glass=x=>p(x,height);
    for(const [a,b,r,col,mat] of [[-.559,-.413,.038,brass,BRASS],[-.419,-.233,.045,pwTin,IRON],
      [-.238,.186,.059,leather,CLOTH],[.184,.283,.063,brass,BRASS]]){
      tube(glass(a),glass(b),r,r,col,mat,10,true);
    }
    for(const [a,r] of [[-.558,.047],[-.418,.052],[-.228,.065],[.176,.066],[.278,.068]]){
      villageLatheX(glass(a),[[r-.015,-.014],[r,-.011],[r+.001,.008],[r-.003,.012],[r-.016,.014]],10,brass,BRASS);
      skip(2);
    }
    villageLatheX(glass(.28),[[.047,.001],[.051,.009],[.036,.014],[0,.017]],12,lens,GLASS);
    skip(2);
    aside(farSeed('seat/glass'),()=>{
      // Rolled brass edges on the leather, with two studs for the strap.
      for(const x of [-.199,.147])tube(glass(x-.004),glass(x+.004),.061,.061,brass,BRASS,10,true);
      for(const x of [-.224,.181])tube(p(x,height,.058),p(x,height,.078),.014,.01,brass,BRASS,6,true);
      tube(glass(-.351),glass(-.338),.048,.048,brass,BRASS,10,true);
      // A recessed eyepiece and an engraved focus scale.
      villageLatheX(glass(-.561),[[0,-.011],[.023,-.009],[.025,.004]],10,lens,GLASS);
      villageLatheX(glass(-.568),[[.021,.002],[.026,-.013],[.039,-.012],[.042,.004]],10,pwTin,IRON);
      // Cut the ticks along the upper forward facet of the draw tube.
      for(let i=0;i<=10;i++){
        const x=-.401+.014*i;
        if(i===4)continue;
        const a=p(x,height+.026,.036),b=p(x,height+.043,.014);
        tube(a,i%3===0?b:lerp(a,b,.57),.0025,.002,brass,BRASS,4);
      }
    });
    const strap=[];
    for(let j=0;j<=12;j++){
      const f=j/12,w=sin(f*PI);
      strap.push(p(-.224+.405*f,height-.296*w*w,.066+.114*w));
    }
    farMoulding(strap,.009,leather,CLOTH,4);
    // The dark lantern needs a hanger down from the sloping boards.
    tube([cx+.55,roofLo-.05,cz-.2],[cx+.55,mid[1]+.02,cz-.2],.007,.007,pwIron,IRON,4);
    beam(add(front,[-1.13,-.016,0]),add(front,[1.13,-.016,0]),.1,.06,pwGrey);
    beam(add(back,[-1.13,-.016,0]),add(back,[1.13,-.016,0]),.1,.06,pwGrey);
    for(const z of [-.858,.858]){
      const p=[cx,P+1.972+.12*z,cz+z];
      beam(at(p,X,-1.154),at(p,X,1.154),.087,.094,pwPlank);
    }
  });
  for(let x=cx-h-.2;x<cx+h+.2;x+=rnd(.1,.25))if(rnd()<.6)pwIcicle([x,roofLo-.04,front[2]+.02],rnd(.04,.3),rnd(.006,.014));
  // The stair, open treads between two pole stringers, with a hand rail each side.
  const zt=cz+h,steps=11,run=.285,rise=(P-gs)/steps,zf=zt+steps*run-run;
  for(const sx of [-1,1]){
    const a=[cx+sx*.5,gs-.15,zf+run*.6],b=[cx+sx*.5,P-.1,zt];
    birchTube(a,b,.06,.055,pwBark(.88),7,0,4,rnd(0,40));
    birchTube(at(a,Y,1.05),at(b,Y,1.05),.025,.025,pwBark(.75),5,0,hypot(...sub(a,b)),rnd(0,40));
    skip(1);
    tube(add(a,[0,-.05,0]),add(a,[0,1.1,0]),.035,.03,pwBark(.85),BARK,5);
    farWall(a[0],a[2],b[0],b[2],.06,gs-1,P+1.1);
  }
  for(let k=1;k<steps;k++){
    const y=gs+k*rise,z=zf-(k-1)*run;
    const end=k===steps-1?zt:z-run*.5;
    const p=[cx,y-.025,(z+run*.5+end)/2];
    pwBoard(at(p,X,-.5),at(p,X,.5),.05,z+run*.5-end+.01,mul(pwPlank,rnd(.75,1)));
  }
  aside(farSeed('seat/access'),()=>{
    pwSeatStair(cx,gs,P,zt,zf,run,steps);
    pwSeatCanvas(cx,cz,P);
  });
  // Walking: the treads, the platform, the rails.
  farFloor((x,z)=>{
    if(abs(x-cx)<=.5&&z<=zf+run*.5&&z>zt){const k=clamp(Math.ceil((zf+run*.5-z)/run),1,steps-1);return gs+k*rise}
    if(abs(x-cx)<=h&&abs(z-cz)<=h)return P;
    return null;
  },[cx-h,cx+h,cz-h,zf+run]);
  const W=(a,b)=>farWall(a[0],a[1],b[0],b[1],.07,P+.05,P+1.2);
  W(c(-1,-1),c(1,-1));W(c(-1,-1),c(-1,1));W(c(1,-1),c(1,1));W(c(-1,1),[cx-.5,cz+h-.05]);W([cx+.5,cz+h-.05],c(1,1));
}

// Make the seat's steps read clearly against the trees behind them.
// The stringers support the treads where the walking plane begins.
// Close the loose upper ends of the rails and reinforce the landing.
function pwSeatStair(cx,gs,P,zt,zf,run,steps){
  const brass=tint(0x9f7847),wood=tint(0x504439);
  const rise=(P-gs)/steps;
  for(const side of [-1,1]){
    const x=cx+side*.5;
    const A=[x,gs-.15,zf+run*.6],B=[x,P-.1,zt];
    const anchor=at(B,Y,1.05);
    tube(B,at(B,Y,1.129),.046,.043,pwPlank,WOOD,6);
    tube(at(anchor,Y,-.019),[x,P+1,zt-.06],.043,.043,pwDark,WOOD,5);
    tube(at(anchor,Y,.038),at(anchor,Y,.129),.056,.01,brass,BRASS,6,true);
    const rail=t=>at(lerp(A,B,t),Y,1.05);
    for(const t of [.324,.674]){
      tube(lerp(A,B,t),rail(t),.032,.03,pwDark,WOOD,5);
      tube(rail(t-.012),rail(t+.012),.048,.047,pwIron,IRON,5,true);
    }
    // A short sling of stitched leather protects the weathered handrail.
    farSweep([.725,.728,.923,.926].map(rail),[.018,.034,.036,.018],6,tint(0x612f25),CLOTH);
    for(const t of [.732,.914]){
      farSweep([t-.001,t,t+.008,t+.009].map(rail),[.029,.04,.04,.029],6,brass,BRASS);
    }
    for(let k=1;k<steps;k++){
      const z=zf-run*(k-1),y=gs+rise*k;
      const root=lerp(A,B,(A[2]-z)/(A[2]-B[2]));
      const end=[x,y-.05,z];
      const q=at(end,X,-side*.113);
      // Lap the cleat into a horizontal shoe instead of poking
      // through the walking plane as the stair meets the landing.
      const shoe=at(q,Y,-.032);
      beam(at(root,Y,-.065),shoe,.054,.056,wood);
      beam(at(shoe,Z,-.113),at(shoe,Z,.12),.066,.074,pwGrey);
      pwNail([x-side*.106,y+.004,z],mul(X,.016),mul(Z,.016),pwTin);
    }
  }
}

// Waxed canvas on the windward wall of the high seat. The ties fasten
// to the existing rails and the fabric sags in the middle. Keep the
// top and the south-facing lookout open.
function pwSeatCanvas(cx,cz,P){
  const red=tint(0x642333),hem=tint(0x93704a),rope=tint(0x836d59);
  const Q=(i,t)=>{
    const f=i/16,dip=sin(PI*f);
    const x=.895+.128*dip*sin(PI*t)+.034*sin(f*29+2*t)*dip;
    return [cx-x,P+.99-t*.524-.044*dip+.024*t*sin(f*22),cz+1.56*(f-.5)];
  };
  pwRibbon(16,5,Q,X,red);
  for(let i=0;i<16;i++){
    const a=Q(i,1),b=Q(i+1,1);
    face(a,b,at(b,Y,-.024),at(a,Y,-.024),mul(X,-1),hem,CLOTH,.09,.024);
  }
  for(let i=0;i<=16;i+=4){
    for(const j of [0,1]){
      const p=Q(i,j),q=[cx-.85,P+(j===0?1:.5),p[2]];
      tube(p,q,.012,.012,rope,CLOTH,4);
      tube(at(q,Z,-.018),at(q,Z,.018),.039,.039,rope,CLOTH,6);
    }
  }
}

// ---- The ravine's dressing.
// The point q from the middle at sample i, on side, at height y; and the way out from
// that wall into the ravine.
const pwSpine=(i,side,q,y)=>[RV.x0+i*RV.step-RV.tz[i]*side*q,y,RV.z[i]+RV.tx[i]*side*q];
const pwInward=(i,side)=>[RV.tz[i]*side,0,-RV.tx[i]*side];
const pwRock=k=>tint(0x57534d,k);
// Wet slate, plank and stone, for snow to thin out into.
const pwWet=tint(0x34322f);

// ---- The ravine's rock. Thick beds of pale stone and thin ones between them run through
// both walls on one gentle dip, so a bed that shows on the north side shows again on the
// south. Joints break every bed into blocks that stand out by different amounts: the thick
// beds jut, the thin ones are eaten back under them, and snow lies on the ledges between.
// The rock is closest-grained where the paths run, from RV_NEAR[0] to RV_NEAR[1].
const RV_NEAR=[-68,54];
const rvNear=x=>x>RV_NEAR[0]&&x<RV_NEAR[1];
const rvSample=(k,x)=>{const f=clamp((x-RV.x0)/RV.step,0,RV.n-1.001),i=floor(f);return mix(RV[k][i],RV[k][i+1],f-i)};
// A point of the ravine: x along it, on its north (side 1) or south (-1) side, q metres out
// from its middle, at height y. West of its start the two sides bend round to meet at the
// middle of the head.
const RV_HEAD=5*PI/2;
function rvAt(x,side,q,y){
  if(x<RV.x0){const a=PI/2+(RV.x0-x)/5;return [RV.x0+cos(a)*q,y,RV.z[0]+side*sin(a)*q]}
  return [x-rvSample('tz',x)*side*q,y,rvSample('z',x)+rvSample('tx',x)*side*q];
}
const rvGround=(x,side,q)=>{const p=rvAt(x,side,q,0);return farGround(p[0],p[2])};
// Out of the wall into the open ravine.
const rvOut=(x,side)=>norm(sub(rvAt(x,side,1,0),rvAt(x,side,2,0)));
// Where the ground's own wall stands at height y.
function rvWall(x,side,y){
  let a=rvSample('f',x)*.6,b=rvSample('w',x)+.5;
  for(let k=0;k<14;k++){const m=(a+b)/2;if(rvGround(x,side,m)<y)a=m;else b=m}
  return (a+b)/2;
}
// Clear of the two crossings: 0 under them, 1 away from them.
function rvOpen(x,side){
  const p=rvAt(x,side,rvSample('w',x),0);
  return min(smooth(1.1,1.9,abs(pwLocal(PW_BRIDGE,p[0],p[2])[1])),smooth(.8,1.7,abs(pwLocal(PW_LOG,p[0],p[2])[1])));
}
// The blocks as laid, by side and by stretches of 4 m, for the ice that runs over them.
const rvBlocks=new Map();
function rvFront(x,side,y){
  let q=rvWall(x,side,y);
  for(const b of rvBlocks.get(side*1000+floor(x/4))||[])if(x>b.x0-.12&&x<b.x1+.12&&y>b.lo-.12&&y<b.hi+.12)q=min(q,b.q+b.yaw*clamp(2*(x-b.x0)/(b.x1-b.x0)-1,-1,1)-.13);
  return q;
}
// One facet of broken stone, its normal toward out.
function rvFacet(a,b,c,out,col,m=ROCK){
  let n=cross(sub(b,a),sub(c,a));
  const l=hypot(...n),flip=dot(n,out)<0;
  if(l<1e-5)return;
  n=mul(n,(flip?-1:1)/l);
  // Of two level directions take the one that runs along the face, so the grain never smears.
  const flat=abs(n[1])>.7,[i,k]=abs(.6*n[0]-.8*n[2])>.55*hypot(n[0],n[2])?[.8,.6]:[.6,-.8];
  for(const p of flip?[a,c,b]:[a,b,c])V(p,n,flat?p[0]:p[0]*i+p[2]*k,flat?p[2]:p[1],col,m);
}
const rvQuad=(a,b,c,d,out,col,m)=>{rvFacet(a,b,c,out,col,m);rvFacet(a,c,d,out,col,m)};
// A soft surface over rows of points, its normals smoothed across the grid and toward out:
// snow, cloth, turf and ice. col and lay supply tint and UVs. For snow lay gives the depth
// and whether it lies on open ground. With no out, keep the grid's own orientation
// around a closed ring or a fold which doubles back on itself.
function rvSheet(rows,out,col,m,lay){
  const R=rows.length-1,C=rows[0].length-1,N=rows.map((row,r)=>{
    const ring=hypot(...sub(row[0],row[C]))<1e-9,prev=rows[max(0,r-1)],next=rows[min(R,r+1)];
    return row.map((_,c)=>{
      const n=cross(sub(next[c],prev[c]),sub(row[c<C?c+1:ring?1:C],row[c?c-1:ring?C-1:0])),l=hypot(...n);
      return l<1e-9?norm(out||Y):mul(n,(out&&dot(n,out)<0?-1:1)/l);
    });
  });
  // Lay the grain so that it runs on up a slope: height and depth must add, not cancel.
  const deep=m!==SNOW&&m!==ICE&&N.reduce((t,row)=>t+row.reduce((q,n)=>q+n[2],0),0)>0?-.8:.8;
  function point(r,c){
    const p=rows[r][c];
    let u,v;
    if(lay)[u,v]=lay(r,c);
    else if(m===ICE){u=c*.2;v=r*.3}
    else{u=p[0]*.8+p[2]*.6;v=p[1]+p[2]*deep}
    V(p,N[r][c],u,v,col(r,c),m);
  }
  // Work in row and column numbers. The two triangles share the
  // first point and need no temporary arrays of corner pairs.
  function tri(r,c,br,bc,cr,cc){
    const a=rows[r][c],n=cross(sub(rows[br][bc],a),sub(rows[cr][cc],a));
    if(hypot(...n)<1e-5||m===SNOW&&max(lay(r,c)[0],lay(br,bc)[0],lay(cr,cc)[0])<=0)return;
    const flip=dot(n,N[r][c])+dot(n,N[br][bc])+dot(n,N[cr][cc])<0;
    point(r,c);
    if(flip){point(cr,cc);point(br,bc)}
    else{point(br,bc);point(cr,cc)}
  }
  for(let r=1;r<=R;r++)for(let c=1;c<=C;c++){
    tri(r-1,c-1,r-1,c,r,c);
    tri(r-1,c-1,r,c,r,c-1);
  }
}
// Snow over rows of points: lay(r, c) is how deep it lies, and it thins out into the colour
// under it, or into the ground's own where it lies as a drift on open ground.
function rvSnowSheet(rows,out,lay,under=pwWet,ground=0){
  rvSheet(rows,out,()=>under,SNOW,(r,c)=>[lay(r,c),ground]);
}
// Snow on a board or a roof slope, a pad with a soft rim: o its middle, u and v its two half
// lengths, h how thick it lies. slip bares that share of it along the +v edge, unevenly.
function pwSnowPad(o,u,v,h,{slip=0,under=pwWet,nu=6}={}){
  const up0=norm(cross(u,v)),up=up0[1]<0?mul(up0,-1):up0,vs=[-1,-.93,-.3,.45,.9,1],k=o[0]*1.3+o[2]*.9,us=[-1];
  for(let i=0;i<=nu;i++)us.push(-.965+1.93*i/nu);
  us.push(1);
  const rim=[1,-.1,1,1,.8,-.1];
  const rows=us.map((a,i)=>vs.map((b,j)=>{
    const end=i===0||i===us.length-1||j===0||j===5,bare=slip*(.25+1.5*farNoise(a*2.3+k,k)),e=b>0?b*(1-bare):b;
    return at(at(at(o,u,a),v,e),up,end?-.012:h*(.65+.7*farNoise(a*3+k,b*2.2-k)));
  }));
  rvSnowSheet(rows,up,(r,c)=>r===0||r===us.length-1||c===0||c===5?.05:1,under);
}
// Snow on the crown of a boulder of half sizes r about p, reaching down its shoulders to
// different depths.
function pwSnowCap(p,r,k=10){
  const ph=rnd(0,TAU),rows=[.45,.72,1.12,PI/2].map((a,j)=>Array.from({length:k+1},(_,i)=>{
    const t=(i%k)/k*TAU,e=j<3?a+.2*sin(t*2+ph)+.12*sin(t*3-ph):a,h=1+.05*j;
    return add(p,[cos(e)*cos(t)*r[0]*h,sin(e)*r[1]*h,cos(e)*sin(t)*r[2]*h]);
  }));
  rvSnowSheet(rows,Y,j=>[-.1,.75,1.1,1.1][j]);
}

// Where along the ravine the brook comes over the north lip.
function pwFallAt(){
  const [bx,bz]=PW.brook[PW.brook.length-1];
  let x=bx;
  for(let k=0;k<4;k++)x+=bx-rvAt(x,1,bz-rvSample('z',x),0)[0];
  return x;
}
function ravineCliffs(){
  const dip=x=>x*.045+1.5*farNoise(x*.021+3,8.8);
  // Each parting between two beds rolls a little on its own.
  const parting=(k,x)=>(farNoise(x*.17+k*3.7,k*1.9)-.5)*.55;
  const beds=[];
  for(let y=-20;y<9;){
    const thick=rnd(1.05,1.95);
    beds.push({y,h:thick,out:rnd(.3,.58),tone:rnd(.9,1.12),thick:true});y+=thick;
    for(let n=floor(rnd(1,4));n>0;n--){const h=rnd(.32,.74);beds.push({y,h,out:rnd(0,.22),tone:rnd(.45,.9)});y+=h}
  }
  // Whole bays of the wall stand forward as buttresses from the foot to the lip, and between
  // them the rock has come away in clefts where the beds run out.
  const bay=(x,side,y)=>.8*smooth(.5,.8,farNoise(x*.21+side*13,y*.05+2))-.2;
  const cleft=(x,side,y)=>farNoise(x*.37+side*29+5,y*.07)>.84;
  const fallAt=pwFallAt();
  rvBlocks.clear();
  for(const side of [1,-1]){
    // What blocks from the beds below already fill of each bed.
    const filled=beds.map(()=>[]);
    beds.forEach((bed,k)=>{
      const row=[];
      let slant=0;
      for(let x=RV.x0-RV_HEAD+.05;x<206;){
        const near=rvNear(x)||x<RV.x0+4;
        let w=(bed.thick?.75+3.3*rnd()**1.8:.5+2.3*rnd()**1.6)*(near?1:2.1),x0=x,x1=x+w;
        const own=rnd(-.42,.55),shade=rnd(.74,1.2),snow=rnd(),from=slant,yaw=rnd(-.34,.34),rise=rnd(-1,1)**3*.3,tall=rnd(),sunk=rnd(),run=rnd();
        const full=filled[k].find(([a,b])=>a<x1-.05&&b>x0+.05);
        if(full){
          if(full[0]-x0<.55){x=full[1]+.03;slant=0;continue}
          x1=full[0]-.03;w=x1-x0;
        }
        const xm=(x0+x1)/2;
        // The joints lean, now one way and now the other, and both blocks lean with them.
        slant=full?0:rnd(-.34,.34)*bed.h;
        x=x1+rnd(.01,.09);
        const y0=bed.y+dip(xm)+parting(k,xm);
        if(y0<rvSample('bed',xm)+.2)continue;
        // Here and there a block goes up through the thin beds over it, so no course runs far.
        let top=k+1;
        if(tall<(bed.thick?(near?w<2.4?.38:.12:.9):.16))for(let n=near?run<.4?2:1:3;n>0&&top<beds.length&&!beds[top].thick&&!filled[top].some(([a,b])=>a<x1&&b>x0);n--)top++;
        const W=rvSample('w',xm),open=rvOpen(xm,side);
        const cap=min(rvGround(x0,side,W+.25),rvGround(x1,side,W+.25))-.2-.5*(1-open);
        const y1=min((top<beds.length?beds[top].y:9)+dip(xm)+parting(top,xm)-(sunk<.3?sunk*bed.h*.8:0),cap);
        if(y1-y0<.24)continue;
        // The brook has cut itself a notch.
        const notch=side>0?abs(xm-fallAt)-w/2:9;
        if(notch<.35&&y1>cap-1.3)continue;
        // The head keeps its cave open.
        if(xm<RV.x0-RV_HEAD+3&&y0<RV.bed[0]+8)continue;
        const a=rvWall(xm,side,y0),b=rvWall(xm,side,y1);
        // No cladding where the wall lies back into the scree.
        if((b-a)/(y1-y0)>1.5)continue;
        const gone=cleft(xm,side,y0);
        if(gone&&!bed.thick)continue;
        for(let n=k+1;n<top;n++)filled[n].push([x0,x1]);
        const stand=clamp(bed.out+bay(xm,side,y0)+.8*(farFbm(xm*.085+side*31,5.5,3)-.43)+own,.05,notch<1.8?.16:gone?.06:1.3);
        row.push({side,x0,x1,y0,y1,cap,near,snow,bed,yaw:clamp(yaw,-.25*w,.25*w),rise:clamp(rise,-.12*w,.12*w),from,to:slant,lo:y0-.05,hi:y1+.02,col:tint(0x8d877c,bed.tone*shade*(gone?.55:1)),
          q:min((a+b)/2-stand,a-.05)});
      }
      row.forEach((b,i)=>{
        const l=row[i-1],r=row[i+1];
        rvBlock(b,l&&b.x0-l.x1<.1?l.q:9,r&&r.x0-b.x1<.1?r.q:9);
        for(let c=floor(b.x0/4);c<=floor(b.x1/4);c++){
          const key=side*1000+c;
          if(!rvBlocks.has(key))rvBlocks.set(key,[]);
          rvBlocks.get(key).push(b);
        }
      });
    });
  }
}
// A block between two joints, weathered: its face in one or two facets shaded round toward
// its edges, its corners broken away, its top running back into the wall under snow that
// thins out before the edge. Its cheeks show where it stands proud of the blocks beside it,
// whose faces are at ql and qr. Nobody can stand beneath one, so none has an underside.
function rvBlock(b,ql,qr){
  const {side,x0,x1,y0,y1,near,col}=b,h=y1-y0,mid=near&&(b.bed.thick&&y1>b.cap-7?x1-x0>.9:x1-x0>1.9);
  const out=rvOut((x0+x1)/2,side),along=norm(sub(rvAt(x1,side,b.q,0),rvAt(x0,side,b.q,0)));
  const snowy=b.snow<.8,lift=snowy?rnd(.03,.17):0,worn=rnd(.35,.8);
  const cols=(mid?[0,rnd(.25,.75),1]:[0,1]).map(t=>{
    const x=mix(x0,x1,t),lean=mix(b.from,b.to,t)*h/b.bed.h,end=t===0||t===1;
    // Now and then a whole corner has gone.
    const gone=end&&rnd()<.4,bite=min(1.1,h)*(gone?rnd(.3,.8):rnd(.06,.26)),q=b.q+b.yaw*(2*t-1)+(end?rnd(-.02,.13)+(gone?rnd(.05,.2):0):-rnd(0,.22)),back=rnd(-.05,.2)*h;
    const edge=q+back+bite*rnd(.35,.9),y=min(b.cap,y1+b.rise*(2*t-1)),wall=max(rvWall(x,side,y1)+.3,edge+.14);
    return {t:2*t-1,foot:rvAt(x,side,q,y0-rnd(0,.09)),brow:rvAt(x+lean*.8,side,q+back,y-bite),edge:rvAt(x+lean,side,edge,y),wide:wall-edge,
      back:rvAt(x+lean,side,wall,y+lift),root:rvAt(x,side,max(rvWall(x,side,y0)+.2,q+.2),y0)};
  });
  // Remember the actual feet of thick beds, including the corners
  // that have broken off. The fringe of icicles needs this seam.
  if(near&&b.bed.thick)b.ledge=cols.map(c=>[mix(x0,x1,(c.t+1)*.5),c.foot]);
  // One facet, each corner's normal drawn toward the way a worn block turns there.
  const soft=(list,tone)=>{
    const [p,q,r]=list.map(([c,k])=>c[k]);
    let n=cross(sub(q,p),sub(r,p));
    const l=hypot(...n),flip=dot(n,add(out,mul(Y,.4)))<0;
    if(l<1e-5)return;
    n=mul(n,(flip?-1:1)/l);
    const [i,k]=abs(.6*n[0]-.8*n[2])>.55*hypot(n[0],n[2])?[.8,.6]:[.6,-.8];
    for(const [c,f] of flip?[list[0],list[2],list[1]]:list){
      const w=norm(add(add(mul(out,f==='edge'?.5:1),mul(along,c.t*.8)),mul(Y,f==='foot'?-.12:f==='brow'?.35:1))),m=norm(lerp(n,w,worn));
      V(c[f],dot(m,n)>.05?m:n,c[f][0]*i+c[f][2]*k,c[f][1],f==='edge'?mul(tone,1.12):tone,ROCK);
    }
  };
  for(let i=1;i<cols.length;i++){
    const a=cols[i-1],c=cols[i],tone=mul(col,rnd(.84,1.12));
    if(rnd()<.5){soft([[a,'foot'],[c,'foot'],[c,'brow']],tone);soft([[a,'foot'],[c,'brow'],[a,'brow']],tone)}
    else{soft([[c,'foot'],[c,'brow'],[a,'brow']],tone);soft([[c,'foot'],[a,'brow'],[a,'foot']],tone)}
    soft([[a,'brow'],[c,'brow'],[c,'edge']],tone);soft([[a,'brow'],[c,'edge'],[a,'edge']],tone);
    if(!snowy)rvQuad(a.edge,c.edge,c.back,a.back,Y,mul(col,.8));
  }
  if(snowy){
    // Deeper against the wall, blown thin along the edge.
    const rim=cols.map(()=>rnd(-.2,.4)),deep=cols.map(c=>min(1.5,.8+c.wide));
    rvSnowSheet([cols.map(c=>c.edge),cols.map(c=>c.back)],Y,(r,c)=>r?deep[c]:rim[c],mul(col,.36));
  }
  for(const [c,q,s] of [[cols[0],ql,-1],[cols[cols.length-1],qr,1]]){
    if(q<b.q+.03)continue;
    const n=mul(along,s),shade=mul(col,.72);
    rvFacet(c.foot,c.brow,c.root,n,shade);rvFacet(c.brow,c.back,c.root,n,shade);rvFacet(c.brow,c.edge,c.back,n,shade);
  }
}

// A point along a drawn edge of the ravine. Each entry is the
// original station and the corresponding displaced mesh vertex.
function rvEdge(edge,x){
  let lo=0,hi=edge.length-1;
  while(hi-lo>1){
    const m=(lo+hi)>>1;
    if(x<edge[m][0])hi=m;
    else lo=m;
  }
  const f=clamp((x-edge[lo][0])/(edge[hi][0]-edge[lo][0]));
  // A crossing interrupts the turf. Stop at the nearer end of it.
  if(edge[hi][2])return edge[f<.5?lo:hi][1];
  return lerp(edge[lo][1],edge[hi][1],f);
}

// How far out from the ravine's middle the ragged edge of the turf lies.
const rvReach=(x,side)=>rvSample('w',x)-.08-(.02+.6*farFbm(x*.42+side*9,3.7,3)+.2*(farNoise(x*1.7,side*5+2)-.5)+.3*(farNoise(x*2.9,side*11)-.5))*rvOpen(x,side);
// The lip: a mat of dead turf and roots standing out over the drop, ragged where it has
// fallen away, with snow curling over it here and there, roots hanging down the rock and
// dead grass over the edge.
function ravineLip(){
  const fall=pwFallAt(),turf=tint(0x544635),mat=tint(0x33281e);
  for(const side of [1,-1]){
    let rows=[],tones=[];
    const edge=[];
    const flush=x=>{
      // Its worn top, and under a sharp edge the dark of torn earth and root.
      if(rows.length>1){
        rvSheet(rows.map(p=>p.slice(0,3)),add(rvOut(x,side),mul(Y,2)),(r,c)=>tones[r][c],MOSS);
        rvSheet(rows.map(p=>p.slice(2)),rvOut(x,side),(r,c)=>mul(mat,(c?.55:1.1)*tones[r][3]),MOSS);
      }
      rows=[];tones=[];
    };
    for(let x=RV.x0-RV_HEAD;x<200;x+=rvNear(x)?rnd(.26,.56):rnd(.9,2)){
      if(rvOpen(x,side)<.05){flush(x);continue}
      const w=rvSample('w',x),q=rvReach(x,side),g=rvGround(x,side,w+.2),deep=rnd(.05,.32),k=rnd(.6,.95)+.45*farNoise(x*.9,side*7+4),b=w+rnd(.25,1.2);
      // It thins to nothing where it stops short of a crossing.
      const o=smooth(.05,.6,rvOpen(x,side));
      rows.push([rvAt(x,side,b,rvGround(x,side,b)-.05),rvAt(x,side,w+.02,g+.02*o-.04*(1-o)),rvAt(x,side,mix(w,q,o),g-.05-.05*farNoise(x*1.3,side*4)-.2*(w-q)*o),
        rvAt(x,side,mix(w,q,o)+rnd(.02,.2),g-.13-.2*(w-q)-deep*o)]);
      edge.push([x,rows.at(-1)[2],rows.length===1]);
      tones.push([mul(turf,1.36*k),mul(turf,1.17*k),mul(turf,k),k]);
      if(rows.length>9){const keep=[rows.at(-1),tones.at(-1)];flush(x);rows=[keep[0]];tones=[keep[1]]}
    }
    flush(200);
    if(side===1)RV.fallEdge=edge.filter(([x])=>abs(x-fall)<3);
    // What hangs from its edge: dead grass and the ends of fine roots, thick here and bare there.
    for(let x=RV_NEAR[0];x<RV_NEAR[1];x+=rnd(.05,.22)){
      if(rvOpen(x,side)<.3||farNoise(x*.9,side*7+1)<.36)continue;
      const out=rvOut(x,side),along=[-out[2],0,out[0]],k=rnd(.004,.013),L=rnd(.12,.5)*(.5+farNoise(x*.6,side*3+5));
      const o=rvEdge(edge,x),e=at(at(at(o,Y,-L*rnd(.83,1.14)),out,rnd(-.01,.07)),along,rnd(-.12,.12));
      const col=mul(pick([turf,mat,tint(0x6b5b40)]),rnd(.7,1.2));
      V(at(o,along,-k),out,0,0,col,GRASS);V(at(o,along,k),out,1,0,col,GRASS);V(e,out,.5,1,mul(col,.8),GRASS);
    }
    // Snow curling over the edge in drifts, thinning out behind into what lies on the ground.
    for(let x=RV_NEAR[0];x<RV_NEAR[1];x+=rnd(2.4,8)){
      const L=rnd(1.4,4.8),n=Math.ceil(L/.36),rows=[],deep=[],s=rnd(0,99);
      if(rvOpen(x,side)*rvOpen(x+L/2,side)*rvOpen(x+L,side)<.95)continue;
      for(let k=0;k<=n;k++){
        // f is how much lies here, none on the brook's ice or its banks. Where it is little the sheet dips under the turf.
        const t=k/n,u=x+L*t,f=sin(PI*t)**.8*(.3+1.1*farNoise(u*2.1,side*3+s))*(side>0?smooth(1.8,2.6,abs(u-fall)):1),w=rvSample('w',u),q=rvReach(u,side),g=rvGround(u,side,w+.2),o=max(q+.25,w+.7*f*farNoise(u*1.3,s+8)),b=o+.2+.6*f,h=min(.17,.3*f-.045),sag=.05+.2*(w-q);
        rows.push([rvAt(u,side,b,rvGround(u,side,b)-.04),rvAt(u,side,(b+o)/2,rvGround(u,side,(b+o)/2)+h*.7),rvAt(u,side,o,rvGround(u,side,o)+h),rvAt(u,side,q+.06,g-sag+h),
          rvAt(u,side,q-.08*f,g-sag-.06+h*.4),rvAt(u,side,q+.05,g-sag-.1-.1*f)]);
        deep.push(1.5*f-.35);
      }
      rvSnowSheet(rows,add(rvOut(x,side),mul(Y,1.4)),(r,c)=>[-.2,.6,1,1,.8,-.1][c]*(c&&c<5?deep[r]:1),pwWet,1);
    }
    // Roots, out from under the turf and down the face of the rock, hanging clear of the ledges.
    for(let x=-70;x<44;x+=rnd(1.4,4)){
      if(rvOpen(x,side)<.9)continue;
      const len=rnd(1,3.2),r=rnd(.012,.034),col=tint(0x4a3a2e,rnd(.75,1.1)),drift=rnd(-.35,.35),ph=rnd(0,TAU);
      const w=rvSample('w',x),g=rvGround(x,side,w+.35),n=Math.ceil(len/.42),out=rvOut(x,side),along=[-out[2],0,out[0]];
      const line=Array.from({length:n+1},(_,k)=>{
        const h=k/n*len,u=x+drift*h+.09*sin(ph+h*3.1)+.04*sin(ph*2+h*8),y=g-.2-h;
        // It swings out over a ledge only gradually, and goes down behind one that stands
        // farther out than that.
        const lip=rvReach(u,side);
        return {u,y,q:clamp(rvFront(u,side,y)-.04,lip-.03-.24*h,lip+.05*sin(ph+h*3))};
      });
      for(let k=1;k<=n;k++)line[k].q=min(line[k].q,line[k-1].q+.07);
      const points=[rvAt(x,side,w+.1,g-.16),...line.map(({u,y,q})=>rvAt(u,side,q,y))];
      farSweep(points,points.map((_,i)=>i>n?0:r*(1-.85*i/(n+1))),3,col);
      for(let k=1;k<=n;k++){
        skip(2);
        const e=points[k+1];
        if(k<n&&rnd()<.6){
          const d=rnd(-.3,.3),m=add(e,add(mul(out,rnd(.01,.08)),add(mul(along,d),[0,-rnd(.08,.2),0]))),L=rnd(.15,.5);
          tube(e,add(m,[0,-L*.6,0]),r*.4,0,col,BARK,3);
        }
      }
    }
  }
  const grass=rimGrassKit();
  for(const side of [1,-1])for(let x=RV_NEAR[0];x<RV_NEAR[1];x+=rnd(.7,3)){
    if(rvOpen(x,side)<.8)continue;
    const q=rvReach(x,side)+rnd(.02,.4),p=rvAt(x,side,q,0),o=rvOut(x,side);
    farPlace(grass,p[0],p[2],{y:rvGround(x,side,rvSample('w',x)+.2)-.09,turn:atan2(o[2],o[0])+rnd(-.5,.5),scale:rnd(.75,1.4)});
  }
}
// Dead grass on the edge, its blades combed out over the drop along +x.
function rimGrassKit(){
  let blades=null;
  const build=lod=>aside(farSeed('pale-wood:rim-grass'),()=>{
    blades??=Array.from({length:24},()=>{
      const a=rnd(-1,1),out=rnd(.08,.26),o=[rnd(-.14,.1),-.03,rnd(-.38,.38)];
      return [o,add(o,[cos(a)*out*.8,rnd(.08,.24),sin(a)*out*.6]),add(o,[cos(a)*(out+rnd(.03,.14)),-rnd(.02,.34),sin(a)*out*.9]),a,tint(0xb3a37e,rnd(.5,1.1))];
    });
    // Start behind the overhang, in solid earth. A tighter tuft at
    // the heel fans out as the blades curl over the broken edge.
    blades.forEach(([o,c,e,a,col],j)=>{
      const heel=[-.59+o[0]*.17,-.15,o[2]*.24];
      if(!lod||j%2)pwBlade(o,at(c,Y,.093),e,a,lod?.011:.0055,col,lod?2:3,heel);
    });
  });
  return farKit([[build,16],[build,34]],{shadow:false});
}

// How ice looks from above: black where it is clear, white where it is full of air and
// along the edges, in broad soft patches.
const pwClearIce=tint(0x3f5560),pwMilkIce=tint(0xccdce2);
const pwIceTone=(a,b,edge)=>pwMix3(pwClearIce,pwMilkIce,clamp(smooth(.4,.68,farFbm(a*.5,b*.5+9,2)*1.12)+.6*smooth(.72,1,edge)));
// A hole where water still shows: long and crooked, with a low lip of ice round it that
// fades into the sheet. o is its middle, at the height of the ice, and level(a) how much
// higher the ice lies a metres along u.
function pwIceHole(o,u,L,r,K=18,level=()=>0){
  const v=[-u[2],0,u[0]],ph=rnd(0,TAU),black=tint(0x060c10);
  // Let the banks meander independently, but pair them at the
  // same distance along the lead. Crossed spans flicker on the water.
  const bias=.14*sin(ph)+.09*sin(ph*2);
  const edge=k=>{
    const a=k/K*TAU,c=cos(a),wob=1+.14*sin(a*3+ph)+.09*sin(a*5+ph*2);
    return [L*c*(1+c*bias),r*(sin(a)+.3*sin(c*2.2+ph))*wob];
  };
  // d out from the water's edge, square to it, so the lip is as wide at the ends as beside.
  const pt=(k,d,h)=>{const [a,b]=edge(k),[c,e]=edge(k+.5),[f,g]=edge(k-.5),l=hypot(c-f,e-g);const s=a+(e-g)/l*d;return at(at(at(o,u,s),v,b-(c-f)/l*d),Y,h+level(s))};
  for(let k=0;k<K/2;k++){
    const a=pt(k,.01,.026),b=pt(k+1,.01,.026),c=pt(K-k-1,.01,.026),d=pt(K-k,.01,.026);
    if(k)rvFacet(a,b,d,Y,black,WATER);
    if(k<K/2-1)rvFacet(b,c,d,Y,black,WATER);
  }
  const wide=mix(.6,1,min(1,L));
  rvSheet([[-.015,.024],[.012,.033],[.06*wide,.024],[.2*wide,-.012]].map(([d,h])=>Array.from({length:K+1},(_,k)=>pt(k%K,d,h))),Y,
    r=>pwMix3(pwClearIce,pwMilkIce,[0,.42,.3,.16][r]),ICE);
}
// The creek: plates of ice, black and clear where the water stands deep and white with air
// where it froze in a hurry, under shelves of snow that close in from both banks. It bulges
// where it steps down in frozen falls, and a few leads of black water are still open.
function ravineCreek(){
  const lat=[-1,-.5,.05,.55,1];
  let ice=[],tone=[],banks=[[],[]];
  // Laid in lengths, each starting on the last row of the one before.
  const flush=keep=>{
    if(ice.length>1){
      rvSheet(ice,Y,(r,c)=>tone[r][c],ICE);
      // Snow over both edges, a lip on the ice side and nothing on the other.
      for(const b of banks)rvSheet(b,Y,()=>pwClearIce,SNOW,(r,c)=>[[.3,1,.95,-.15][c],c>1?1:0]);
    }
    const last=a=>keep&&a.length?[a.at(-1)]:[];
    ice=last(ice);tone=last(tone);banks=banks.map(last);
  };
  for(let i=0;i<RV.n;i+=rvNear(RV.x0+i*RV.step)?2:4){
    const x=RV.x0+i*RV.step;
    if(!RV.creek[i]){flush();continue}
    const c=RV.c[i],w=RV.cw[i]+.22,y=RV.bed[i]-.02,P=(q,h)=>pwSpine(i,1,q,h);
    ice.push(lat.map((t,k)=>P(c+t*w,y+(k%4?rnd(-.008,.012):0))));
    tone.push(lat.map((t,k)=>pwIceTone(x*.9,k*1.1+c,abs(t))));
    [1,-1].forEach((s,j)=>{
      const inner=w*mix(.98,.3,farFbm(x*.31+s*6,1.9,2)*1.15),g=q=>{const p=P(c+s*q,0);return farGround(p[0],p[2])};
      const out=w+rnd(.7,1.3);
      banks[j].push([P(c+s*(inner-.03),y-.02),P(c+s*(inner+.03),y+.05),P(c+s*(w+.12),max(y+.13,g(w+.12)+.08)),P(c+s*out,g(out)-.03)]);
    });
    if(ice.length>16)flush(true);
    const next=min(RV.n-1,i+2),rise=RV.bed[next]-RV.bed[i];
    if(rise>.18){
      // A frozen fall: the ice standing in lobes over the step, icicles off its lip.
      const seen=rvNear(x),lobes=seen?5:3;
      for(let j=0;j<lobes;j++){
        const o=c+mix(-.75,.75,j/(lobes-1))*RV.cw[i],r=(rnd(.16,.3)+rise*.15)*(seen?1:1.4);
        lump(P(o,mix(y,RV.bed[next],rnd(.2,.55))),[r*.8,rise*.55+.08,r],mul(pwMilkIce,rnd(.85,1.05)),ICE,seen?6:5,3,.2);
      }
      if(seen)for(let j=0;j<8;j++)rvSpike(pwSpine(next,1,c+rnd(-1,1)*RV.cw[i],RV.bed[next]+.02),min(rise,rnd(.1,.6)),rnd(.01,.03));
    }
  }
  flush();
  for(let cell=-17;cell<22;cell++){
    if(farHash(cell,91)<.55)continue;
    const x=cell*10+2+6*farHash(cell,92),i=rvIndex(x);
    if(!RV.creek[i])continue;
    pwIceHole(pwSpine(i,1,RV.c[i],RV.bed[i]-.014),[RV.tx[i],0,RV.tz[i]],rnd(.7,1.7),min(.32,RV.cw[i]*.45),rvNear(x)?14:10);
  }
  // Stones frozen in along the edges, and plates the ice heaved up against them.
  for(let x=RV_NEAR[0];x<RV_NEAR[1];x+=rnd(1.4,4.6)){
    const i=rvIndex(x),q=RV.c[i]+(rnd()<.5?-1:1)*RV.cw[i]*rnd(.35,1.1),r=rnd(.12,.34),p=pwSpine(i,1,q,RV.bed[i]-.06);
    rvStone(p,[r,r*rnd(.8,1.3),r*rnd(.7,1)],rnd(0,TAU),tint(0x67625a,rnd(.7,1.1)),rnd()<.7);
    if(rnd()<.45)for(let k=0;k<3;k++){
      const a=rnd(0,TAU),o=add(p,[cos(a)*(r+.18),.08,sin(a)*(r+.18)]),u=norm([-sin(a),rnd(-.1,.1),cos(a)]),v=norm([cos(a),rnd(.35,1.1),sin(a)]);
      block(o,mul(u,rnd(.25,.5)),mul(v,rnd(.2,.4)),mul(cross(u,v),.045),mul(pwMilkIce,rnd(.8,1)),ICE);
    }
  }
}

// A broken stone lying at p, half sizes r, its top smaller than its foot and snow on it.
function rvStone(p,r,yaw,col,snow){
  const u=dir(yaw),v=dir(yaw+PI/2),foot=[],top=[],tilt=rnd(-.3,.3);
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const P=(k,h)=>at(at(at(p,u,a*r[0]*k*rnd(.82,1.1)),v,b*r[2]*k*rnd(.82,1.1)),Y,h);
    foot.push(P(1.08,-r[1]*.5));top.push(P(rnd(.6,.86),r[1]*(1+tilt*a+rnd(-.14,.14))));
  }
  for(let k=0;k<4;k++){
    const j=(k+1)%4,out=norm(sub(lerp(foot[k],foot[j],.5),p));
    rvQuad(foot[k],foot[j],top[j],top[k],[out[0],0,out[2]],mul(col,rnd(.8,1.15)));
  }
  if(snow)rvSnowSheet([[top[0],top[1]],[top[3],top[2]]],Y,(r,c)=>[.95,.15,.6,1.1][r*2+c],mul(col,.6));else rvQuad(...top,Y,col);
}
// Talus: what has come off the walls, in heaps at their feet and scattered over the floor.
function ravineTalus(){
  const big=pwSeeded('ravine-boulder',farRockKit([1.1,.7,.9],tint(0x55524d))),small=pwSeeded('ravine-stone',farRockKit([.45,.3,.4],tint(0x5d5953)));
  for(let x=-156;x<206;x+=rnd(2,4.4)){
    const i=rvIndex(x),k=rnd(),side=rnd()<.5?1:-1,turn=rnd(0,TAU),size=rnd(.6,1.3),f=RV.f[i],w=RV.w[i];
    const d=side*(rnd()<.6?f+(w-f)*rnd(.02,.2):rnd(0,f-.3));
    if(abs(d-RV.c[i])<RV.cw[i]+.35)continue;
    const [px,,pz]=pwSpine(i,1,d,0);
    farPlace(k<.35?big:small,px,pz,{y:farGround(px,pz)-.12*size,turn,scale:size});
  }
  for(const side of [1,-1])for(let x=RV_NEAR[0];x<RV_NEAR[1];x+=rnd(1,5)){
    // A slab or two that fell whole, and the rubble round it.
    const n=floor(rnd(2,7)),heap=rnd(.5,1.15);
    for(let k=0;k<n;k++){
      const u=x+rnd(-1.1,1.1),i=rvIndex(u),f=RV.f[i],q=f+rnd(-.5,.9),s=(k?rnd(.12,.4):rnd(.35,.8))*heap;
      if(abs(side*q-RV.c[i])<RV.cw[i]+s+.1)continue;
      const p=rvAt(u,side,q,0);p[1]=farGround(p[0],p[2]);
      rvStone(p,[s*rnd(.9,1.5),s*rnd(.5,.9),s*rnd(.7,1)],rnd(0,TAU),tint(0x7d776d,rnd(.65,1.1)),rnd()<.75);
    }
  }
}

// An icicle of three sides, for rows of them seen across a drop.
function rvSpike(p,l,r,col=mul(pwIce,rnd(.85,1.12))){
  const a0=rnd(0,TAU),tip=add(p,[rnd(-.02,.02),-l,rnd(-.02,.02)]);
  for(let k=0;k<3;k++){
    const a=dir(a0+k*TAU/3),b=dir(a0+(k+1)*TAU/3);
    V(at(p,a,r),a,0,0,col,ICE);V(at(p,b,r),b,1,0,col,ICE);V(tip,norm(add(a,b)),.5,l,col,ICE);
  }
}
// Icicles along an edge P(t), t from 0 to 1, L metres long: in clusters where the water ran
// off it, the longest about len, with bare rock between.
function rvCurtain(P,L,out,len){
  const ph=rnd(0,TAU);
  for(let s=rnd(0,.2);s<L;s+=rnd(.06,.27)){
    const swell=sin(s*2.1+ph)*.6+sin(s*5.3+ph*2)*.4;
    if(swell<-.1)continue;
    const l=len*(.14+swell)*(.18+rnd()**1.8);
    // Two corners share the ledge itself. The little wedge of
    // ice between them rolls over the edge and tapers to a point.
    const r=.011+.024*l,drift=rnd(.007,.04),col=mul(pwIce,rnd(.85,1.12));
    const a=P(clamp((s-r)/L)),b=P(clamp((s+r)/L)),mid=lerp(a,b,.5);
    const c=at(at(mid,out,r*rnd(1.18,1.74)),Y,-r*.38);
    const tip=add(at(mid,out,drift),[rnd(-.02,.02),-l,rnd(-.02,.02)]);
    const rim=[a,c,b],o=mul(add(add(a,b),c),1/3);
    rvFacet(a,b,c,Y,col,ICE);
    for(let k=0;k<3;k++){
      const p=rim[k],q=rim[(k+1)%3];
      rvFacet(p,q,tip,sub(lerp(p,q,.5),o),col,ICE);
    }
  }
}
// Ice that ran down the rock and froze as it ran: a ribbed skin over the face, and pillars
// that swell out of it, hug the ledges and run out to points, starting anywhere and as long
// as the water kept to one line. It covers width(f) either side of x at fraction f of the way
// from height top down to foot; gap is about how far apart the pillars stand.
function rvIcefall({x,side,top,foot,width,thick,gap=.27,sides=3}){
  const span=top-foot,n=Math.ceil(span/.35),cols=9,lean=rnd(-.05,.05),ph=rnd(0,TAU),most=max(...Array.from({length:n+1},(_,r)=>width(r/n)))+.2;
  const wander=y=>x+lean*(top-y)+.05*sin(y*1.3+ph);
  // The face it runs over: the ice hangs a little out from under each ledge, heaps up on
  // the next one below, and rounds off the corners.
  const face=Array.from({length:cols+1},(_,c)=>{
    let q=Array.from({length:n+1},(_,r)=>{const y=mix(top,foot,r/n);return rvFront(wander(y)+(c/cols*2-1)*most,side,y)});
    const back=[...q];
    for(let r=1;r<=n;r++)q[r]=min(q[r],q[r-1]+.2*.35);
    for(let r=n-1;r>=0;r--)q[r]=min(q[r],q[r+1]+.7*.35);
    for(let k=0;k<2;k++)q=q.map((v,r)=>min(v,(q[max(0,r-1)]+2*v+q[min(n,r+1)])/4));
    return {back,q};
  });
  const sample=(k,a,y)=>{
    const r=clamp((top-y)/span)*n,c=clamp((a+1)/2)*cols,i=min(n-1,floor(r)),j=min(cols-1,floor(c)),g=(c,r)=>face[c][k][r];
    return mix(mix(g(j,i),g(j,i+1),r-i),mix(g(j+1,i),g(j+1,i+1),r-i),c-j);
  };
  const dark=mul(pwClearIce,.8),milk=mul(pwMilkIce,.91),out=rvOut(x,side);
  // The skin: ribs that run most of the way down, dark between, going under at ragged edges.
  const rows=[],m=Math.ceil(span/.55),sag=Array.from({length:9},(_,c)=>.34*(c/4-1)**2+rnd(0,.22)),rib=(c,y)=>.5+.5*sin(c*2.4+ph+1.3*sin(y*.7+c));
  for(let r=0;r<=m;r++){
    const f=r/m,y0=mix(top-.05,foot,f),w=width(f)*(.866+.227*farNoise(y0*1.17+side,x));
    // It comes out over the ledge from the parting behind it, at the top lower toward the sides.
    if(!r)rows.push(Array.from({length:9},(_,c)=>{const u=wander(top)+(c/4-1)*w*.8;return rvAt(u,side,max(rvWall(u,side,top)+.1,rvFront(u,side,top-.1)+.2),top+.03-.1*sag[c])}));
    rows.push(Array.from({length:9},(_,c)=>{const t=c/4-1,rim=c%8===0,y=y0-sag[c]*smooth(.35,0,f);return rvAt(wander(y)+t*w,side,sample(rim?'back':'q',t*w/most,y)+(rim?.06:-.02-thick(f)*.6*rib(c,y)),y)}));
  }
  // The broad waterfall takes an extra fluted rib in each bay.
  // A wandering crest catches the moon while its edges stay dark.
  if(sides===4)for(let r=0;r<rows.length;r++){
    const row=rows[r],next=[row[0]];
    for(let c=1;c<row.length;c++){
      const k=.5+.26*sin(c*2.7+r*.41),p=lerp(row[c-1],row[c],k);
      const raised=.06+.123*farNoise(r*.322,c*1.865);
      next.push(at(p,out,r===0?0:raised),row[c]);
    }
    rows[r]=next;
  }
  const last=rows[0].length-1;
  rvSheet(rows,add(out,mul(Y,.5)),(r,c)=>{
    const glaze=.095+.48*rib(8*c/last,rows[r][c][1])+(sides===4&&c%2?.178:0);
    return pwMix3(dark,milk,!c||c===last?0:glaze);
  },ICE);
  // The skin bends round rock ledges. To start a tongue of ice on
  // the exact surface it grows from, cut a vertical line of constant
  // column through the two triangles rvSheet used for each panel.
  const onSkin=(a,y)=>{
    const c=clamp((1+a)*last*.5,0,last),j=min(last-1,floor(c)),f=c-j;
    const edge=r=>lerp(rows[r][j],rows[r][j+1],f);
    let i=0;
    while(i<m&&mix(rows[i+1][j][1],rows[i+1][j+1][1],f)>y)i++;
    const diag=lerp(rows[i][j],rows[i+1][j+1],f);
    const [p,q]=y>diag[1]?[edge(i),diag]:[diag,edge(i+1)];
    return lerp(p,q,clamp((y-p[1])/(q[1]-p[1]||1)));
  };
  let area=0;
  for(let r=0;r<=n;r++)area+=2*width(r/n)*span/(n+1);
  const count=Math.round(area/(gap*4.2));
  for(let j=0;j<count;j++){
    // Spread evenly down the fall, and every third one along its sides, to break the outline.
    const f0=clamp((j+rnd())/count*1.12-.06),y0=mix(top,foot+.25,f0),own=rnd(),a=j%3?rnd(-.85,.85):(rnd()<.5?-1:1)*rnd(.82,1.08);
    const L=min((.5+2.6*rnd()**1.6)*(1-.3*abs(a)),y0-foot+.12),r0=gap*mix(.2,.5,own)*min(1,.5+L*.4);
    if(L<.3)continue;
    const drift=rnd(-.05,.05),bulge=thick(f0)*(.3+.9*own)+r0*.25;
    // Most tongues freeze against the face all the way down. Those
    // at the edge can swing out free of it and end in a hanging tip.
    const pale=rnd(.7,1);
    if(j%3===0){
      // The free ends grow almost vertically and have a back of
      // their own when seen from the sides of the gorge.
      const root=onSkin(clamp(a,-.91,.91),y0),along=cross(out,Y);
      const stem=(t,d)=>at(at(at(root,Y,-L*t),out,d*bulge),along,drift*L*t);
      const points=[root,stem(.17,.42),stem(.47,.63),stem(.76,.68),stem(1,.69)];
      aside(farSeed('ravine/drip'+j),()=>farSweep(points,[.24,.93,.82,.51,0].map(k=>r0*k),sides+1,
        i=>mul(pwMix3(dark,milk,[.26,.83,.58,.72,.94][i]),pale),ICE));
      continue;
    }
    const flute=[[0,.19,0],[.16,.83,.57],[.45,1,1],[.78,.63,.8],[1,0,0]].map(([f,k,depth])=>{
      const y=y0-f*L,w=width(clamp((top-y)/span)),r=min(.31,r0*k/w);
      const centre=clamp(a+drift*f*L/w,-.98+r,.98-r);
      return Array.from({length:sides+1},(_,i)=>{
        const t=(i/sides-.5)*PI,root=onSkin(centre+r*sin(t),y);
        return at(root,out,depth*bulge*cos(t));
      });
    });
    rvSheet(flute,out,(r,c)=>{
      const depth=[.25,.61,.84,.56,.29][r],air=.72+.44*own+.12*sin(PI*c/sides);
      return mul(pwMix3(dark,milk,clamp(depth*air)),pale);
    },ICE);
  }
}
// Icicles under the thick beds in the wet stretches of the walls and under the turf, and
// ice hanging down the face wherever water still finds its way out of the rock.
function ravineIce(){
  for(const side of [1,-1])for(const bed of new Set([...rvBlocks.entries()].filter(([k])=>(k>0?1:-1)===side).flatMap(([,l])=>l))){
    const {x0,x1,y0,near,bed:{thick}}=bed;
    if(!thick||!near||x0<RV.x0||y0<bed.cap-9||farNoise(x0*.11+side*5,1.7)<.5||rnd()<.2)continue;
    rvCurtain(t=>rvEdge(bed.ledge,mix(x0+.05,x1-.05,t)),x1-x0,rvOut((x0+x1)/2,side),rnd(.5,1.5));
  }
  for(const [x,side,w,stop] of [[-66,1,.8,0],[-57,-1,1.2,0],[-37.5,-1,.7,.4],[-31,1,1.1,.45],[-12,1,1.3,0],[-9.5,-1,.9,0],[7.6,1,.75,.3],[13,-1,1.2,0],[26,1,1,0],[39,-1,.8,0],[-104,1,1.6,0],[92,-1,1.5,0]]){
    // The water comes out along the parting over one of the upper beds.
    const bed=rvSample('bed',x),lip=rvGround(x,side,rvSample('w',x)+.25),near=(rvBlocks.get(side*1000+floor(x/4))||[]).filter(b=>b.x0<x&&b.x1>x&&b.y1<lip-.7);
    const top=near.length?max(...near.map(b=>b.y1))+.06:lip-1.6,foot=stop?mix(bed,top,stop):bed+.25,far=!rvNear(x);
    rvIcefall({x,side,top,foot,gap:far?.55:.27,sides:far?2:3,width:f=>w*(.4+.6*smooth(0,.55,f)+.14*sin(f*9+x)),thick:f=>.05+.14*sin(PI*min(1,f*1.1))});
    if(!stop)lump(rvAt(x,side,rvWall(x,side,bed+.35)-.35,bed+.1),[w*1.15,.32,.7],mul(pwIce,.75),ICE,9,4,.2);
  }
}
// Where the brook from the spring drops into the ravine it hangs frozen down the north
// wall, from ledge to ledge, with a cone of ice at its foot.
function ravineFall(){
  const side=1,x=pwFallAt(),out=rvOut(x,side);
  const w=rvSample('w',x),lip=PW.ice.at(-1)[2],bed=rvSample('bed',x);
  // The brook meets the edge obliquely. Continue the exact six
  // terminal vertices into a curl over the drop, adding midpoints
  // between the inner four for the narrow tongues underneath.
  const divide=([a,b,c,d,e,f])=>[a,b,lerp(b,c,.5),c,lerp(c,d,.5),d,lerp(d,e,.5),e,f];
  const edge=divide(RV.brookEdge),tone=divide(RV.brookTone);
  const tongue=edge.map((_,c)=>c%2?rnd(.55,1.5):rnd(.05,.35));
  const spill=[[-.3,-.17],[-.42,-.4],[-.38,-.62],[-.1,-.8]].map(([q,h],r)=>edge.map((p,c)=>{
    const a=c/4-1,rim=abs(a)===1;
    const end=rvAt(x+a*(.87+.05*r),side,w+q+(rim?.14:0)-(r<3?.05+.09*(c%2):0),
      lip+h-(rim?.12:0)-tongue[c]*smooth(.5,3,r));
    const reach=.17+.073*(c%2)-.056*(r-1)**2;
    return at(end,out,max(0,reach-dot(sub(end,p),out)));
  }));
  const bend=(t,h)=>edge.map((p,c)=>{
    const q=lerp(p,spill[0][c],t);
    q[1]=mix(p[1],spill[0][c][1],h);
    return q;
  });
  rvSheet([bend(-.16,.19),edge,bend(.45,.09),bend(.82,.48),...spill],add(out,Y),(r,c)=>{
    const air=clamp(.2+.12*(r-1)+(c%2?.18:0)-(r===7?.35:0));
    return lerp(tone[c],mul(pwMix3(pwClearIce,pwMilkIce,air),.85),smooth(1,4,r));
  },ICE);
  rvIcefall({x,side,top:lip-.22,foot:bed+.1,gap:.27,sides:4,width:f=>.72+1.35*smooth(.02,.6,f)+.22*sin(f*11),thick:f=>.16+.3*sin(PI*min(1,f*1.15))});
  // Long icicles to either side of the notch it has cut, their roots just inside the turf's edge.
  for(const s of [-1,1])rvCurtain(t=>rvEdge(RV.fallEdge,x+s*(.75+1.5*t)),1.5,out,1.9);
  const foot=rvAt(x,side,rvWall(x,side,bed+.5)-.8,bed);
  lump(add(foot,[0,.22,0]),[1.65,.8,1.15],mul(pwIce,.7),ICE,13,6,.24);
  for(let k=0;k<5;k++){const a=rnd(-1,1);lump(rvAt(x+a*1.7,side,rvWall(x,side,bed+.5)-.9-rnd(0,.7),bed+.15),[rnd(.3,.6),rnd(.35,.8)*(1.2-abs(a)),rnd(.3,.5)],mul(pwIce,rnd(.7,.95)),ICE,7,4,.2)}
  lump(add(foot,mul(out,1.15)),[1.35,.2,1],mul(pwIce,.8),ICE,10,4,.14);
}

// The creek sinks into a cave in the cliffs at the ravine's west head: a slot into the
// foot of the wall, roofed by fallen slabs, black inside, icicles along its lintel.
function ravineCave(){
  const {x,z,a,b}=pwCave(),bed=RV.bed[0],dark=tint(0x050607);
  // The back of the slot, black, and its sides darkening into it.
  const back=x-b+.15,h=1.75;
  face([back,bed-.1,z+.9],[back,bed-.1,z-.9],[back,bed+h,z-.9],[back,bed+h,z+.9],X,dark,ROCK);
  for(const sg of [-1,1])face([back,bed-.1,z+sg*.88],[back+1.2,bed-.1,z+sg*1.02],[back+1.2,bed+h,z+sg*1.02],[back,bed+h,z+sg*.88],[0,0,-sg],mul(dark,2.2),ROCK);
  face([back,bed+h-.05,z-.9],[back+1.4,bed+h-.05,z-1.05],[back+1.4,bed+h-.05,z+1.05],[back,bed+h-.05,z+.9],mul(Y,-1),dark,ROCK);
  // The slabs that roof it, wedged across the slot.
  for(let k=0;k<4;k++){
    const ax=x-a-.1-k*.75,r=rnd(.4,.6);
    lump([ax,bed+h+r*.55,z+rnd(-.15,.15)],[r,r*.75,1.7+rnd(0,.4)],pwRock(rnd(.6,.9)),ROCK,9,5,.16);
    if(k<2)for(let m=0;m<5;m++)pwIcicle([ax+rnd(-.3,.3),bed+h+.21,z+rnd(-.8,.8)],rnd(.15,.9)+.16,rnd(.012,.03));
  }
  // Above them the slit is choked with fallen blocks, each wedged a little further back,
  // so the hole at the bottom reads as a cave under a crag and not as a gap in the wall.
  for(let j=1;j<=7;j++){
    const yy=bed+h+.5+j*1.5,ax=x-(a+b)/2-j*.22,r=rnd(1.05,1.3);
    lump([ax,yy,z+rnd(-.25,.25)],[r*1.35,r,1.3+j*.16+rnd(0,.3)],pwRock(rnd(.75,1)),ROCK,9,6,.28);
    // These two slabs sit further back than the lintel. Bury each
    // icicle's root in its own slab and keep the tip at the drip line.
    if(j<3)for(let m=0;m<4;m++)pwIcicle([ax+r*rnd(.6,.91),yy-r*.39,z+rnd(-.74,.74)],rnd(.2,1.2)+r*.46,rnd(.015,.035));
  }
  // A pair of stone shoulders under the lintel. The course above
  // spans both cheeks of the opening, clear of the creek bed.
  aside(farSeed('ravine/slot'),()=>{
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const edge=[x-a-.109+.116*sin(j*4),bed+.054+.592*j,z+s*(1.428+.061*sin(j*2))];
        rvStone(edge,[.67,.694,.64],rnd(-.23,.21),pwRock(.724));
      }
      lump([x-a-.128,bed+1.812,z+s*1.131],[.549,.454,.646],pwRock(.642),ROCK,7,4,.16);
    }
  });
  // The creek comes in over a shallow rise. Connect the real first
  // section of the ice to the slot, above the rising gravel bed.
  const rows=Array.from({length:15},(_,i)=>[-1,-.5,.05,.55,1].map(t=>{
    if(!i)return pwSpine(4,1,RV.c[4]+t*(RV.cw[4]+.22),RV.bed[4]-.045);
    const u=(i-1)/13,xx=mix(x+1.392,back-.019,u);
    const mid=z-.182*(1-u)-.098*sin(16*u+1.2);
    const width=.623+.111*cos(11*u+.6)+.059*sin(32*u)-.28*smooth(.52,.87,u);
    const y=min(farGround(xx,z),bed+.128)+.066-.117*smooth(.65,.93,u);
    return [xx,y+.014*sin(u*13+t*4)-.104*t*t,mid+width*t];
  }));
  rvSheet(rows,Y,(r,c)=>mul(pwMix3(pwClearIce,pwMilkIce,abs(c-2)*.24),1-.72*smooth(7,12,r)),ICE);
  // Gravel breaks each bank into a few small pockets of clear ice.
  aside(farSeed('ravine/gravel'),()=>{
    for(let i=1;i<9;i++){
      const [xx,,zz]=rows[i][i%2?0:4];
      for(let j=0;j<=i%3;j++){
        const px=xx+rnd(-.18,.18),pz=zz+rnd(-.091,.091),r=rnd(.063,.186);
        rvStone([px,farGround(px,pz),pz],[r,r*.7,r*.819],rnd(0,PI),pwRock(rnd(.63,.937)),i<6&&j===1);
      }
    }
  });
  lump([x-a+.6,bed+.05,z+1.5],[.8,.4,.6],pwRock(.8),ROCK,9,5,.15);
  lump([x-a+.9,bed+.02,z-1.6],[.7,.35,.55],pwRock(.75),ROCK,9,5,.15);
}

// East of the halt path the ravine keeps the wreck of an older bridge: its two stone
// piers, its timbers snapped off over the drop, one hanging, the span below on the floor.
function ravineWreck(){
  const x=48,i=rvIndex(x),w=RV.w[i],timber=tint(0x4a3d31),iron=tint(0x3a2a20);
  for(const side of [1,-1]){
    const inward=pwInward(i,side),t=[RV.tx[i],0,RV.tz[i]],at0=pwSpine(i,side,w+1.4,0),g=farGround(at0[0],at0[2]);
    // End every other course with half stones. Shifting an entire
    // course left a staircase up the side of the pier.
    for(let k=0;k<4;k++){
      const stone=(u,w)=>{
        const p=at(at(at0,t,u),inward,rnd(-.027,.027));
        p[1]=g-.1+k*.3;
        block(p,mul(t,w-.008),mul(Y,.296),mul(inward,1.098),pwRock(rnd(.7,1.1)),ROCK);
      };
      for(let j=-2;j<=2;j++){
        const half=k%2&&j===2;
        stone(half?.81:j*.36+(k%2)*.18,half?.18:.36);
      }
      if(k%2)aside(farSeed('wreck/quoin'+k),()=>stone(-.81,.18));
    }
    farBox(min(at0[0]-1,at0[0]+1),max(at0[0]-1,at0[0]+1),at0[2]-.7,at0[2]+.7,g-1,g+1);
    const deck=g+1.1;
    const origin=at(at0,Y,deck);
    const pt=(u,h,v=0)=>at(at(at(origin,t,u),Y,h),inward,v);
    const grades=[];
    const pier=()=>{
      // The two broken stringers have different lengths and one sags
      // toward its hinge. Seat each plank on the actual pair of slopes.
      const bed=(u,v)=>.128+(v+.9)*mix(grades[0],grades[1],(u+.55)/1.1);
      // Fill the gap between piers and beams. The broken rail and
      // the cable retain the angles of the old span.
      block(pt(0,-.124),mul(t,2.028),[0,.108,0],mul(inward,1.28),pwRock(1.1),ROCK);
      block(pt(0,-.775),mul(t,1.766),[0,1.21,0],mul(inward,.997),pwRock(.56),ROCK);
      for(const s of [-1,1]){
        beam(pt(s*.583,-.071),pt(s*.583,1.14),.111,.136,timber,WOOD,t);
        const head=pt(s*.583,1.096);
        tube(at(head,Y,-.13),at(head,Y,-.047),.103,.101,iron,IRON,7,true);
        lathe(at(head,Y,.018),[[.039,0],[.111,0],[.099,.057],[.056,.081],[.072,.125],[0,.326]],7,timber,WOOD);
        const foot=pt(s*.583,bed(s*.583,0)+.033);
        lathe(foot,[[.128,-.01],[.121,.031],[.103,.051],[.091,.16]],8,iron,IRON);
        for(const y of [.234,.981]){
          const pin=pt(s*.583,y);
          tube(at(pin,t,s*.047),at(pin,t,s*.134),.028,.015,pwTin,IRON,6,true);
        }
        beam(pt(s*.463,-.075,.597),pt(s*.463,-.037,1.384),.096,.059,pwDark);
        for(const h of [-.576,-1.089]){
          const cap=pt(s*.604,h,-.551);
          tube(at(cap,inward,.057),at(cap,inward,-.052),.098,.071,iron,IRON,7,true);
          tube(at(cap,inward,-.044),at(cap,inward,-.089),.034,.023,pwTin,IRON,5,true);
        }
        if(s>0&&side>0){
          // One tenon torn out of the post. The remains of a warning
          // ribbon still hang from the empty iron socket.
          aside(farSeed('wreck/socket'),()=>{
            const eye=pt(.583,.938,.089);
            block(eye,mul(t,.109),[0,.147,0],mul(inward,.068),iron,IRON);
            tube(at(eye,t,-.081),at(eye,t,.084),.026,.019,pwTin,IRON,6,true);
            const ends=[.31,.267,.387,.374,.43];
            pwRibbon(4,6,(i,f)=>at(at(at(eye,t,(i-2)*.019+f*.084),Y,-f*mix(.347,ends[i],f*f)),
              inward,.029+f*(.067+.035*sin(f*6+i))),inward,tint(0x7e2733),tint(0x93543d));
          });
          continue;
        }
        const len=s<0?1.131:1.678;
        beam(pt(s*.58,.968),pt(s*.58,.902,len),.073,.08,timber);
        const shoe=pt(s*.583,.968,-.086);
        block(shoe,mul(t,.103),mul(Y,.18),mul(inward,.078),iron,IRON);
        tube(at(shoe,inward,-.047),at(shoe,inward,.062),.032,.018,pwTin,IRON,6,true);
        for(let j=1;j<=4;j++){
          const d=len*j/4,a=pt(s*.58,.968-.066*j/4,d);
          const bottom=j<3?pt(s*.57,bed(s*.57,d)-.078,d):at(a,Y,-rnd(.15,.66));
          if(j<3){
            tube(a,bottom,.025,.016,iron,IRON,5,true);
            tube(at(bottom,Y,.107),at(bottom,Y,.136),.044,.034,iron,IRON,5,true);
          }else{
            const knee=lerp(a,bottom,.49),end=at(at(bottom,t,s*(j===3?-.069:.139)),inward,.062);
            farSweep([a,knee,lerp(knee,end,.91),end],[.025,.023,.017,0],5,iron,IRON);
          }
        }
      }
      for(let j=0;j<(side>0?8:12);j++){
        const d=-.794+j*.204;
        const plank=u=>pt(u,bed(u,d),d),a=plank(-.754),b=plank(.754),span=norm(sub(b,a));
        pwBoard(a,b,.08,.187,mul(timber,rnd(.74,1.24)));
        if(j%2)pwIcicle(plank(-.742),rnd(.156,.452),.024);
        for(const s of [-1,1]){
          pwTreadSnow(at(plank(.754*s),Y,.0175),mul(span,-s),inward,side*17+j,s);
          pwNail(at(plank(.55*s),Y,.044),mul(span,.016),mul(inward,.015),pwTin);
          skip(2);
        }
      }
      if(side<0){
        // The surviving cable returns to a transverse pin.
        beam(pt(-.579,.185),pt(.583,.185),.064,.074,timber);
        tube(pt(0,.183,-.065),pt(0,.183,.157),.043,.031,pwTin,IRON,6,true);
      }else{
        const lantern=pt(-.987,1.722);
        farSweep([pt(-.628,.925),pt(-.71,1.681),pt(-.736,1.768),pt(-.794,1.807),
          pt(-1.063,1.809),pt(-1.089,1.846),pt(-1.062,1.888)],[.031,.024,.024,.022,.018,.017,0],6,iron,IRON);
        skip(2);
        tube(at(lantern,Y,.089),lantern,.013,.01,iron,IRON,5,true);
        wire([pt(-.692,1.526),pt(-.838,1.676),pt(-.871,1.809)],.013,pwTin,IRON,5);
        pwLantern(lantern,true,.394).radius=7;
      }
    };
    for(const o of [-.55,.55]){
      const a=add(at0,add(mul(t,o),[0,deck-at0[1],0])),snap=rnd(1.4,2.6),droop=side>0&&o>0;
      // Break beyond the stonework, so the loose beam hangs down
      // into the ravine instead of passing through the pier.
      const b=droop?pt(o,-3.693,3.622):at(at(a,inward,snap+1.2),Y,-.15);
      const hinge=pt(o,-.069,1.982);
      grades.push(droop?-.069/2.882:-.15/(snap+2.1));
      const start=at(a,inward,-.9);
      beam(start,droop?hinge:b,.18,.2,mul(timber,rnd(.8,1.1)),WOOD);
      if(droop)aside(farSeed('ravine/loose'),()=>{
        beam(hinge,b,.177,.193,timber);
        tube(at(hinge,t,-.154),at(hinge,t,.152),.069,.072,iron,IRON,7,true);
        const slope=norm(sub(b,hinge)),faceUp=norm(at(inward,Y,-dot(slope,inward)/slope[1]));
        for(let j=1;j<=7;j++){
          const q=at(lerp(hinge,b,j*.126),faceUp,.122),reach=rnd(.21,.96);
          beam(at(q,t,-reach),at(q,t,.145),.073,.179,mul(timber,rnd(.69,1.269)),WOOD,faceUp);
          tube(q,at(q,faceUp,.049),.024,.016,iron,IRON,6,true);
        }
      });
      // The two straps are still caught on the same transverse pin.
      if(droop)aside(farSeed('wreck/hinge'),()=>{
        for(const sign of [-1,1]){
          const axis=mul(t,sign);
          tube(at(hinge,axis,.096),at(hinge,axis,.142),.096,.083,iron,IRON,7,true);
          for(const [tip,offset,w] of [[start,.103,.022],[b,.118,.026]]){
            const d=norm(sub(tip,hinge)),p=at(hinge,axis,offset);
            beam(p,at(p,d,.284),.123,w,iron,IRON);
            const pin=at(p,d,.221);
            tube(at(pin,axis,-.042),at(pin,axis,.037),.036,.028,pwTin,IRON,6,true);
          }
        }
      });
      // Tear each splinter out along the timber, including the one
      // hanging from its hinge. The bright core shows at the split.
      const grain=norm(sub(b,droop?hinge:start)),up=norm(at(Y,grain,-grain[1]));
      for(let j=0;j<4;j++){
        const p=at(at(b,grain,-.011),t,(j-1.5)*.045);
        const tip=at(at(at(p,grain,rnd(.108,.336)),t,rnd(-.037,.037)),up,rnd(-.115,.119));
        const h=rnd(.014,.093),w=rnd(.012,.024),col=tint(0x876346,rnd(.67,1.13));
        const q=(s,k)=>at(at(p,t,s*w),up,k*h);
        for(const s of [-1,1]){
          rvFacet(q(s,1),q(s,-1),tip,mul(t,s),col,WOOD);
          rvFacet(q(1,s),q(-1,s),tip,mul(up,s),timber,WOOD);
        }
      }
    }
    aside(farSeed('ravine/wreck'+side),pier);
    if(side<0){
      const a=add(at0,[0,deck-at0[1]+.2,0]),pts=[];
      for(let s=0;s<=10;s++){const f=s/10,q=w+1.4-(w*.9+1.4)*f;pts.push(pwSpine(i,side,q,mix(a[1],RV.bed[i]+.3,f*f)))}
      wire(pts,.012,iron,IRON,4);
    }
  }
  // The span, broken on the floor: timbers askew and planks under snow.
  for(let k=0;k<5;k++){
    const d=rnd(-1.6,1.6),p=pwSpine(i,1,d,0),turn=rnd(-.6,.6)+(k%2)*1.4,L=rnd(2,4.2),a=[cos(turn)*L/2,0,sin(turn)*L/2];
    const base=q=>{q[1]=max(RV.bed[i]-.019,farGround(q[0],q[2]))+.036;return q};
    const left=base(sub(p,a)),right=at(base(add(p,a)),Y,rnd(-.035,.065));
    beam(left,right,.18,.16,mul(timber,rnd(.7,1)),WOOD);
  }
  for(let k=0;k<9;k++){
    const d=rnd(-2,2),p=pwSpine(i,1,d,RV.bed[i]+.55),turn=rnd(0,TAU);
    const h=max(RV.bed[i]-.018,farGround(p[0],p[2]))+rnd(.004,.024);
    const up=farNormal(p[0],p[2]),along=norm(cross(up,dir(turn+PI/2)));
    block([p[0],h,p[2]],mul(along,1.3),mul(up,.062),mul(cross(along,up),.24),mul(timber,rnd(.6,.9)),WOOD);
  }
}

// ---- The two ways across. Each keeps a lane open through the walls along the lips.
// Where a frame's axis (lat 0) crosses the rim lines: the first and last s within the
// wall line, searched from s0 to s1.
function pwCrossing(F,s0,s1){
  let inA=null,inB=null;
  for(let s=s0;s<=s1;s+=.05){
    const [x,z]=pwAt(F,s,0),[d,w]=pwRavine(x,z);
    if(abs(d)<w-.15){if(inA===null)inA=s;inB=s}
  }
  return [inA,inB];
}
const pwLanes=[];

// Forged crest and scrolls over the crossing. Both faces remain open under
// the lamp. The worn brass collars align with the posts and suspension lines.
function pwBridgeCrest(F,s,top,iron){
  const brass=tint(0xa87544),u=[F.u[0],0,F.u[1]],P=(x,y,z=0)=>pwP(F,s+z,x,top+y);
  for(const side of [-1,1]){
    const arc=[];
    for(let i=0;i<=10;i++){
      const t=i*.1;
      arc.push(P(side*.85*(1-t),.12+.5*t*t));
    }
    farMoulding(arc,.03,iron,IRON,5);
    for(const k of [4,7])tube(P(.85*(1-k*.1)*side,.117),arc[k],.018,.012,iron,IRON,5);
    const curl=[];
    for(let i=0;i<=14;i++){
      const t=i*.323,r=.194-.008*i;
      curl.push(P(side*(.536+r*sin(t)),-.242+r*cos(t),-.108));
    }
    // Forge the scroll into the near face of the frame and fix its inner end.
    farMoulding([P(side*.536,.033,-.078),...curl],.015,iron,IRON,4);
    tube(at(curl.at(-1),u,-.022),at(curl.at(-1),u,.022),.034,.023,brass,BRASS,7,true);
    const shoe=P(.851*side,-1.42);
    block(shoe,mul(u,.192),[0,.118,0],[-F.n[0]*.198,0,-F.n[1]*.198],iron,IRON);
    for(const sign of [-1,1])tube(at(shoe,u,sign*.083),at(shoe,u,sign*.119),.034,.017,brass,BRASS,6,true);
  }
  lathe(P(0,.139),[[.071,0],[.085,.037],[.052,.086],[.021,.143],[.023,.493],[.066,.533],[0,.74]],8,iron);
  lathe(P(0,.53),[[.067,0],[.072,.031],[.04,.074]],7,brass,BRASS);
  // A bronze escutcheon where the lamp hangs.
  tube(P(0,.045,-.112),P(0,.045,.112),.093,.093,iron,IRON,8,true);
  for(const d of [-1,1])tube(P(0,.045,d*.108),P(0,.045,d*.132),.061,.032,brass,BRASS,8,true);
  // One open eye between the two inner bars. The garnet is pinned
  // through the upright and can be seen from either bank.
  aside(farSeed('ravine/eye'+s),()=>{
    tube(P(0,.301,-.05),P(0,.301,.05),.093,.093,brass,BRASS,12,true);
    for(const sign of [-1,1]){
      const rim=[];
      for(let j=-4;j<=4;j++){
        const t=j/4;
        rim.push(P(.255*t,.301+sign*.122*(1-t*t)));
      }
      farMoulding(rim,.017,brass,BRASS,5);
      const axis=z=>P(0,.301,sign*z);
      tube(axis(.048),axis(.083),.078,.049,tint(0xb43836),GARNET,10,true);
      tube(axis(.081),axis(.09),.031,.026,tint(0x23141a),IRON,8,true);
    }
  });
}

// An open lych gate above each end of the bridge. The old iron crest
// sits under the roof. Neither the swinging space of the head lantern
// nor the cable anchorages come within the little eaves.
function pwGateRoof(F,s,top){
  const u=[F.u[0],0,F.u[1]],n=[F.n[0],0,F.n[1]],front=Math.sign(s);
  const P=(x,y,z=0)=>pwP(F,s+z,x,top+y);
  const brass=tint(0xac8349),eaves=tint(0x4f4139),slate=tint(0x383534),red=tint(0x752639);
  const height=x=>1.194-.622*abs(x);
  for(const side of [-1,1]){
    // The two capitals are set in from the edge of the roof.
    const x=side*.84;
    for(const z of [-.189,.189]){
      beam(P(x,.101,0),P(x,height(x),z),.066,.067,eaves,WOOD,n);
      beam(P(x,.149,0),P(side*1.234,height(1.234),z),.056,.061,pwDark,WOOD,n);
    }
    beam(P(x,height(x)-.04,-.351),P(x,height(x)-.04,.351),.098,.089,pwGrey);
    const low=side*1.472;
    const A=P(0,height(0)),B=P(low,height(low)),along=norm(sub(B,A));
    const up=norm(add(Y,mul(n,.622*side)));
    const len=hypot(...sub(B,A));
    const board=(a,b,z,w,d,h,c,m)=>{
      const p=at(at(lerp(A,B,(a+b)*.5),u,z),up,h);
      block(p,mul(along,(b-a)*len),mul(u,w),mul(up,d),c,m);
    };
    board(0,1,0,.74,.074,.019,eaves,WOOD);
    for(let i=0;i<6;i++){
      // Lay slate in overlapping courses over a darker soffit. The
      // little steps show up both in profile and from the higher rim.
      const lo=i/6,hi=(i+1)/6;
      const a=at(lerp(A,B,lo),up,.055),b=at(lerp(A,B,hi),up,.089);
      block(lerp(a,b,.5),sub(b,a),mul(u,.788),mul(up,.031),mul(slate,rnd(.93,1.28)),SLATE);
      // Scalloped ends of the wooden fascia.
      for(const sign of [-1,1]){
        const z=sign*.355;
        board(lo+.011,hi-.011,z,.05,.104,-.041,pwDark,WOOD);
        const p=at(at(lerp(A,B,(lo+hi)*.5),u,z),up,-.086);
        tube(p,at(p,Y,-(i%2?.149:.083)),.059,0,eaves,WOOD,5);
      }
    }
    // What is left of the last snow, slipped a little down the slates and ragged below.
    aside(farSeed('ravine/roof-snow'+s+side),()=>{
      const rows=[];
      for(let i=0;i<=6;i++){
        const z=clamp((i-1)/4)*.77-.385+(i===0?-.012:i===6?.012:0),brim=i===0||i===6,end=rnd(.42,.88);
        rows.push([.05,.26,.62,1,1.04].map((t,k)=>at(at(lerp(A,B,t*end),u,z),up,brim||k===4?.075:.118+.035*farNoise(i*1.7+side,k*1.3)-(k===3?.012:0))));
      }
      rvSnowSheet(rows,up,(r,c)=>r===0||r===6||c===4?-.1:c===3?.55:1);
    });
    const edge=at(B,up,.079);
    for(let j=0;j<5;j++){
      const p=at(edge,u,rnd(-.352,.317));
      pwIcicle(at(p,Y,-.013),rnd(.093,.413),rnd(.014,.026));
    }
    const cap=P(side*1.213,height(1.213)-.058);
    // Broad mourning ribbon held by a pair of brass rivets at each
    // eave. Shape the folds in the frame's own coordinates.
    beam(at(cap,u,-.352),at(cap,u,.352),.062,.058,pwIron,IRON);
    for(const k of [-1,1]){
      const start=at(cap,u,.111*k);
      tube(at(start,n,.061*side),at(start,n,-.043*side),.024,.039,brass,BRASS,5,true);
    }
    const bottom=side<0?1.141:1.409,cols=6;
    const ends=Array.from({length:cols+1},(_,i)=>bottom-.202*sin(PI*i/cols)+rnd(-.063,.08));
    pwRibbon(cols,8,(i,t)=>{
      const z=(i/cols-.5)*.272,drop=bottom*t+(ends[i]-bottom)*t*t*t;
      const out=.061*t+.039*sin(t*TAU+z*22)*min(1,t*5)+.201*t*t+.67*t*z;
      return at(at(at(cap,u,z+.046*t),Y,-drop),n,out*side);
    },n,red,mul(brass,.61));
    // A little bell on a wire, deliberately outside the cable's sweep.
    const pin=P(side*1.004,height(1.004),front*.305);
    const mouth=at(pin,Y,-.486);
    tube(pin,at(mouth,Y,.115),.012,.012,pwIron,IRON,4);
    // A bell seen from below. Cast the lip back inside to meet
    // the pin, so the clapper hangs from the roof of the bowl.
    lathe(mouth,[[0,.111],[.034,.102],[.052,.045],[.079,0],[.092,0],[.079,.027],[.06,.049],[.048,.123],[.02,.146],[0,.162]],8,brass,BRASS);
    tube(at(mouth,Y,.129),at(mouth,Y,-.056),.009,.009,pwIron,IRON,4);
    tube(at(mouth,Y,-.012),at(mouth,Y,-.068),.027,.014,brass,BRASS,5,true);
  }
  // A carved boss connects the iron crown of the earlier gate to the
  // ridge. A cap and a short finial complete the silhouette.
  lathe(P(0,.587),[[.038,0],[.068,.147],[.042,.202],[.071,.284],[.045,.339],[.059,.631]],7,pwDark,WOOD);
  beam(P(0,1.261,-.446),P(0,1.261,.446),.11,.145,eaves);
  lathe(P(0,1.294),[[.11,0],[.057,.089],[.037,.127],[.084,.215],[.044,.268],[0,.49]],7,pwIron);
  for(const sign of [-1,1]){
    tube(P(0,1.261,.439*sign),P(0,1.261,.476*sign),.048,.03,brass,BRASS,6,true);
  }
}

// A length of laid rope, three strands round each other, for the runs beside a walker's
// hands; farther off it is a plain round one. Placed end to end by pwRope.
const PW_LAY=.5;
function pwRopeKit(r,col,m){
  const near=()=>{
    // Two crowns and a dark groove across each strand. The old six-sided
    // sections turned a full facet per step, giving both edges saw teeth.
    // End exactly one turn round so the next length picks up the twist.
    const n=8,sides=9,ring=i=>Array.from({length:sides},(_,k)=>{
      const a=(k/sides+i/n)*TAU,y=cos(a),z=sin(a),flank=1-k%3;
      const radius=r*(flank?1:.691),slope=.46*flank;
      return {p:[(i/n-.5)*PW_LAY,radius*y,radius*z],
        n:norm([-slope*r*TAU/PW_LAY,y-slope*z,z+slope*y]),c:mul(col,flank?1.23:.18)};
    });
    let A=ring(0);
    for(let i=0;i<n;i++){
      const B=ring(i+1);
      for(let k=0;k<sides;k++){
        const j=(k+1)%sides;
        // Take the short diagonal across the helix.
        for(const q of [A[k],A[j],B[k],A[j],B[j],B[k]])V(q.p,q.n,q.p[0]*4,(q.n[1]+1)*.05,q.c,m);
      }
      A=B;
    }
  };
  return farKit([[near,5],[()=>tube([-PW_LAY/2,0,0],[PW_LAY/2,0,0],r*.93,r*.93,mul(col,.85),m,5),Infinity]]);
}
function pwRope(kit,points){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],d=sub(b,a),l=hypot(...d),m=lerp(a,b,.5);
    farPlace(kit,m[0],m[2],{y:m[1],turn:atan2(d[2],d[0]),scale:[(l+.004)/PW_LAY,1,1],lean:[Math.asin(d[1]/l),0]});
  }
}

// Windblown snow caught at the feet of the nets. Follow each plank's own
// camber and end grain so it never bridges the gaps or the snapped tread.
function pwTreadSnow(end,inward,along,k,side){
  const depth=farNoise(k*.33+1-side,side+2.4)-.58+.25*(farHash(k,side)-.5);
  if(depth<=0)return;
  const left=-.089+.062*farHash(k*side,9),right=.089-.057*farHash(k*side,8);
  const rows=[0,.22,.67,1].map((t,i)=>{
    const reach=.051+depth*(.252+.295*farHash(k*side,i))+.034*farHash(i,k);
    const lift=.005+depth*(.029+.025*farHash(i,k+side));
    const p=at(end,along,mix(left,right,t));
    return [[.009,-.004],[.027,lift],[reach*.68,lift*.49],[reach,-.003]].map(([x,h])=>
      at(at(p,inward,x),Y,.0225+(i===0||i===3?-.003:h)));
  });
  rvSnowSheet(rows,Y,(i,j)=>i===0||i===3||j===0||j===3?0:
    clamp(.024+depth*2.6+.27*farHash(k+i,j))*(j===1?1:.51),pwPlank);
}
// The footbridge: a timber deck hung from iron cables between two frames of squared
// posts, each with a lit lantern under its head beam, anchored to stone on both banks.
function pwFootbridge(){
  const F=PW_BRIDGE,S=4.9,timber=tint(0x5b4c3e),iron=tint(0x2a2826);
  const gN=farGround(...pwAt(F,-S,0)),gS=farGround(...pwAt(F,S,0));
  const line=s=>mix(gN,gS,(s+S)/(2*S))+.14;
  const deck=s=>line(s)-.3*max(0,1-(s/3.4)**2);
  // Two stringers under the deck, needle beams across, planks over them: one missing,
  // one snapped short.
  for(const l of [-.48,.48])for(let s=-S;s<S-.01;s+=.7)
    beam(pwP(F,s,l,deck(s)-.1),pwP(F,s+.7,l,deck(s+.7)-.1),.146,.14,mul(timber,.85),WOOD,Y);
  for(let s=-S+.35;s<S;s+=1.4)beam(pwP(F,s,-.95,deck(s)-.2),pwP(F,s,.95,deck(s)-.2),.1,.12,mul(timber,.7),WOOD);
  let k=0;
  for(let s=-S+.11;s<S;s+=.22,k++){
    if(k===27)continue;
    const short=k===15,y=deck(s)-.02,a=pwP(F,s,short?-.1:-.76,y+rnd(-.008,.008)),b=pwP(F,s,.76,y+rnd(-.008,.008));
    pwBoard(a,b,.045,.2,mul(timber,rnd(.75,1.1)));
    aside(farSeed('ravine/tread'+k),()=>{
      const d=norm(sub(b,a)),u=[F.u[0],0,F.u[1]];
      if(!short)pwTreadSnow(a,d,u,k,-1);
      pwTreadSnow(b,mul(d,-1),u,k,1);
      for(const t of short?[.676]:[.184,.816]){
        const p=at(lerp(a,b,t),Y,.026),edge=mul(d,.016),off=mul(u,.016);
        pwNail(p,edge,off,iron);
      }
      if(short||k===26||k===28){
        // Splinters reach into the break, never beyond the neighbouring board.
        for(let i=0;i<6;i++){
          const p=short?at(a,u,rnd(-.083,.083)):at(lerp(a,b,rnd(.12,.89)),u,k===26?.09:-.09);
          const out=short?mul(d,-1):mul(u,k===26?1:-1);
          const tip=at(at(p,out,rnd(.025,.139)),Y,rnd(-.038,.019));
          const base=at(p,out,-.009),across=short?u:d;
          const edge=(x,y)=>at(at(base,across,x),Y,y);
          const rim=[edge(-.014,-.018),edge(.021,-.012),edge(.011,.022),edge(-.016,.016)];
          for(let j=0;j<4;j++){
            const a=rim[j],b=rim[(j+1)%4];
            rvFacet(a,b,tip,sub(lerp(a,b,.5),base),j===2?pwGrey:pwPlank,WOOD);
          }
          skip(2);
        }
      }
    });
    if(k%3===0)for(let m=0;m<3;m++){
      const pos=s+rnd(-.08,.08),l=rnd(short?-.081:-.7,.7);
      const p=pwP(F,pos,l,mix(a[1],b[1],(l+(short?.1:.76))/(short?.86:1.52))-.017);
      pwIcicle(p,rnd(.04,.25),rnd(.006,.012));
    }
  }
  // Both stringers bear on timber sleepers let into the banks.
  // Shim the snapped tread from the intact pair beside it.
  aside(farSeed('ravine/bearings'),()=>{
    for(const s of [-4.666,4.666]){
      const h=deck(s);
      beam(pwP(F,s,-.889,h-.23),pwP(F,s,.889,h-.23),.176,.244,pwDark);
      for(const sign of [-1,1]){
        const p=pwP(F,s,.823*sign,h-.158);
        const q=at(p,Y,.083);
        q[1]=min(q[1]-.339,farGround(p[0],p[2])-.268);
        tube(q,p,.136,.102,pwGrey,WOOD,7,true);
        tube(p,at(p,Y,.049),.073,.043,pwTin,IRON,6,true);
      }
    }
    const s=-S+.11+.22*15;
    beam(pwP(F,s-.312,.106,deck(s-.312)-.075),pwP(F,s+.312,.106,deck(s+.312)-.075),.094,.122,pwDark);
  });
  // The frames over each end: squared posts, a head beam, knee braces, and the lamps.
  const lamps=[];
  for(const s of [-3.95,3.95]){
    const y=deck(s),top=y+2.4;
    for(const l of [-.84,.84]){
      const g=farGround(...pwAt(F,s,l*1.05));
      beam(pwP(F,s,l*1.05,g-.4),pwP(F,s,l,top),.17,.17,timber,WOOD,[F.u[0],0,F.u[1]]);
      lump(pwP(F,s,l*1.05,g+.05),[.3,.18,.3],pwRock(.8),ROCK,8,4,.15);
      beam(pwP(F,s,l,top-.55),pwP(F,s,l*.48,top+.01),.09,.09,timber,WOOD);
      const [px,pz]=pwAt(F,s,l*1.02);
      farPillar(px,pz,.11);
    }
    beam(pwP(F,s,-1.15,top+.05),pwP(F,s,1.15,top+.05),.2,.18,timber,WOOD);
    // Once the gable was added the old snow mound was under cover.
    // Seat it over the ridge cap instead, away from the pierced crest.
    lump(pwP(F,s,0,top+1.303),[.187,.051,.345],pwSnow,PLASTER,7,3,.08);
    const hook=pwP(F,s,0,top-.06);
    tube(hook,add(hook,[0,.08,0]),.008,.008,pwIron,IRON,4);
    lamps.push(pwLantern(hook,true,.8));
    // Blackened iron caps and brass bosses on the two gate frames. The pointed
    // finials project above the head beam, silhouetted against the snow.
    aside(farSeed('ravine/frame'+s),()=>{
      pwBridgeCrest(F,s,top,iron);
      aside(farSeed('ravine/roof'+s),()=>pwGateRoof(F,s,top));
      const brass=tint(0xaf8b56),toward=[-Math.sign(s)*F.u[0],0,-Math.sign(s)*F.u[1]];
      for(const l of [-.84,.84]){
        const cap=pwP(F,s,l,top+.14);
        lathe(cap,[[.143,0],[.143,.04],[.093,.055],[.07,.13],[.036,.17],[.066,.21],[0,.43]],6,iron);
        lathe(cap,[[.079,.12],[.08,.143],[.06,.15]],6,brass,BRASS);
        for(const f of [-1,1]){
          const pin=pwP(F,s,l,top+.047);
          tube(at(pin,toward,f*.08),at(pin,toward,f*.116),.055,.034,brass,BRASS,6,true);
        }
        // Damp iron shoes over the joints and icicles under the outer ends.
        for(const dy of [.21,.28])block(pwP(F,s,l*1.005,top-dy),mul(toward,.193),mul(Y,.04),[-F.n[0]*.2,0,-F.n[1]*.2],iron,IRON);
        for(let i=0;i<3;i++)pwIcicle(pwP(F,s-.045,Math.sign(l)*(.96+.07*i),top-.04),rnd(.08,.31),rnd(.01,.021));
      }
    });
  }
  for(const l of lamps)l.radius=11;
  const steel=pwRopeKit(.0245,mul(iron,1.15),IRON),hemp=pwRopeKit(.0245,tint(0x86704f),CLOTH);
  // The cables: from the anchors over the frames' heads, sagging between them, with
  // hangers down to the deck's edges; a hand rope and netting each side.
  for(const l of [-1,1]){
    // The approaching path bends across the north bank. Splay the
    // guys here to keep the anchor stones clear of the walking line.
    const anchorN=[-5.45,1.96*l],anchorS=[5.6,1.32*l];
    const ga=farGround(...pwAt(F,...anchorN)),gb=farGround(...pwAt(F,...anchorS));
    for(const [s,lat,g] of [[...anchorN,ga],[...anchorS,gb]]){
      lump(pwP(F,s,lat,g+.08),[.36,.3,.34],pwRock(.75),ROCK,9,5,.14);
      tube(pwP(F,s,lat,g+.3),pwP(F,s,lat,g+.42),.05,.05,iron,IRON,6);
      const [px,pz]=pwAt(F,s,lat);farPillar(px,pz,.32,g-1,g+.5);
    }
    const tN=deck(-3.95)+2.38,tS=deck(3.95)+2.38,cable=s=>mix(tN,tS,(s+3.95)/7.9)-1.25*(1-(s/3.95)**2);
    // Sample both ends exactly. All ties terminate on the actual polylines.
    const span=t=>mix(-3.95,3.95,t);
    const rope=s=>deck(s)+.98-.04*(1-(s/3.95)**2);
    const run=(lat,fn)=>Array.from({length:16},(_,i)=>{const s=span(i/15);return pwP(F,s,lat*l,fn(s))});
    const onRun=(path,t)=>{const u=15*t,k=min(14,floor(u));return lerp(path[k],path[k+1],u-k)};
    const main=run(.86,cable),rp=run(.78,rope),edge=run(.765,s=>deck(s)-.047);
    aside(farSeed('ravine/guys'+l),()=>{
      // Turnbuckles under tension at each anchorage, and a short
      // strip of faded cloth caught on the cable above the drop.
      for(const [foot,head] of [[pwP(F,...anchorN,ga+.4),main[0]],[pwP(F,...anchorS,gb+.4),main.at(-1)]]){
        const u=norm(sub(head,foot)),v=norm(cross(u,Y)),bronze=tint(0x966541);
        const end=(h,s=0)=>at(at(foot,u,h),v,s);
        tube(end(-.073),end(.088),.065,.048,pwTin,IRON,6,true);
        for(const h of [.19,.474])tube(end(h-.042),end(h+.042),.047,.047,bronze,BRASS,6,true);
        for(const s of [-1,1])farMoulding([end(.19),end(.24,s*.056),end(.418,s*.056),end(.474)],.012,pwTin,IRON,4);
      }
      const t=l<0?.293:.879,start=onRun(main,t),u=[F.u[0],0,F.u[1]],v=[F.n[0]*l,0,F.n[1]*l];
      tube(onRun(main,t-.007),onRun(main,t+.007),.031,.031,tint(0x712638),CLOTH,6);
      pwRibbon(2,6,(j,t)=>{
        const d=(j-1)*(.036-t*.012)+.032*sin(t*6.72);
        return at(at(at(start,Y,-t*.378),u,d),v,.096*t+.01*sin(t*8+j));
      },v,tint(0x721c2b));
    });
    wire([pwP(F,...anchorN,ga+.4),main[0]],.022,iron,IRON,6);
    wire([main.at(-1),pwP(F,...anchorS,gb+.4)],.022,iron,IRON,6);
    pwRope(steel,main);
    for(let k=0;k<12;k++){
      const t=(k+.5)/12;
      wire([onRun(main,t),onRun(edge,t)],.009,iron,IRON,4);
    }
    pwRope(hemp,rp);
    aside(farSeed('ravine/edge'+l),()=>{
      for(let i=1;i<edge.length;i++)beam(edge[i-1],edge[i],.112,.067,mul(timber,.78));
      for(let k=0;k<12;k++){
        const t=(k+.5)/12;
        tube(onRun(main,t-.006),onRun(main,t+.006),.034,.034,pwTin,IRON,6,true);
        tube(onRun(rp,t-.004),onRun(rp,t+.004),.031,.031,tint(0x533f2a),CLOTH,5);
        // The stays splay out to the cable. Bind the inboard hand
        // rope to each stay at its actual crossing height.
        const hand=onRun(rp,t),a=onRun(edge,t),b=onRun(main,t);
        const tie=lerp(a,b,(hand[1]-a[1])/(b[1]-a[1]));
        tube(at(hand,Y,-.018),at(tie,Y,.021),.013,.011,pwTin,IRON,4);
        tube(at(a,Y,-.036),at(a,Y,.058),.027,.016,iron,IRON,5,true);
        if(k%3===0)pwIcicle(onRun(edge,t),rnd(.23,.52),rnd(.017,.038));
      }
    });
    for(let i=0;i<27;i++){
      const a=i/27,b=(i+1)/27;
      wire([onRun(edge,a),onRun(rp,b)],.0045,iron,IRON,3);
      wire([onRun(rp,a),onRun(edge,b)],.0045,iron,IRON,3);
    }
  }
  // Walking: the deck, and rails each side from bank to bank.
  pwFrameFloor(F,-S,S,-.8,.8,s=>deck(s)+.025);
  const [a,b]=pwCrossing(F,-S,S),lo=min(deck(0),gN,gS)-1.5,hi=max(gN,gS)+1.8;
  for(const l of [-.7,.7]){
    const p=pwAt(F,a-.6,l),q=pwAt(F,b+.6,l);
    farWall(p[0],p[1],q[0],q[1],.08,lo,hi);
  }
  pwLanes.push({F,s0:a-.9,s1:b+.9,lat:.7});
}

// Exposed roots wrap around the lifted soil, fork at the torn edge
// and curl back toward the hollow. The longest roots stay on the
// uprooted side of the trunk, clear of the approach to the steps.
function pwRootPlate(o,axis,side,foot){
  const bark=tint(0x73553d),split=tint(0xb79769),dirt=tint(0x544334);
  const root=(a,r,depth)=>at(at(at(o,axis,-depth),side,cos(a)*r),Y,sin(a)*r);
  const heart=at(foot,axis,-.684);
  birchTube(foot,heart,.451,.282,pwBark(.775),9,0,.673,1.75);
  tube(heart,at(heart,axis,-.053),.283,.252,bark,END_GRAIN,9,true);
  // On the crossing side the roots flare out from the two shoulders
  // of the bole, leaving the shaved centre of the footway clear.
  aside(farSeed('ravine/shoulders'),()=>{
    for(const s of [-1,1])for(let i=-1;i<=2;i++){
      const angle=i*.456+rnd(-.08,.08),dx=s*cos(angle),dy=sin(angle);
      const start=at(at(at(foot,side,.331*s),axis,.184),Y,.124*i);
      const q=(r,d)=>at(at(at(o,axis,d),side,r*dx),Y,r*dy);
      const bend=q(.696,.307),tip=q(1.101,.028);
      const col=mul(bark,rnd(.884,1.265));
      farSweep([start,bend,tip],[.123,.073,.026],6,col);
      skip(2);
      tube(tip,at(q(1.268,-.13),Y,.098*s),.027,.008,split,WOOD,5,true);
      tube(bend,at(q(.98,.166),Y,rnd(-.246,.206)),.046,.009,col,BARK,5);
    }
  });
  for(let i=0;i<11;i++){
    const a=i*TAU/11+rnd(-.178,.178),size=rnd(.069,.131);
    const p=root(a+.147,.557,.435),q=root(a-.09,rnd(.791,1.176),.286);
    const end=root(a+.124,rnd(1.222,1.655),rnd(.19,.571));
    const col=mul(bark,rnd(.639,1.23));
    const base=at(lerp(heart,o,.54),axis,-.241);
    const [,cut]=farSweep([base,p,q,end],[size*1.42,size,size*.733,.024],6,col);
    skip(4);
    const tear=at(end,axis,-.068);
    tube(end,tear,.025,.006,split,WOOD,4,true);
    // Each branch crosses the silhouette only once.
    const branch=at(at(q,axis,-.203),side,rnd(-.231,.289));
    const twig=at(at(branch,Y,rnd(-.302,.338)),axis,-rnd(.082,.314));
    const fork=lerp(p,q,.36);
    farSweep([fork,lerp(lerp(fork,twig,.5),branch,.58),twig],[.046,.025,0],4,j=>mul(bark,j?1:1.22));
    skip(2);
    const a0=lerp(q,p,.248);
    lump(at(a0,axis,.122),[.178,.164,.19],mul(dirt,rnd(.77,1.3)),ROCK,6,3,.289);
    if(sin(a)>.08){
      const cap=at(a0,Y,.075);
      lump(cap,[.106,.049,.124],mul(pwSnow,.664),PLASTER,6,3,.181);
      const heel=cut.reduce((a,b)=>a[0][1]<b[0][1]?a:b)[0];
      pwIcicle(lerp(heel,end,.33),rnd(.117,.266),.019);
    }
  }
}

// The fallen birch: torn up by the roots on the north bank and thrown across, its crown
// broken on the far side. Its top is hacked flat in places where someone made it a path.
function pwFallenBirch(){
  const F=PW_LOG,len=F.len,R=s=>.5-.2*clamp(s/len),bark=pwBark(.9);
  // It rests on whatever stands highest under it: the upper hull of its supports.
  const ss=[],sup=[];
  for(let s=-1.2;s<=len+.01;s+=.4){ss.push(s);const [x,z]=pwAt(F,s,0);sup.push(farGround(x,z)+.82*R(s))}
  const hull=[];
  for(let k=0;k<ss.length;k++){
    while(hull.length>1){
      const [i,j]=[hull[hull.length-2],hull[hull.length-1]];
      if((sup[j]-sup[i])*(ss[k]-ss[i])<=(sup[k]-sup[i])*(ss[j]-ss[i]))hull.pop();else break;
    }
    hull.push(k);
  }
  const yc=s=>{
    for(let m=1;m<hull.length;m++){const i=hull[m-1],j=hull[m];if(s<=ss[j]+1e-6)return mix(sup[i],sup[j],clamp((s-ss[i])/(ss[j]-ss[i])))-.08*sin(PI*clamp((s-ss[i])/(ss[j]-ss[i])))*(ss[j]-ss[i]>4?1:0)}
    return sup[sup.length-1];
  };
  const top=s=>yc(s)+R(s)*.86;
  // Hew the crown to the walking height. Each bend uses a single vertical
  // cross section so the trunk stays closed even over the lip of the ravine.
  const axis=[F.u[0],0,F.u[1]],side=[F.n[0],0,F.n[1]],cut=Math.asin(.86),K=13;
  const ring=s=>{
    const c=pwP(F,s,0,yc(s)),r=R(s);
    return Array.from({length:K+1},(_,i)=>{
      const a=PI-cut+(PI+2*cut)*i/K,n=add(mul(side,cos(a)),mul(Y,sin(a)));
      return {p:at(c,n,r),n,t:17+r*a};
    });
  };
  let row=ring(-1.2);
  for(let s=-1.2;s<len;s+=.8){
    const e=min(len,s+.8),next=ring(e),col=mul(bark,.95+.1*farNoise(s,3));
    const slope=(yc(e)-yc(s))/(e-s),shrink=(R(s)-R(e))/(e-s);
    const emit=({p,n,t},u)=>V(p,norm(at(n,axis,shrink-slope*n[1])),u+1.2,t,col,BIRCH);
    for(let i=1;i<=K;i++){
      emit(row[i-1],s);emit(next[i-1],e);emit(next[i],e);
      emit(row[i-1],s);emit(next[i],e);emit(row[i],s);
    }
    const up=norm(at(Y,axis,(top(s)-top(e))/(e-s)));
    face(row[0].p,next[0].p,next[K].p,row[K].p,up,tint(0x896f59),WOOD,e-s,R(s),s+1.2,0);
    row=next;
  }
  const tip=pwP(F,len,0,yc(len));
  for(let i=0;i<=K;i++){
    V(tip,axis,0,0,tint(0x4f372a),END_GRAIN);
    for(const q of [row[(i+1)%(K+1)].p,row[i].p])V(q,axis,dot(sub(q,tip),side),q[1]-tip[1],tint(0x917456),END_GRAIN);
  }
  for(let s=0;s<len;s+=rnd(1.4,3))if(rnd()<.7){
    const f=rnd(.3,2.8)*(rnd()<.5?1:-1),p=pwP(F,s,0,yc(s)),o=[F.n[0]*Math.sign(f),0,F.n[1]*Math.sign(f)];
    birchStub(at(p,o,R(s)*.8),at(at(p,o,R(s)+rnd(.15,.45)),Y,abs(f)*.15-.15),R(s)*.102);
  }
  for(let s=4.8;s<len-2;s+=.62){
    const x=s+rnd(-.05,.05),p=pwP(F,x,0,top(x)-.009);
    const d=at(mul(axis,.2),Y,(top(x+.2)-top(x-.2))*.5),w=.3*R(x)/.45;
    pwBoard(sub(p,d),add(p,d),.04,w,tint(0xa58e6e,rnd(.8,1)));
    const up=norm(at(Y,axis,-d[1]/.2));
    for(const s of [-1,1]){
      const head=at(at(at(p,d,.773*s),side,w*.24*s),up,.023);
      pwNail(head,mul(d,.068),mul(side,.014),pwTin);
    }
  }
  // The root plate standing on edge, earth and stones caught in it, roots torn out round it.
  const plateC=pwP(F,-1.35,0,farGround(...pwAt(F,-1.35,0))+.9);
  skip(56);
  aside(farSeed('ravine/plate-earth'),()=>{
    // Two clods back to back, meeting at a ragged rim, thick at the heart and hollowed
    // between the roots.
    const K=18,ph=rnd(0,TAU),earth=tint(0x4b3d31);
    for(const s of [1,-1])rvSheet([[0,.36],[.3,.4],[.58,.3],[.84,.24],[1,.02]].map(([f,d],j)=>Array.from({length:K+1},(_,i)=>{
      const a=i%K/K*TAU,wob=1+.1*sin(a*3+ph)+.09*sin(a*7+ph*2),n=farNoise(cos(a)*f*3.1+s*7,sin(a)*f*3.1+4),q=f*wob;
      return at(at(at(plateC,side,cos(a)*q*1.1),Y,sin(a)*q*1.02),axis,j<4?s*d*(.55+.9*(j?n:.5)):d);
    })),mul(axis,s),(r,c)=>mul(earth,(.62+.75*farNoise(r*1.7+s*3,(c%K)*.9))*(r===4?1.25:1)),MOSS);
  });
  aside(farSeed('ravine/plate'),()=>pwRootPlate(plateC,axis,side,pwP(F,-1.146,0,yc(-1.146))));
  for(let j=0;j<16;j++){
    const a=j/16*TAU+rnd(-.15,.15),o=[F.n[0]*cos(a),sin(a),F.n[1]*cos(a)],b=add(plateC,mul(o,rnd(1.1,1.4)));
    const tip=add(add(b,mul(o,rnd(.3,1))),[-F.u[0]*rnd(.1,.5),rnd(-.2,.2),-F.u[1]*rnd(.1,.5)]);
    const joint=at(b,axis,-.147+.125*cos(5*a));
    farSweep([at(plateC,o,.6),joint,tip],[.081,.036,0],5,j=>tint(j?0x735840:0x5e4938));
    skip(2);
  }
  for(let j=0;j<6;j++){
    const v=[rnd(-.9,.9)*F.n[0],rnd(-.8,.8),rnd(-.9,.9)*F.n[1]];
    const p=at(add(plateC,v),axis,-.267*smooth(.7,.25,hypot(...v)));
    lump(p,[rnd(.1,.22),rnd(.08,.16),rnd(.1,.2)],pwRock(rnd(.7,1)),ROCK,7,4,.14);
  }
  // The crown, broken over the south bank: limbs down to the ground, their twigs bare.
  for(let j=0;j<9;j++){
    const s0=len-rnd(0,2.5),side=j%2?1:-1,base=pwP(F,s0,0,yc(s0)+R(s0)*.3);
    let d=norm([F.u[0]+F.n[0]*side*rnd(.2,1.1),rnd(-.1,.35),F.u[1]+F.n[1]*side*rnd(.2,1.1)]),r=R(s0)*rnd(.35,.6);
    const points=[base],radius=[r],barkUp=[s0+1.2];
    for(let m=0;m<4;m++){
      const p=points.at(-1),q=at(p,d,rnd(.8,1.5));
      q[1]=max(q[1],farGround(q[0],q[2])+r);
      points.push(q);radius.push(r*.7);barkUp.push(barkUp.at(-1)+hypot(...sub(q,p)));
      skip(2);
      if(m>0)for(let t=0;t<3;t++){
        const tip=at(q,norm(add(d,[rnd(-.8,.8),rnd(-.3,.6),rnd(-.8,.8)])),rnd(.4,1.1));
        const elbow=at(at(lerp(q,tip,.48),axis,.071),Y,.063*t);
        farSweep([q,elbow,tip],[r*.31,r*.148,0],3,pwTwig);
      }
      r*=.7;d=norm(add(d,[rnd(-.3,.3),-.2,rnd(-.3,.3)]));
    }
    // The bark follows each elbow, ending at a ragged, pale cut
    // instead of an open cylinder when seen from the south.
    birchCurve(points,radius,barkUp,6,mul(bark,.72),17+j*.4);
    const end=points.at(-1),out=norm(sub(end,points.at(-2)));
    const [u,v]=birchAxis(out,.999);
    const scar=at(end,out,-.027);
    const edge=i=>at(at(end,u,r*cos(i*PI/3)),v,r*sin(i*PI/3));
    for(let i=0;i<6;i++){
      const a=edge(i),b=edge(i+1),tip=at(lerp(a,b,.65),out,.04+.031*sin(i*2+j));
      rvFacet(a,b,scar,out,tint(0x957455),END_GRAIN);
      rvFacet(a,b,tip,sub(tip,end),pwGrey,WOOD);
    }
  }
  // Rounds of birch for steps up at both ends, a stake and a hand line on the east side.
  const [a,b]=pwCrossing(F,0,len),rounds=[[a-1.9,.86,.3],[a-1.3,.84,.56],[b+1,.84,.3]];
  for(const [s,l,h] of rounds){
    const [x,z]=pwAt(F,s,l),g=farGround(x,z);
    birchTube([x,g-.15,z],[x,g+h,z],.24,.23,pwBark(.85),9,0,h+.15,s*7);
    const cap=[x,g+h,z],rim=i=>add(cap,[.23*cos(i*TAU/9),0,.23*sin(i*TAU/9)]),grain=tint(0x8d775c);
    for(let i=1;i<=9;i++){
      V(cap,Y,0,0,grain,END_GRAIN);
      for(const q of [rim(i),rim(i-1)])V(q,Y,q[0]-x,q[2]-z,grain,END_GRAIN);
    }
    lathe(at(cap,Y,-.1),[[.218,0],[.244,.004],[.246,.04],[.217,.042]],9,pwTin);
    farFloor((px,pz)=>hypot(px-x,pz-z)<=.4?g+h:null,[x-.4,x+.4,z-.4,z+.4]);
  }
  const stakeA=pwAt(F,a-.5,1.05),stakeB=pwAt(F,b+.5,1.05),ga=farGround(...stakeA),gb=farGround(...stakeB);
  for(const [[x,z],g] of [[stakeA,ga],[stakeB,gb]]){tube([x,g-.3,z],[x,g+1.1,z],.04,.035,pwGrey,WOOD,5);farPillar(x,z,.06)}
  const line=[];
  for(let t=0;t<=1.0001;t+=.1){const s=mix(a-.5,b+.5,t),l=mix(1.05,.62,sin(PI*t));line.push(pwP(F,s,l,mix(ga+1.05,gb+1.05,t)-.55*sin(PI*t)))}
  farMoulding(line,.012,tint(0x6b5a44),CLOTH,4);
  aside(farSeed('ravine/knots'),()=>{
    // Frayed guide threads catch the light beside the narrow way.
    // Secure both returns to the tops of the old stakes.
    const cloth=tint(0x842439),rope=tint(0x876b51);
    for(const p of [line[0],line.at(-1)]){
      for(let j=0;j<3;j++){
        lathe(at(p,Y,-.037*j),[[.026,0],[.052,.004],[.053,.027],[.028,.034]],7,rope,CLOTH);
      }
      skip(6);
      lathe(at(p,Y,.035),[[.026,0],[.044,0],[.056,.041],[.032,.076],[0,.121]],7,pwTin);
    }
    for(let k=2;k<line.length-1;k+=2){
      const head=line[k],end=at(at(head,side,.156),Y,-rnd(.321,.687));
      const lineDir=norm(sub(line[k+1],line[k-1]));
      farSweep([-.052,-.046,.046,.052].map(h=>at(head,lineDir,h)),[.007,.023,.023,.007],6,rope,CLOTH);
      pwRibbon(2,6,(i,t)=>{
        const wave=.045*sin(5*t+k)*t+.017*sin(i+4*t),w=(i-1)*(.024+t*.009);
        return at(at(lerp(head,end,t),side,wave),axis,w+.042*sin(t*6+k)*t);
      },side,cloth);
    }
  });
  // Walking: on the trunk's top, kept to it over the drop; the trunk in the way elsewhere.
  pwFrameFloor(F,-.6,len,-.5,.5,s=>top(s));
  const lo=min(...ss.map(yc))-1.6,hi=max(...ss.map(top))+1.7;
  for(const l of [-.5,.5]){const p=pwAt(F,a-.6,l),q=pwAt(F,b+.6,l);farWall(p[0],p[1],q[0],q[1],.06,lo,hi)}
  for(const [s0,s1] of [[-1.3,a-.6],[b+.6,len]]){
    const p=pwAt(F,s0,0),q=pwAt(F,s1,0),y=min(top(s0),top(s1))-.06;
    farWall(p[0],p[1],q[0],q[1],R(s0)*1.6,y-3,y);
  }
  pwLanes.push({F,s0:a-.9,s1:b+.9,lat:.5});
}

// ---- The walls along both lips that keep walkers out of the ravine, round its west
// head, with the lanes of the two crossings left open.
function ravineRims(){
  const pts=[],edge=(x,side)=>{const i=rvIndex(x);return {i,p:pwSpine(i,side,RV.w[i]-.15,0)}};
  const fine=x=>abs(x)<12||abs(x+46)<9;
  for(let x=176;x>RV.x0;x-=fine(x)?.25:1)pts.push(edge(x,1));
  const w0=RV.w[0]-.15;
  for(let a=0;a<=16;a++){const t=PI/2+a/16*PI;pts.push({i:0,p:[RV.x0+cos(t)*w0,0,RV.z[0]+sin(t)*w0]})}
  for(let x=RV.x0;x<=176;x+=fine(x)?.25:1)pts.push(edge(x,-1));
  const open=(x,z)=>pwLanes.some(({F,s0,s1,lat})=>{const [s,l]=pwLocal(F,x,z);return s>s0&&s<s1&&abs(l)<lat});
  for(let k=1;k<pts.length;k++){
    const A=pts[k-1].p,B=pts[k].p,i=pts[k].i;
    if(open((A[0]+B[0])/2,(A[2]+B[2])/2))continue;
    farWall(A[0],A[2],B[0],B[2],.16,RV.bed[i]-3,RV.rim[i]+6);
  }
}
// The ground beyond the footbridge: boulders by the gate, an old pine blown down with its
// roots still in the air, and the grass and dead fern that have grown up round them.
function pwFarBank(){
  const spots=[];
  const boulder=(x,z,r,snow)=>{
    const y=farGround(x,z),t=rnd(.8,1.2);
    lump([x,y+r*.18,z],[r*1.15*t,r*.82,r],pwRock(rnd(.6,.95)),ROCK,9,5,.17);
    if(snow)pwSnowCap([x,y+r*.18,z],[r*1.17*t,r*.84,r*1.02]);
    farPillar(x,z,r*1.02,y-1,y+r);
    spots.push([x,z,r]);
  };
  for(const b of [[-6.9,-210.4,.62,1],[-5.95,-210.75,.33,0],[-7.95,-210.1,.4,1],[.6,-215.4,.56,1],[-.35,-215,.3,0],[1.45,-215.9,.36,1],[9.4,-211.1,.52,1],[10.35,-211.5,.3,0]])boulder(...b);
  // The pine: grey, its bark gone, the stubs of its branches left, snow along the top of it.
  const a=[-10.6,-218],b=[-2.9,-215.6],n=6,grey=tint(0x77706a),pts=[],radius=t=>.27*(1-t)**.7+.05,wood=[];
  for(let k=0;k<=n;k++){
    const t=k/n,x=mix(a[0],b[0],t),z=mix(a[1],b[1],t)+.22*sin(t*4);
    pts.push([x,farGround(x,z)+radius(t)*.8+.1*sin(t*PI),z]);
  }
  const tones=[];
  for(let k=0;k<n;k++){
    tones.push(mul(grey,rnd(.85,1.05)));
    skip(2);
    wood.push(...[0,1/3,2/3].map(t=>[lerp(pts[k],pts[k+1],t),radius((k+t)/n)]));
  }
  wood.push([pts[n],radius(1)]);
  aside(farSeed('ravine/old-pine'),()=>{
    const ends=farSweep(pts,pts.map((_,k)=>radius(k/n)),9,k=>tones[min(n-1,k)]);
    for(const [i,j] of [[0,0],[n,1]]){
      const end=ends[j],toward=norm(sub(pts[i],pts[i?i-1:1]));
      const core=at(pts[i],toward,-.03);
      for(let k=0;k<9;k++)rvFacet(core,end[k][0],end[k+1][0],toward,pwDark,END_GRAIN);
    }
  });
  const axis=norm(sub(pts[n],pts[0])),side=norm(cross(axis,Y));
  rvSnowSheet(wood.slice(1).map(([p,r],k)=>{const w=r*(.35+.55*farNoise(k*.9,4.4)),h=sqrt(r*r-w*w);
    const cap=k===0||k===17?r*.74:r+.02+.027*farNoise(k*.69,4.6);
    return [at(at(p,side,-w),Y,h-.029),at(at(p,side,-w*.45),Y,cap),at(at(p,side,w*.45),Y,cap+.005),at(at(p,side,w),Y,h-.029)]}),Y,(r,c)=>r===0||r===17?-.1:c%3?.55+.6*farNoise(r*1.1,c*2):-.1,mul(grey,.6));
  for(let k=0;k<9;k++){
    const [p,r]=wood[4+floor(rnd(0,13))],t=rnd(-1.9,1.9),d=norm(add(add(mul(side,sin(t)),mul(Y,cos(t))),mul(axis,rnd(.2,.7)))),L=rnd(.12,.75);
    const m=at(p,d,r+L*.6);
    skip(2);
    farSweep([at(p,d,r*.6),m,at(at(m,d,L*.5),Y,rnd(-.12,.2))],[.034,.024,0],5,grey);
  }
  // Its root plate, with the earth it tore out still in it.
  const heart=pts[0],soil=tint(0x4a3b2d);
  lump(at(heart,axis,-.08),[.24,.62,.6],soil,ROCK,9,6,.24);
  for(let k=0;k<13;k++){
    const t=k*TAU/13+rnd(-.2,.2),d=add(mul(side,cos(t)),mul(Y,sin(t))),L=rnd(.55,1.15)*(sin(t)<-.3?.6:1);
    const p=at(at(heart,d,.3),axis,rnd(-.12,.02)),m=at(at(p,d,L*.55),axis,rnd(-.25,.05)),e=add(at(m,d,L*.5),[rnd(-.2,.2),rnd(-.25,.12),rnd(-.2,.2)]);
    const col=mul(soil,rnd(1,1.5));
    farSweep([p,m,e],[rnd(.05,.08),.034,0],5,col);
    skip(2);
    if(k%2)tube(lerp(p,m,.7),add(m,[rnd(-.3,.3),rnd(-.3,.3),rnd(-.3,.3)]),.02,.003,col,BARK,3);
  }
  // A narrow scallop of snow lodged behind the upper roots.
  const cap=[.26,.659,.674,.663,.715,.672,.687,.706,.28].map((h,i)=>{
    const z=(i-4)*.124;
    return [[-.277,.301],[-.173,.038],[-.097,0],[-.027,.04],[.106,.325]].map(([x,drop])=>
      add(heart,[x+.011*sin(i*2),h-drop,z]));
  });
  rvSnowSheet(cap,Y,(i,j)=>!i||i===8||!j||j===4?-.08:.9,soil);
  farWall(pts[0][0],pts[0][2],pts[n][0],pts[n][2],.5,min(pts[0][1],pts[n][1])-1,max(pts[0][1],pts[n][1])+.4);
  farPillar(heart[0],heart[2],.6,heart[1]-1,heart[1]+1);
  for(let k=1;k<n;k++)spots.push([pts[k][0],pts[k][2],.3]);
  // Growth gathers against the stones and the trunk, with a thinner scatter between.
  const {keep,bracken,tussocks,saplings,litter,moss}=PW.plants;
  const free=(x,z,r)=>{const [d,w]=pwRavine(x,z);return keep(x,z)>1.3&&abs(d)>w+.5&&pwClear(x,z,-.4)&&!spots.some(([a,b,s])=>hypot(x-a,z-b)<s*r)};
  for(const [x,z,r] of spots)for(let k=0;k<4;k++){
    const t=rnd(0,TAU),q=r*rnd(1.1,1.7)+.1,px=x+cos(t)*q,pz=z+sin(t)*q,kind=rnd();
    if(!free(px,pz,1.02))continue;
    if(kind<.3)pwLay(moss,px,pz,rnd(0,TAU),rnd(.8,1.4),.015);
    else farPlace(kind<.55?bracken:tussocks[kind<.8?0:1],px,pz,{turn:rnd(0,TAU),scale:rnd(.65,1.15)});
  }
  for(let k=0;k<420;k++){
    const x=rnd(-24,17),z=rnd(-224,-208.5),kind=rnd(),turn=rnd(0,TAU),size=rnd(.7,1.3);
    if(rnd()>smooth(.4,.62,farFbm(x*.17+3,z*.17,2))||!free(x,z,1.3))continue;
    if(kind<.24)farPlace(bracken,x,z,{turn,scale:size});
    else if(kind<.8)farPlace(tussocks[kind<.55?0:1],x,z,{turn,scale:size});
    else if(kind<.96)pwStrew(litter,x,z,turn,size);
    else farPlace(saplings[1],x,z,{turn,scale:size*.8});
  }
}

function ravineBuild(){
  const tiles=batch,all=batch=new Stream();
  // Each part draws from a seed of its own name, so changing one leaves the rest alone.
  for(const [name,build] of [['cliffs',ravineCliffs],['lip',ravineLip],['creek',ravineCreek],['ice',ravineIce],['fall',ravineFall],
    ['talus',ravineTalus],['cave',ravineCave],['wreck',ravineWreck],['footbridge',pwFootbridge],['birch',pwFallenBirch],['bank',pwFarBank]])
    aside(farSeed('ravine/part-'+name),build);
  ravineRims();
  // Retain the ledges and brook edges only while building the ravine.
  rvBlocks.clear();
  RV.fallEdge=RV.brookEdge=RV.brookTone=null;
  batch=tiles;
  // A view draws whole runs of the buffer, and each part above strews its pieces from end to
  // end of the ravine. Laid down cube by cube of 3 m instead, a run holds what stands together.
  const a=all.merged(),at3=(b,k)=>floor((a[b+k]+a[b+12+k]+a[b+24+k])/9)+512;
  // Pack the 30-bit cube key and the original triangle number together.
  // The latter breaks ties in build order, as it does for the forest floor.
  const order=new Float64Array(a.length/36);
  for(let b=0;b<a.length;b+=36){
    const cube=zOrder(at3(b,0),at3(b,2))*1024+at3(b,1);
    order[b/36]=cube*2**23+b/36;
  }
  const pos=[0,0,0],normal=[0,0,0],color=[0,0,0];
  for(const key of order.sort()){
    const b=key%2**23*36;
    for(let i=b;i<b+36;i+=12){
      for(let k=0;k<3;k++){pos[k]=a[i+k];normal[k]=a[i+3+k];color[k]=a[i+8+k]}
      V(pos,normal,a[i+6],a[i+7],color,a[i+11]);
    }
  }
}

farArea('wood',{shape:woodShape,build:woodBuild});
farArea('ravine',{shape:ravineShape,build:ravineBuild});
