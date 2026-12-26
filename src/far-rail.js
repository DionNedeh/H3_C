'use strict';
// Phase 6: the Rail Halt (PLAN-FAR-SIDE.md section 7).
// This file belongs to that phase alone: the abandoned railway halt at farSites.halt: the embankment, rails and sleepers, the trestle, the lit waiting room, the signal and the telegraph line.
// It registers itself through the API in far.js (farArea, farKit, farPlace, farLight,
// farFloor, farPillar, farWall, farBox, farRoom, farGlass) and draws no random numbers at
// load: everything is made inside the area's shape and build, and the kits seed themselves.
//
// The line crosses the whole country from west to east along z ~ -284. It comes out of a
// tunnel in the western hills, runs along a low embankment past the halt, crosses a gully
// on a timber trestle, and goes into a deep rock cutting and a second tunnel in the
// eastern hills. A slip of fallen rock lies across the rails in each cutting, short of
// the tunnel mouths, which stand just beyond where one may walk.
//
// The halt sits on its own terrace north of the rails, where the worn path from the ruin
// ends. It has a stone-faced platform with ramps at both ends and a timber building of
// three rooms under a slate roof, with a canopy over the platform: a ticket office, a
// waiting room with its lamp and stove burning, and a lamp room. On the platform are
// lamps, benches, a blank nameboard, a luggage barrow, churns and a paling fence along the
// yard. Past its east end stand the water crane and a water tower whose tank has frozen
// and split. Opposite the platform a siding leaves the main line through a set of points
// and ends at a buffer stop, where a goods van has stood a long time. A handcar was left
// on the main line. The home signal stands west of the halt with its lamp lit; the
// distant signal further out is dark. A telegraph line runs the length of the railway on
// its south side, and a post-and-wire fence marks its bounds.
//
// farRail.signal(amount) moves the home signal: 0 is danger (arm level, red light), 1 is
// clear (arm lowered, green light). The build also hangs it on far.signal as
// {lamp, at, set(aspect)}, the shape far-director.js (phase 8) looks for.

const farRail=(()=>{
  // ---- The line: where it runs and how high.
  // The tunnel mouths, east and west: the faces of their headwalls.
  const XE=183,XW=-185;
  // The center line bends a little as it nears each tunnel.
  const lineZ=x=>-284+3.2*smooth(95,190,x)**2-2.6*smooth(-95,-190,x)**2;
  // The top of the ballast: level through the halt, rising gently toward both tunnels.
  const BED=[[-260,-.4],[-185,-.7],[-150,-1.4],[-95,-2],[-30,-2.5],[20,-3.2],[45,-3.55],[105,-3.55],[150,-3.3],[183,-2.9],[260,-2.6]];
  function bed(x){
    for(let k=1;k<BED.length;k++)if(x<=BED[k][0]||k===BED.length-1){
      const [x0,y0]=BED[k-1],[x1,y1]=BED[k];
      return mix(y0,y1,clamp((x-x0)/(x1-x0)));
    }
  }
  // Rails stand on sleepers bedded in the ballast: rail top 0.215 above it, gauge 1.435 m.
  const RAIL_TOP=.215,RAIL_Z=.7525;
  // How far the sleepers have settled into the ballast.
  const SUNK=.016;
  // The trestle's abutments, where the line crosses the gully.
  const TA=114,TB=142;
  // The gully: its bed from the southern hills, under the trestle and out onto the plain,
  // and how deep it lies below the ground at each point.
  const GULLY=[[137,-338],[134,-318],[130.5,-300],[128.6,-290],[128,-284],[127.4,-276],[125.6,-266],[122.6,-256],[118.5,-247]];
  const GULLY_DEPTH=[1.2,3.2,4.6,5.4,5.7,5.3,3.9,1.9,0];
  // The halt: ballast level, platform top, platform edge and back, the building.
  const B0=-3.55,P=B0+.95,PE=-282.45,PB=-275.25;
  const X0=57,X1=70,ZF=-279.6,ZB=-275.6,FL=P+.12,EAVES=FL+3.05;
  // The water tower and the water crane.
  const TOWER=[106.8,-275.4],CRANE=[100.8,-281.2];
  const ARCH=farTracks.halt[14];
  // The telegraph poles along the south side of the line, and how far south of it each
  // stands: further out by the halt, where the siding runs, and closer in by the tunnels.
  const POLES=[-167,-125,-83,-41,1,43,85,112,144,170];
  const poleZ=x=>lineZ(x)-(abs(x)>150?3.9:x>40&&x<100?7.4:4.6);
  // Where the wires run at x, straight from pole to pole (their z), or null beyond the end
  // poles. far-sound.js hangs their singing on it.
  function wireZ(x){
    if(!(x>=POLES[0]&&x<=POLES[POLES.length-1]))return null;
    let k=1;
    while(POLES[k]<x)k++;
    const a=POLES[k-1],b=POLES[k];
    return mix(poleZ(a),poleZ(b),(x-a)/(b-a));
  }
  // The home signal, for trains coming from the west, and the distant signal beyond it.
  const SIGNAL=[30,-286.6],DISTANT=[-62,-286.6];
  // The siding south of the main line: its points begin at SA, its straight runs from SB to
  // the buffer stop at SC, SZ is its center line there.
  const SA=46,SB=66,SC=96.3,SZ=-288.2;
  const sidingZ=x=>x<SA||x>SC+1.2?null:-284+(SZ+284)*smooth(SA,SB,x);
  const state={arm:null,red:null,green:null,light:null,pivot:null};

  // ---- Shaping the ground.
  const s=FIELD.step,n=FIELD.n;
  // Calls fn(k, x, z) for every texel in the box.
  function each(x0,x1,z0,z1,fn){
    const i0=max(0,Math.ceil((x0-FIELD.x0)/s)),i1=min(n-1,floor((x1-FIELD.x0)/s));
    const j0=max(0,Math.ceil((z0-FIELD.z0)/s)),j1=min(n-1,floor((z1-FIELD.z0)/s));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)fn(j*n+i,FIELD.x0+i*s,FIELD.z0+j*s);
  }
  // Levels a box to h, blending back to the ground over edge metres all round.
  function level(x0,x1,z0,z1,h,edge){
    const field=far.height;
    each(x0-edge,x1+edge,z0-edge,z1+edge,(k,x,z)=>{
      const d=hypot(max(0,x0-x,x-x1),max(0,z0-z,z-z1));
      field[k]=mix(field[k],h,1-smooth(0,edge,d));
    });
  }
  const cover=(k,channel,v)=>{const c=far.cover;c[k*4+channel]=max(c[k*4+channel],floor(255*clamp(v)))};
  const uncover=(k,channel,keep)=>{const c=far.cover;c[k*4+channel]=floor(c[k*4+channel]*keep)};
  const FROST=0,ASH=1,STONE=2,MUD=3;

  // The gully: a bed sunk below the ground, deepest under the line, with banks no steeper
  // than one may climb.
  function gully(){
    const field=far.height,floors=GULLY.map(([x,z],i)=>farGround(x,z)-GULLY_DEPTH[i]);
    const lengths=[0];
    for(let k=1;k<GULLY.length;k++)lengths.push(lengths[k-1]+hypot(GULLY[k][0]-GULLY[k-1][0],GULLY[k][1]-GULLY[k-1][1]));
    const total=lengths[lengths.length-1];
    const along=(t,list)=>{
      const l=t*total;
      for(let k=1;k<GULLY.length;k++)if(l<=lengths[k]||k===GULLY.length-1)
        return mix(list[k-1],list[k],clamp((l-lengths[k-1])/(lengths[k]-lengths[k-1])));
    };
    farAlong(GULLY,16,(k,x,z,d,t)=>{
      const depth=along(t,GULLY_DEPTH),f=along(t,floors)+(farNoise(x*.4+2,z*.4)-.5)*.25;
      const bank=d<1.3?0:((d-1.3)/10.5)**1.3*depth*1.2;
      field[k]=min(field[k],f+bank);
      // Gravel and mud along the bed, stones washed bare on the banks.
      if(d<2.2)cover(k,MUD,.75*(1-d/2.2)*smooth(.5,2,depth));
      if(d<7)cover(k,STONE,.55*smooth(1,3,depth)*(1-smooth(4,7,d)));
    });
  }

  // The formation: the ballast bed with its shoulders and cess, then the embankment where
  // the ground is low and the cutting where it is high, steepening to rock near the
  // tunnels. Past each tunnel mouth the hill comes down to the top of the headwall.
  function formation(){
    const field=far.height,reach=25;
    for(let i=0;i<n;i++){
      const x=FIELD.x0+i*s;
      if(x<XW-3.75-reach||x>XE+3.75+reach)continue;
      const lz=lineZ(x),B=bed(x),cess=B-.35,rock=smooth(132,172,abs(x)),slope=mix(1.05,2.6,rock);
      const span=x>TA&&x<TB?min(x-TA,TB-x):0,sz=sidingZ(x);
      const past=x>0?x-XE:XW-x,mouth=(x>0?bed(XE):bed(XW))-.35;
      const j0=max(0,Math.ceil((lz-34-FIELD.z0)/s)),j1=min(n-1,floor((lz+34-FIELD.z0)/s));
      for(let j=j0;j<=j1;j++){
        const z=FIELD.z0+j*s,k=j*n+i,h0=field[k];
        const d=min(abs(z-lz),sz===null?Infinity:abs(z-sz));
        if(past>3.6){
          // The hillside above the tunnel, rising from the top of the headwall.
          field[k]=min(h0,mouth+9.44+(past-3.6)*2.6+max(0,d-7.4)*2.6);
          if(h0>field[k]+1)cover(k,STONE,.6);
          continue;
        }
        if(span>0){
          // Over the gully only the ends of the embankment spill down under the trestle.
          field[k]=max(h0,cess-span*1.6-max(0,d-3)/1.5);
          continue;
        }
        let h;
        if(d<=1.9)h=B;
        else if(d<=2.45)h=B-.35*(d-1.9)/.55;
        else if(d<=3)h=cess;
        else{
          const wob=farFbm(x*.19+7,z*.19-3,3)-.5,cut=smooth(-.2,1.2,h0-cess);
          const lo=cess-(d-3)/1.55+wob*.4*smooth(3,6,d);
          // A shallow ditch along the foot of each cutting, then its face.
          const hi=d<3.75?cess-.32*cut*sin(PI*(d-3)/.75):cess+(d-3.75)*slope+wob*(.5+2.4*rock)*smooth(3.75,7,d);
          h=clamp(h0,lo,hi);
          if(h0-h>1)cover(k,STONE,.35+.6*smooth(1,5,h0-h)*mix(.5,1,rock));
          if(d<3.8&&cut>.5)cover(k,MUD,.6);
        }
        field[k]=h;
        // Ballast: grey stone over the bed and shoulders, dulled with ash nearer the halt.
        if(d<2.7){
          cover(k,STONE,.92*(1-smooth(2.2,2.7,d)));
          cover(k,ASH,.22+.3*(1-smooth(20,60,abs(x-64))));
          uncover(k,MUD,.2);
        }
        // Snow lies along the shoulders and in the cess on either side, and thinly between
        // the rails, in streaks that lead off down the line.
        if(d<4.6){
          const lie=d<1.5?.42:smooth(1.4,2.2,d)*(1-smooth(3.7,4.6,d));
          const v=lie*smooth(.4,.6,farFbm(x*.09+(z>lz?31:0),d*.5,4));
          cover(k,FROST,v);uncover(k,ASH,1-.7*v);uncover(k,MUD,1-.7*v);
        }
      }
    }
  }

  // The ways worn across the yard and the platform, which snow does not lie on.
  const WAYS=[[40,-261,50,-270],[50,-270,49.87,-276],[50,-270,63.7,-274.3],[49.87,-276,57,-280.7],[42,-280.4,57,-280.7],[57,-280.7,96,-280.7]];
  // Snow scoured into streaks by the wind, coming and going over a few metres.
  function dusting(k,x,z,amount){
    let d=9;
    for(const w of WAYS)d=min(d,segmentDistance(x,z,...w));
    const v=amount*smooth(.41,.58,farFbm(x*.17+4,z*.31-7,4))*smooth(.35,1.7,d+farNoise(x*1.1,z*1.1)*.7);
    cover(k,FROST,v);uncover(k,ASH,1-.75*v);uncover(k,MUD,1-.6*v);
  }
  // The halt's yard where the path ends, and the water tower's pad by the line.
  function yard(){
    level(41,77,PB,-268.6,P-.05,8);
    each(36,82,PB-.2,-263,(k,x,z)=>{
      const d=hypot(max(0,41-x,x-77),max(0,z+268.6)),w=1-smooth(0,6,d);
      cover(k,ASH,.5*w);cover(k,MUD,.45*w*farNoise(x*.6+5,z*.6));
    });
    each(32,86,PB-.2,-255,(k,x,z)=>dusting(k,x,z,.9*smooth(32,38,x)*smooth(86,80,x)*smooth(-255,-261,z)));
    level(TOWER[0]-3.3,TOWER[0]+3.6,TOWER[1]-3.2,TOWER[1]+3.6,B0-.3,4.5);
    each(TOWER[0]-7,TOWER[0]+7,TOWER[1]-6,TOWER[1]+7,(k,x,z)=>{
      const w=1-smooth(3,7,hypot(x-TOWER[0],z-TOWER[1]));
      cover(k,ASH,.6*w);cover(k,MUD,.5*w);
    });
  }
  // The platform: its top hard against the stone face, with ramps down to the cess at each
  // end. Where the ground behind it lies lower, it falls away in an earth bank.
  const rampTop=x=>x<40?mix(B0-.35,P,clamp((x-34)/6)):x>94?mix(P,B0-.35,clamp((x-94)/6)):P;
  function terrace(){
    const field=far.height,x0=34,x1=100,z0=PE+.38;
    each(x0-8,x1+8,z0,PB+8,(k,x,z)=>{
      const cx=clamp(x,x0,x1),cz=clamp(z,z0,PB),d=hypot(x-cx,z-cz);
      if(d===0){
        field[k]=rampTop(x);
        cover(k,STONE,.55+.2*farNoise(x*.8,z*.8));
        cover(k,ASH,.42);
        uncover(k,MUD,.3);
        dusting(k,x,z,.85);
        // No frost under the canopy or the building.
        if(x>56.2&&x<70.8&&z>-281.8)uncover(k,FROST,.12);
        return;
      }
      // The bank: never lower than the platform's edge less three-quarters of a metre a
      // metre, so it can be climbed and shows no cliff.
      const bank=rampTop(cx)-.1-d*.75;
      if(bank>field[k]){field[k]=bank;cover(k,MUD,.35);cover(k,STONE,.25)}
    });
  }

  function shape(){
    gully();
    yard();
    formation();
    terrace();
    farClearings.push([...ARCH,6.7,6.7]);
    field.paint(...ARCH,5.6,'ash',.437);
  }

  // ---- Small builders.
  const T=tint;
  const vary=(c,a=.85,b=1.15)=>mul(c,rnd(a,b));
  // A model matrix that turns by a about the line through p along x.
  function aboutX(p,a){
    const c=cos(a),si=sin(a);
    return new Float32Array([1,0,0,0, 0,c,si,0, 0,-si,c,0, 0,p[1]-c*p[1]+si*p[2],p[2]-si*p[1]-c*p[2],1]);
  }
  // Builds into an actor's own stream, then goes back to the far side's tiles.
  function into(actor,fn){const saved=batch;batch=actor.stream;fn();batch=saved}
  // A flat disc facing nrm.
  function disc(o,nrm,r,col,m,k=12){
    const u=norm(cross(nrm,abs(nrm[1])<.9?Y:X)),v=cross(nrm,u);
    for(let i=0;i<k;i++){
      const a=i/k*TAU,b=(i+1)/k*TAU;
      V(o,nrm,.5,.5,col,m);
      V(add(o,add(mul(u,r*cos(a)),mul(v,r*sin(a)))),nrm,.5+cos(a)*.5,.5+sin(a)*.5,col,m);
      V(add(o,add(mul(u,r*cos(b)),mul(v,r*sin(b)))),nrm,.5+cos(b)*.5,.5+sin(b)*.5,col,m);
    }
  }
  // A round bar bent along an arc about o, in the plane of a and b.
  function arc(o,a,b,r,from,to,thick,col,m=IRON,steps=6){
    let last=null;
    for(let i=0;i<=steps;i++){
      const t=mix(from,to,i/steps),p=add(o,add(mul(a,r*cos(t)),mul(b,r*sin(t))));
      if(last)tube(last,p,thick,thick,col,m,4);
      last=p;
    }
  }
  // A pipe along the points, r thick, whose lengths share their joints so that a bend shows no
  // seam. It draws no numbers. side is any direction square to every length.
  function pipe(pts,r,side,col,m=IRON,K=9){
    let last=null,run=0;
    pts.forEach((p,i)=>{
      const d=norm(sub(pts[min(i+1,pts.length-1)],pts[max(i-1,0)])),y=cross(side,d),ring=[];
      for(let k=0;k<=K;k++){const a=k/K*TAU,n=add(mul(side,cos(a)),mul(y,sin(a)));ring.push([at(p,n,r),n])}
      if(last){
        const l=hypot(...sub(p,pts[i-1]));
        for(let k=0;k<K;k++){
          const q=[[last[k],0,k],[ring[k],l,k],[ring[k+1],l,k+1],[last[k],0,k],[ring[k+1],l,k+1],[last[k+1],0,k+1]];
          const [a,b,c]=q.map(o=>o[0][0]),turned=dot(cross(sub(b,a),sub(c,a)),last[k][1])<0;
          for(const j of turned?[0,2,1,3,5,4]:[0,1,2,3,4,5]){const [[o,n],u,v]=q[j];V(o,n,run+u,v/K*r*TAU,col,m)}
        }
        run+=l;
      }
      last=ring;
    });
  }
  // Timber and slate lie with the grain along their longest side, where the shared box would
  // always run it along x. Both draw the same two numbers.
  function box(x,y,z,a,b,c,col,m=WOOD,joined=0){
    const make=()=>{
      if(b>a&&b>=c)block([x,y,z],[0,b,0],[a,0,0],[0,0,c],col,m,joined);
      else if(c>a)block([x,y,z],[0,0,c],[a,0,0],[0,b,0],col,m,joined);
      else block([x,y,z],[a,0,0],[0,b,0],[0,0,c],col,m,joined);
    };
    if(m===PAINT)flaked(make);else make();
  }
  // A block bedded in something, without the underside nobody can see. u is its length and v
  // points up. It draws the same two numbers as block.
  function bedded(p,u,v,w,col,m=WOOD,ends=true,top=col){
    const a=mul(u,.5),b=mul(v,.5),c=mul(w,.5),s=rnd(0,8),t=rnd(0,8);
    const q=(i,j,k)=>add(p,add(mul(a,i),add(mul(b,j),mul(c,k)))),l=hypot(...u),h=hypot(...v),d=hypot(...w);
    const out=(n,to)=>norm(dot(n,to)<0?mul(n,-1):n);
    face(q(-1,1,-1),q(1,1,-1),q(1,1,1),q(-1,1,1),out(cross(u,w),v),top,m,l,d,s,t+3);
    for(const k of [-1,1])face(q(-1,-1,k),q(1,-1,k),q(1,1,k),q(-1,1,k),out(cross(u,v),mul(w,k)),col,m,l,h,s+(k<0?1:0),t);
    if(ends)for(const i of [-1,1])face(q(i,-1,-1),q(i,1,-1),q(i,1,1),q(i,-1,1),out(cross(v,w),mul(u,i)),mul(col,.83),m===WOOD?END_GRAIN:m,h,d,(s-4)*.035-h/2,(t-4)*.035-d/2);
  }
  // The head of a spike or a bolt, r across, standing l out along n: four faces to a point.
  function stud(p,n,r,l,col){
    const x=norm(cross(n,abs(n[1])<.9?Y:X)),y=cross(n,x),tip=at(p,n,l),q=k=>at(at(p,x,r*(k%3?1:-1)),y,r*(k<2?-1:1));
    for(let k=0;k<4;k++){
      const a=q(k),b=q((k+1)%4),m=norm(at(sub(lerp(a,b,.5),p),n,r));
      V(tip,m,0,0,col,IRON);
      for(const o of dot(cross(sub(a,tip),sub(b,tip)),m)<0?[b,a]:[a,b])V(o,m,r,r,col,IRON);
    }
  }
  // Old paint: chalky, streaked and flaking, where bare timber shows its grain. The flakes
  // are drawn out along the length of a board and kept small across it.
  const PAINT=PLASTER;
  function flaked(build){
    const saved=batch;
    batch={vertex:(p,n,u,v,c,m)=>saved.vertex(p,n,u*.42,v*2.3,c,m)};
    build();batch=saved;
  }
  // A four-cornered face with a colour of its own at every corner. The shadow under a lap or
  // a ledge is painted in this way, as nothing here casts one so fine.
  function toned(p,n,c,m,uv){
    const order=dot(cross(sub(p[1],p[0]),sub(p[2],p[0])),n)<0?[0,2,1,0,3,2]:[0,1,2,0,2,3];
    for(const i of order)V(p[i],n,uv[i][0],uv[i][1],c[i],m);
  }
  // ---- Snow. A smooth sheet over a grid of nu by nv, lying toward up: p(i, j) gives each point
  // and depth(i, j) how deep it lies there, 1 for a full cover and 0 for a bare rim. On open
  // ground (ground 1) it thins out into the earth's own colors and anywhere else into under,
  // the frosted timber or stone it lies on. What would be bare at every corner is left out.
  const BARE=[.07,.073,.08],SNOWY=T(0xb9c2cc,.74);
  // ice makes it a skin of ice of that color instead.
  function snowSheet(nu,nv,p,depth,{ground=0,under=BARE,up=Y,ice=null}={}){
    const at2=[],deep=[],nrm=[],at3=(i,j)=>i*(nv+1)+j;
    for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){at2.push(p(i,j));deep.push(clamp(depth(i,j)))}
    const q=(i,j)=>at2[at3(clamp(i,0,nu),clamp(j,0,nv))];
    for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){
      const n=norm(cross(sub(q(i+1,j),q(i-1,j)),sub(q(i,j+1),q(i,j-1))));
      nrm.push(dot(n,up)<0?mul(n,-1):hypot(...n)<.5?up:n);
    }
    const put=k=>{
      if(ice)V(at2[k],nrm[k],at2[k][0],at2[k][2],ice,ICE);
      else V(at2[k],nrm[k],deep[k],ground,under,SNOW);
    };
    const tri=(a,b,c)=>{
      if(max(deep[a],deep[b],deep[c])<.03)return;
      const w=cross(sub(at2[b],at2[a]),sub(at2[c],at2[a]));
      if(hypot(...w)<2e-4)return;
      put(a);
      if(dot(w,up)<0){put(c);put(b)}
      else{put(b);put(c)}
    };
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
      const a=at3(i,j),b=at3(i+1,j),c=b+1,d=a+1;
      tri(a,b,c);tri(a,c,d);
    }
  }
  // Runs build, which makes stones, with snow on whatever faces up where the wind has left it:
  // the triangles that carry any turn to snow and thin out into their own color. The rest get
  // the grain laid square on each face, where a lump would draw it out down its sides.
  // soft(p) may give the snow's own normal, rounder than the broken stone's under it.
  function powdered(build,soft=null){
    const saved=batch,tri=[];
    batch={vertex(p,n,u,v,c,m){
      tri.push([p,n,u,v,c,m]);
      if(tri.length<3)return;
      const across=add(tri[0][1],add(tri[1][1],tri[2][1])).map(abs),lean=across.indexOf(max(...across));
      const deep=tri.map(([p,n])=>smooth(.38,.8,(soft?soft(p):n)[1])*smooth(.2,.52,farFbm(p[0]*.7+p[1]*.4,p[2]*.9+3,2)));
      const snowed=max(...deep)>.12;
      tri.forEach(([p,n,,,c,m],i)=>snowed?saved.vertex(p,soft?norm(lerp(n,soft(p),.8)):n,deep[i],0,lerp(c,BARE,.35),SNOW)
        :saved.vertex(p,n,lean?p[0]:p[2],lean===1?p[2]:p[1],c,m));
      tri.length=0;
    }};
    build();batch=saved;
  }
  // Snow blown against something that runs from a to b, to the side n points to: deepest a
  // little way out, then a long tail that thins to nothing over the outer third. Its edge
  // wanders in and out by lobes and tongues, and both ends taper off along the ground.
  function drift(a,b,n,w,h){
    const len=hypot(b[0]-a[0],b[1]-a[1]),pitch=min(.42,w*.3),count=max(5,Math.ceil(len/pitch)),off=rnd(0,90);
    const across=[[0,.86,1],[.17,1,1],[.4,.68,1],[.62,.3,.86],[.82,.07,.4],[1,-.03,0]];
    const taper=min(2.2,len*.3);
    const rows=Array.from({length:count+1},(_,i)=>{
      const l=i/count*len,end=smooth(0,taper,min(l,len-l)),k=farFbm(l*.36+off,off,2)*1.33,lobe=farNoise(l*.95,off+9)-.5;
      return [end*(.75+.5*farNoise(l*.7,off+30)),w*(.28+.72*sqrt(end))*(.5+.75*k+.34*lobe)];
    });
    snowSheet(count,across.length-1,(i,j)=>{
      const l=i/count*len,[f,reach]=rows[i],[o,rise]=across[j];
      const x=mix(a[0],b[0],i/count)+n[0]*o*reach,z=mix(a[1],b[1],i/count)+n[1]*o*reach;
      return [x,farGround(x,z)+(rise>0?.012+h*rise*f*(.85+.3*farNoise(l*1.3,j*2.1+off)):-.015),z];
    },(i,j)=>i%count?across[j][2]*min(1,.35+1.5*rows[i][0])*(across[j][2]===1?1:.55+.8*farNoise(i*pitch*1.1+off,j*1.7)):0,{ground:1});
  }
  // Snow lying along the top of something narrow: p(t, s) is its upper surface t along and s
  // to one side, w the width covered and h the depth. It comes and goes with the wind.
  function snowcap(p,len,w,h,{pitch=.42,bare=.4}={}){
    const n=max(2,Math.ceil(len/pitch)),off=rnd(0,90);
    const lies=Array.from({length:n+1},(_,i)=>smooth(bare,bare+.2,farFbm(i/n*len*.8+off,off,3)+(i%n?0:-.12)));
    snowSheet(n,3,(i,j)=>{
      const t=i/n*len,k=lies[i],o=[-.5,-.24,.2,.5][j];
      return at(p(t,o*w*(.6+.4*k)*(1+.24*(farNoise(t*3.1,j*5+off)-.5))),Y,j%3?.004+h*k*(.7+.6*farNoise(t*2.3,j+off)):-.008);
    },(i,j)=>lies[i]*(j%3?1:.08));
  }
  // A railway wheel's tyre about an axle along Z: the tread of radius r on the rail and the
  // flange that keeps it there, on the side away from out.
  function tyre(c,r,out,col,K=18){
    const ring=[[r-.056,.062],[r,.06],[r,-.036],[r+.027,-.046],[r+.022,-.07],[r-.056,-.066]];
    const pt=(k,a)=>add(c,[ring[k][0]*cos(a),ring[k][0]*sin(a),out*ring[k][1]]);
    for(let i=0;i<K;i++)for(let k=0;k<ring.length;k++){
      const a=i/K*TAU,b=(i+1)/K*TAU,m=(a+b)/2,l=(k+1)%ring.length;
      const dr=ring[l][0]-ring[k][0],dz=ring[l][1]-ring[k][1],e=norm([-dz*cos(m),-dz*sin(m),out*dr]);
      face(pt(k,a),pt(k,b),pt(l,b),pt(l,a),e,k===1?mul(col,1.9):col,IRON,r*TAU/K,.1,i*r*TAU/K,k*.1);
    }
  }
  const icicle=(p,l,r)=>tube(p,add(p,[rnd(-.01,.01),-l,rnd(-.01,.01)]),r,0,T(0xb6cad8,.75),ICE,5);
  // A wire hung between two points, sagging by sag at its middle.
  function span(a,b,sag,r,col,steps=10){
    const pts=[];
    for(let i=0;i<=steps;i++){const t=i/steps;pts.push(add(lerp(a,b,t),[0,-4*sag*t*(1-t),0]))}
    wire(pts,r,col,IRON,3);
  }

  // A vanished colliery line passed high over the path. Its last
  // standing span carries a solitary coal tub on two severed rails.
  // Use the walked centreline to place the vault and its side walls.
  function colliery(){
    const [x,z]=ARCH,y=farGround(x,z),a=farTracks.halt[13],b=farTracks.halt[15];
    const n=norm([a[0]-b[0],0,a[1]-b[1]]),u=cross(Y,n);
    const p=(s,h,d=0)=>at(at([x,y+h,z],u,s),n,d);
    const masonry=T(0x61554e),rust=T(0x693d2b),ash=T(0x393338),coping=T(0x86786d);
    const iron=T(0x282327),coal=T(0x191719),oak=T(0x48372f),frost=T(0x96969a);
    const boxAt=(s,h,d,w,v,t,c,m=ROCK)=>block(p(s,h,d),mul(u,w),mul(Y,v),mul(n,t),c,m);
    const wall=(s0,s1,d,thickness)=>{
      const q=p(s0,0,d),r=p(s1,0,d);
      farWall(q[0],q[2],r[0],r[2],thickness,y-1,y+4.7);
    };
    const spring=1.73,r=2.013,R=2.511,depth=1.062,cap=4.511;
    // Each wedge has its own radial joints and soffit. The backing
    // stone rises to a common line underneath the coping course.
    const count=21,ring=(i,r)=>[r*cos(PI*i/count),spring+r*sin(PI*i/count)];
    const slab=(points,d,col)=>{
      for(const side of [-1,1]){
        const [a,b,c,e]=points.map(([s,h])=>p(s,h,side*d));
        face(a,b,c,e,mul(n,side),col,ROCK,hypot(...sub(b,a)),hypot(...sub(e,a)));
      }
      for(let i=0;i<4;i++){
        const [s,h]=points[i],[t,k]=points[(i+1)%4];
        const normal=norm(at(mul(u,h-k),Y,t-s));
        face(p(s,h,d),p(t,k,d),p(t,k,-d),p(s,h,-d),normal,mul(col,.79),ROCK,hypot(s-t,h-k),2*d);
      }
    };
    for(let i=0;i<count;i++){
      const key=i===(count-1)/2;
      const a=ring(i,R),b=ring(i+1,R);
      slab([a,b,[b[0],cap],[a[0],cap]],depth,vary(masonry,.62,.82));
      const radius=key?r-.172:r+rnd(-.011,.011);
      slab([ring(i,radius),ring(i+1,radius),b,a],key?depth+.152:depth+rnd(.033,.081),
        key?coping:vary(masonry,.876,1.25));
      if(i%3===0){
        const [s,h]=ring(i+.41,radius);
        for(let j=0;j<4;j++)icicle(p(s-.039*j,h+.083,1.048),rnd(.16,.471),rnd(.014,.032));
      }
    }
    const outer=3.69;
    for(const side of [-1,1]){
      const pier=(lo,hi,h,l,d,col)=>boxAt((lo+hi)/2*side,h+l/2,0,hi-lo,l,d,col);
      pier(r-.16,outer+.23,-1,1.238,2.638,ash);
      for(let j=0;j<5;j++){
        const h=.224+j*.258;
        const joint=mix(r,outer,j%2?.39:.642);
        // Open joints, with dark mortar set back in them.
        for(const [lo,hi] of [[r,joint],[joint,outer]])pier(lo+.006,hi-.006,h+.006,.246,rnd(2.216,2.307),vary(masonry,.75,1.3));
      }
      aside(farSeed('rail/mortar'+side),()=>pier(r+.024,outer-.024,.2,1.33,2.15,mul(ash,.35)));
      pier(r-.092,outer+.068,1.514,.216,2.491,coping);
      // Cut the spandrel back to the broken arch. Follow its actual
      // wedge joints up to the break or the outside of the pier.
      const teeth=side<0?4:7,q=(i,t)=>[side*(outer+r-t*cos(i*.142)),spring+t*sin(i*.142)];
      let [edge,level]=q(0,R);
      for(let j=0;j<9;j++){
        const thick=rnd(2.133,2.193),col=vary(masonry,.69,.98);
        if(j<teeth&&abs(edge)<outer){
          let [next,top]=q(j+1,R);
          if(abs(next)>outer){
            top=mix(level,top,(side*outer-edge)/(next-edge));
            next=side*outer;
          }
          const points=[[side*R,level],[side*R,top],[next,top],[edge,level]];
          if(side<0)points.reverse();
          slab(points,thick/2,col);
          skip(2); // UV draws of the original square course.
          edge=next;level=top;
        }else{
          const h=(cap-level)/(9-j);
          pier(R,outer,level,h,thick,col);
          level+=h;
        }
      }
      for(let j=0;j<teeth;j++){
        const points=[q(j,r),q(j+1,r),q(j+1,R),q(j,R)];
        if(side>0)points.reverse();
        slab(points,depth+.043,vary(masonry));
      }
      wall(side*2.43,side*3.201,0,2.36);
      for(const sd of [-1,1]){
        const s=side*3.098;
        // Projecting buttresses with sloping aprons on each face.
        boxAt(s,.033,sd*1.317,.887,.76,1.115,ash);
        for(let j=0;j<8;j++){
          const d=.971-j*.072;
          boxAt(s,.598+j*.389,sd*(1+d*.5),.768,.389,d,vary(masonry));
        }
        boxAt(s,3.579,sd*1.226,.883,.17,.604,coping);
        boxAt(s,4.046,sd*1.179,.693,.791,.447,ash);
        const base=p(s,0,sd*1.324);
        farPillar(base[0],base[2],.48);
        for(let j=0;j<6;j++){
          const q=p(side*rnd(3.831,5.405),0,sd*rnd(.17,1.853)),h=rnd(.12,.418);
          q[1]=farGround(q[0],q[2]);
          powdered(()=>lump(q,[h*1.371,h,h*.93],vary(masonry),ROCK,6,3,.207));
          if(h>.31)farPillar(q[0],q[2],h,q[1]-.38,q[1]+h);
        }
        // Iron tie plates and the four radial lugs on each anchor.
        const bolt=p(s,4.053,sd*1.406),normal=mul(n,sd);
        for(let j=0;j<3;j++){
          const v=at(mul(u,.258*cos(j*PI/3)),Y,.258*sin(j*PI/3));
          beam(sub(bolt,v),add(bolt,v),.043,.058,iron,IRON,n);
        }
        tube(bolt,at(bolt,normal,.089),.096,.064,iron,IRON,6,true);
        // The ashlar steps catch narrow ridges of wind-blown snow.
        aside(farSeed('rail/abutment/'+side+'/'+sd),()=>{
          for(const [lo,h,d,w] of [[1.882,.238,1.24,.146],[1.955,1.73,1.182,.113],[2.683,3.664,1.464,.112]])
            snowcap((t,k)=>p(side*(lo+t),h,sd*(d+k)),(h>3?3.513:2.63)-lo,w,.038,{pitch:.19,bare:.23});
        });
      }
    }
    // Crossed hammer and pick on the keystone facing the path.
    aside(farSeed('rail/keystone'),()=>{
      const boss=p(0,3.904,depth+.149),bronze=T(0xbc8d53);
      tube(boss,at(boss,n,.029),.15,.148,T(0x7f6248),IRON,12);
      tube(at(boss,n,.029),at(boss,n,.04),.148,.13,bronze,BRASS,12);
      disc(at(boss,n,.04),n,.13,iron,IRON);
      const q=(s,h,d)=>at(at(at(boss,u,s),Y,h),n,d);
      for(const side of [-1,1]){
        const d=.043+.003*side;
        beam(q(-.078*side,-.086,d),q(.067*side,.075,d),.014,.017,bronze,BRASS,n);
      }
      beam(q(-.096,.041,.044),q(-.034,.098,.044),.019,.03,bronze,BRASS,n);
      for(const side of [-1,1])
        tube(q(.056,.068,.048),q(.056+.043*side,.068-.043*side,.048),.018,0,bronze,BRASS,5);
    });
    // The light hangs in the vault, clear of walking height.
    const hook=p(0,spring+r-.162,.244);
    tube(at(hook,Y,.042),at(hook,Y,-.502),.018,.014,iron,IRON,5);
    const lamp=at(hook,Y,-.705);
    lathe(lamp,[[0,-.191],[.135,-.152],[.102,-.126]],7,iron);
    tube(at(lamp,Y,-.134),at(lamp,Y,.131),.09,.118,T(0xffb269,1.345),LAMP,7);
    lathe(lamp,[[.177,.122],[.169,.153],[.044,.224],[0,.246]],8,iron);
    lathe(lamp,[[.023,.202],[.064,.224],[.047,.25],[.047,.275],[.012,.294]],8,agedGold,BRASS);
    lathe(hook,[[.012,-.113],[.044,-.085],[.047,-.044],[.099,-.031],[.099,.014]],8,iron);
    for(let j=0;j<4;j++){
      const v=dir(j*PI/2);
      tube(at(at(lamp,Y,-.152),v,.115),at(at(lamp,Y,.164),v,.133),.011,.011,iron,IRON,4);
    }
    farLight(lamp,[4.88,2.15,.879],9);
    for(let i=-5;i<=5;i++)boxAt(i*.702,cap+.101,0,.699,.208,2.586,vary(coping,.761,1.07));
    for(let j=-6;j<=6;j++)boxAt(j*.571,cap+.271,0,.191,.154,1.66,vary(oak),WOOD);
    for(const side of [-1,1]){
      const d=side*.477,end=side===1?4.881:4.325;
      boxAt((end-4.098)/2,cap+.397,d,end+4.098,.126,.077,rust,IRON);
      boxAt((end-4.098)/2,cap+.464,d,end+4.098,.044,.096,iron,IRON);
      // Fallen end of a railing. Snow along the sheltered edge.
      let previous;
      for(let j=0;j<6;j++){
        const a=j*1.326-3.316,lean=j===0||j===5?rnd(-.881,.765):0;
        const foot=p(a,cap+.185,1.051*side),top=p(a+lean,cap+1.17-.527*abs(lean),1.051*side);
        const peg=lerp(top,foot,.169);
        tube(foot,top,.029,.022,iron,IRON,5,true);
        if(previous&&j!==3){
          tube(previous.top,top,.031,.031,iron,IRON,5,true);
          span(previous.peg,peg,.321,.01,rust,6);
        }
        previous={top,peg};
        if(side>0)skip(4);
      }
    }
    aside(farSeed('rail/arch snow'),()=>{
      // Snow the length of the coping on both sides of the sleepers, and ice below its lip.
      for(const side of [-1,1]){
        for(const [d,w,h] of [[1.1,.36,.09],[.62,.3,.05]])
          snowcap((t,s)=>p(t-3.8,cap+.206,side*d+s),7.6,w,h,{pitch:.4,bare:side*d===1.1?.24:.36});
        for(let i=0;i<22;i++){
          const s=rnd(-3.8,3.8),l=rnd(.1,.62)*(.35+farNoise(s*1.4,side*3));
          icicle(p(s,cap,side*1.27),l,rnd(.009,.026));
        }
      }
      snowcap((t,s)=>p(.056+t,cap+1.86,s-.2),1.6,.7,.07,{pitch:.3,bare:.2});
    });
    // The iron tub widens at the lip. Axles and flanges straddle the
    // rails and the ends of its braces are riveted into the top band.
    const centre=.856,wheel=cap+.71;
    for(const side of [-1,1]){
      const a=centre+.539*side;
      tube(p(a,wheel,-.649),p(a,wheel,.649),.053,.053,iron,IRON,6,true);
      for(const face of [-1,1]){
        tube(p(a,wheel,.407*face),p(a,wheel,.552*face),.224,.224,iron,IRON,12,true);
        tube(p(a,wheel,.548*face),p(a,wheel,.597*face),.127,.091,rust,IRON,8,true);
      }
    }
    boxAt(centre,wheel+.137,0,1.689,.148,1.209,iron,IRON);
    for(const side of [-1,1]){
      block(p(centre,wheel+.63,.663*side),mul(u,1.726),at(mul(Y,.891),n,.138*side),mul(n,.056),rust,IRON);
      boxAt(centre+side*.84,wheel+.644,0,.074,.891,1.309,iron,IRON);
      for(const h of [.252,1.069])boxAt(centre,wheel+h,side*(h<1?.621:.744),1.836,.071,.069,iron,IRON);
      for(const a of [-.773,0,.773]){
        const A=p(centre+a,wheel+.238,side*.629),B=p(centre+a,wheel+1.063,side*.751);
        beam(A,B,.056,.073,iron,IRON,n);
        for(const point of [A,B])tube(point,at(point,n,side*.066),.031,.019,frost,IRON,6,true);
      }
    }
    boxAt(centre,wheel+.994,0,1.644,.124,1.38,coal,CHAR);
    for(let j=0;j<32;j++){
      const a=rnd(-.662,.662),b=rnd(-.492,.492);
      lump(p(centre+a,wheel+1.074,b),[.187,.148,.184],vary(coal,.42,2.4),CHAR,5,2,.23);
    }
  }

  // ---- The track: bullhead rails keyed into cast chairs on sleepers, in twelve-metre
  // lengths with their joints. Four variants, one with a sleeper rotted through and one with
  // two sunk in the ballast.
  // Half the section of a rail about its middle line, from the running surface down: how far
  // out, and how high above the ballast. The bright strip along the top is where wheels ran.
  const RAIL=[[.024,.2165],[.035,.208],[.035,.184],[.0085,.166],[.0085,.112],[.031,.097],[.031,.077],[.022,.07]];
  const BRIGHT=T(0x8d8b8b,1.15);
  // A length of rail between two points that lie on its middle line at the ballast's level.
  function railLength(a,b,rail,head,ends=false){
    const u=norm(sub(b,a)),r=norm(cross(u,Y)),len=hypot(...sub(b,a)),s0=rnd(0,9);
    const pt=(o,k,s)=>at(at(o,r,s*RAIL[k][0]),Y,RAIL[k][1]);
    face(pt(a,0,-1),pt(b,0,-1),pt(b,0,1),pt(a,0,1),Y,BRIGHT,IRON,len,.05,s0,0);
    for(const s of [-1,1])for(let k=1;k<RAIL.length;k++){
      const dy=RAIL[k-1][1]-RAIL[k][1],dz=RAIL[k][0]-RAIL[k-1][0],n=norm(add(mul(r,s*dy),mul(Y,dz)));
      const c=k===1?head:k===2?mul(head,.8):k===3?mul(rail,.5):k===4?rail:mul(rail,.8);
      face(pt(a,k-1,s),pt(b,k-1,s),pt(b,k,s),pt(a,k,s),n,c,IRON,len,hypot(dy,dz),s0+s,RAIL[k][1]);
    }
    if(ends)for(const [o,d] of [[a,-1],[b,1]])for(let k=1;k<RAIL.length;k++)
      face(pt(o,k-1,-1),pt(o,k-1,1),pt(o,k,1),pt(o,k,-1),mul(u,d),mul(rail,.8),IRON,.06,.03,s0,k);
  }
  // A cast chair spiked to the sleeper at [x, z], its two jaws gripping the rail and an oak
  // key driven in on the outer side. seat is the top of the sleeper there, and heights are
  // from the ballast's level, y. The spikes are left out on the trestle, the only place that
  // gives one.
  function chair(x,z,side,seat,iron,key,y=0){
    const base=y+.07,neck=y+.166,sole=y+seat-.004,flat=(a,b,c,d,n,col)=>face(a,b,c,d,n,col,IRON,.2,.1,x,z);
    const l=x-.095,r=x+.095,i=z-.19,o=z+.19;
    flat([l,base,i],[r,base,i],[r,base,o],[l,base,o],Y,iron);
    for(const s of [-1,1]){
      flat([l,base,z+s*.19],[r,base,z+s*.19],[r,sole,z+s*.2],[l,sole,z+s*.2],[0,0,s],mul(iron,.8));
      flat([x+s*.095,base,i],[x+s*.095,base,o],[x+s*.095,sole,o],[x+s*.095,sole,i],[s,0,0],mul(iron,.8));
      // The jaw: a rib leaning in to the web, thicker at its foot.
      const w=.05,q=(dx,h,d)=>[x+dx*w,h,z+s*d],near=s===side?.052:.011;
      flat(q(-1,neck,near+.022),q(1,neck,near+.022),q(1,base,.15),q(-1,base,.15),norm([0,.8,s]),mul(iron,1.15));
      flat(q(-1,neck,near),q(1,neck,near),q(1,neck,near+.022),q(-1,neck,near+.022),Y,mul(iron,1.3));
      for(const d of [-1,1])flat(q(d,neck,near),q(d,neck,near+.022),q(d,base,.15),q(d,base,near),[d,0,0],mul(iron,.7));
      if(!y)stud([x-s*.066,base,z+s*.158],Y,.018,.018,mul(iron,1.6));
    }
    if(key){
      const c=[x+key*.02,y+.137,z+side*.0385],oak=mul(T(0x6a4f35),.8+.4*farHash(floor(x*90),floor(z*7)));
      bedded(c,[.2,0,0],[0,.052,0],[0,0,.026],oak);
    }
  }
  // The same chair from a few steps off: its two jaws, each with one rib to give it a side from
  // either way along the line, and the end of the key.
  function farChair(x,z,side,sole,iron){
    for(const s of [-1,1]){
      const p=(dx,h,d)=>[x+dx,h,z+s*d],lit=mul(iron,1.15),dim=mul(iron,.75);
      face(p(-.07,.16,.03),p(.07,.16,.03),p(.09,sole,.19),p(-.09,sole,.19),norm([0,1.1,s]),lit,IRON,.2,.2,x,z);
      face(p(0,.16,.012),p(0,.16,.03),p(0,sole,.19),p(0,sole,.012),norm([.4,.3,s]),dim,IRON,.1,.2,x,z);
    }
    face([x-.1,.118,z+side*.05],[x+.1,.118,z+side*.05],[x+.1,.16,z+side*.044],[x-.1,.16,z+side*.044],[0,0,side],T(0x5f4630),WOOD,.2,.05,x,z);
  }
  function trackKit(variant){
    const key=farSeed('rail/track/'+variant);
    let shape;
    const make=()=>{
      const sleepers=[];
      for(let i=0;i<20;i++){
        const x=i===0?-5.79:i===19?5.79:-5.7+i*.6;
        const weathered=rnd()<.35;
        sleepers.push({x:x+rnd(-.04,.04),yaw:rnd(-.025,.025),dy:rnd(-.02,.008)-SUNK,len:rnd(2.55,2.66),off:rnd(-.06,.06),
          tone:weathered?vary(T(0x5a5248),.8,1.1):vary(T(0x33281f),.75,1.15),split:rnd()<.4,
          broken:variant===2&&i===8,sunk:variant===3&&(i===4||i===5)});
      }
      const weeds=[];
      for(let i=0;i<(variant?6:3);i++)weeds.push([rnd(-5.5,5.5),pick([-1.15,0,1.15,1.6])+rnd(-.2,.2)]);
      return {sleepers,weeds,rust:rnd(.85,1.15)};
    };
    // The switch timbers use the same sleeper positions as the mesh.
    aside(key,()=>{shape=make()});
    const build=lod=>aside(key+7,()=>{
      const {sleepers,weeds,rust}=shape,iron=T(0x2b2624),rail=mul(T(0x57392a),rust),head=mul(T(0x6e564a),rust);
      for(const sl of sleepers){
        const y=sl.dy-(sl.sunk?.06:0),c=[sl.x,y-.005,sl.off];
        if(sl.broken){
          // A rotten sleeper, broken through the middle and sagging.
          bedded(add(c,[0,-.02,-.68]),[0,-.04,sl.len/2-.1],[0,.13,0],[.25,0,0],sl.tone);
          bedded(add(c,[0,-.03,.68]),[0,.05,sl.len/2-.1],[0,.13,0],[.25,0,0],mul(sl.tone,.85));
          continue;
        }
        bedded(c,[sin(sl.yaw)*sl.len,0,cos(sl.yaw)*sl.len],[0,.13,0],[.25,0,-sin(sl.yaw)*.25],sl.tone,WOOD,lod<2);
        // Check splits along the grain, opening toward the ends.
        if(lod===0&&sl.split){
          const along=dir(PI/2-sl.yaw),wide=cross(Y,along),s=rnd()<.5?-1:1;
          for(const [o,l] of [[rnd(-.08,-.02),rnd(.5,.8)],[rnd(.02,.08),rnd(.2,.5)]]){
            const end=at([sl.x+o,y+.0632,sl.off],along,s*(sl.len/2-.006)),w=rnd(.004,.008);
            face(at(end,wide,-w),at(end,wide,w),at(at(end,along,-s*l),wide,.001),at(at(end,along,-s*l),wide,-.001),Y,mul(sl.tone,.22),WOOD,.01,l,o,l);
          }
        }
      }
      for(const side of [-1,1]){
        const z=side*RAIL_Z;
        if(lod===2){
          // Keep the bright running strip continuous into the distance.
          // Only the section beneath it becomes a plain slab.
          const [r,y]=RAIL[0],foot=RAIL[RAIL.length-1][1];
          bedded([0,(y+foot)/2,z],[11.99,0,0],[0,y-foot,0],[0,0,2*r],rail,IRON,false,BRIGHT);
          continue;
        }
        railLength([-5.995,0,z],[5.995,0,z],rail,head);
        if(lod===1){
          for(const sl of sleepers)if(!sl.broken&&!sl.sunk)farChair(sl.x+Math.tan(sl.yaw)*(z-sl.off),z,side,sl.dy+.055,iron);
          continue;
        }
        // Fishplates and bolts at both joints, on both sides of the web.
        for(const end of [-1,1])for(const s of [-1,1]){
          const l=end*5.69,r=end*5.99,a=.114,b=.164,o=z+s*.026,web=z+s*.0085;
          face([l,a,o],[r,a,o],[r,b,o],[l,b,o],[0,0,s],iron,IRON,.3,.05);
          face([l,b,o],[r,b,o],[r,b,web],[l,b,web],Y,mul(iron,1.3),IRON,.3,.02);
          face([l,a,o],[l,b,o],[l,b,web],[l,a,web],[-end,0,0],iron,IRON,.05,.02);
          for(const d of [.07,.21])stud([end*(6-d),.139,o],[0,0,s],.015,.014,mul(iron,1.5));
        }
        for(const sl of sleepers){
          if(sl.broken)continue;
          // Leave the sunken ties visibly failed, their chairs hanging from the rail.
          chair(sl.x+Math.tan(sl.yaw)*(z-sl.off),z,side,sl.sunk?.045:sl.dy+.058,iron,rnd()<.92?rnd(-1,1):0);
        }
      }
      if(lod===0)for(const [x,z] of weeds)for(let i=0;i<6;i++){
        const a=rnd(0,TAU),l=rnd(.14,.34);
        tube([x,0,z],[x+cos(a)*l*.4,l,z+sin(a)*l*.4],.006,0,T(0x7d7359),GRASS,3);
      }
      // The nearest lengths have the ballast's own skin, or its stones, over all of them.
      if(lod)ballastBed(6,5,.006,variant*23);
    });
    return {kit:farKit([[build,12],[build,36],[build,Infinity]]),sleepers:shape.sleepers};
  }
  const BALLAST=T(0x5a5650,.62),CHIP=T(0x7a766e),CINDER=T(0x403b37);
  // What shows of the ballast between its larger stones and beyond the last of them: a skin over
  // the formation in their color, from -half to half along the line, y above it.
  function ballastBed(half,cols,y,off){
    const rows=[[-2.12,-.17],[-1.85,y],[1.85,y],[2.12,-.17]];
    const pt=(i,j)=>[mix(-half,half,i/cols),rows[j][1],rows[j][0]+(i%cols&&j%3===0?(farHash(i*7+off,j*13)-.5)*.22:0)];
    for(let i=0;i<cols;i++)for(let j=0;j<3;j++){
      const [a,b,c,d]=[pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j)];
      face(a,b,c,d,norm([0,1,j-1]),mul(BALLAST,.85+.3*farHash(i*3+off,j*5+1)),ROCK,b[2]-a[2],d[0]-a[0],a[2],a[0]+off);
    }
  }
  // One stone of the ballast at p, r across: the worn corner that shows, one broad broken face
  // and two steep ones, dark where it goes down among its neighbours. Fine snow has sifted in.
  function chip([x,y,z],r,high,snow){
    const a=rnd(0,TAU),u=rnd(0,9),v=rnd(0,9);
    const base=mul(lerp(CHIP,CINDER,rnd()*rnd()),rnd(.6,1.45));
    high*=rnd(.45,.95);
    const tip=rnd(0,TAU),far=r*rnd(.2,.75),top=[x+far*cos(tip),y+high*.52,z+far*sin(tip)],ring=[];
    for(let i=0;i<3;i++){
      const f=a+(i+rnd(-.28,.28))*TAU/3,w=r*rnd(.95,1.45);
      ring.push([x+w*cos(f),y-high*rnd(.35,.6),z+w*sin(f)]);
    }
    for(let i=0;i<3;i++){
      const q=ring[i],p=ring[(i+1)%3],n=norm(cross(sub(p,top),sub(q,top)));
      const c=lerp(mul(base,rnd(.8,1.2)),SNOWY,snow*smooth(.4,.8,n[1])*.85);
      for(const [o,k] of [[top,1],[p,.36],[q,.36]])V(o,n,u+(o[0]-x)*1.5,v+(o[2]-z)*1.5,mul(c,k),ROCK);
    }
  }
  // The ballast: broken stone packed between the sleepers and heaped over their ends, in
  // patches of three metres that fit the gaps from either end. Past the first few steps the
  // stones are fewer, larger and a little taller. Past the last of them the track's own bed
  // goes on alone.
  const PATCH=3;
  function ballastKit(){
    const half=PATCH/2;
    // wide spreads the heap over fewer stones, size times as large.
    const build=(wide,size)=>aside(farSeed('rail/ballast/0'),()=>{
      const patch=(x0,x1,z0,z1,pitch,lift)=>{
        const nx=max(1,Math.round((x1-x0)/pitch/wide)),nz=max(1,Math.round((z1-z0)/pitch/wide));
        for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
          const x=mix(x0,x1,(i+.5+rnd(-.3,.3))/nx),z=mix(z0,z1,(j+.5+rnd(-.3,.3))/nz),r=pitch*rnd(.6,.85);
          // The snow is the same at both ends, so that none shows where one patch meets the next.
          const drifted=mix(farFbm(x*.62,z*.9,3),farFbm(3.3,abs(z)*1.7,2)*1.1,smooth(.5,1.4,abs(x)));
          chip([x,lift+rnd(-.012,.016)-max(0,abs(z)-1.86)*.64,z],r*size,r*min(size,1.42),smooth(.46,.66,drifted+(abs(z)>1.5?.05:0)));
        }
      };
      for(let k=-3;k<3;k++)patch(max(-half,k*.6+.12),min(half,k*.6+.48),-1.36,1.36,.12,.02);
      for(const s of [-1,1]){
        patch(-half,half,min(s*1.36,s*1.86),max(s*1.36,s*1.86),.133,.024);
        patch(-half,half,min(s*1.86,s*2.36),max(s*1.86,s*2.36),.166,.018);
      }
      // Loose stones, thrown up on the sleepers and rolled down the shoulder.
      if(wide<1.5)for(let i=0;i<10;i++){
        const z=i<4?rnd(-1.2,1.2):(rnd()<.5?-1:1)*rnd(1.35,2.3),r=rnd(.026,.06);
        lump([rnd(-half,half),.045-max(0,abs(z)-1.86)*.64,z],[r*rnd(.8,1.3),r*.7,r],vary(CHIP,.6,1.35),ROCK,5,2,.24);
      }
      if(wide>2)ballastBed(half,2,.011,0);
    });
    return farKit([[()=>build(1.17,1.08),6],[()=>build(1.7,1.55),9],[()=>build(5.1,2.5),34]],{shadow:false});
  }
  // Lays track along the main line from x0 to x1, in lengths as near twelve metres as fit,
  // and four patches of ballast to each, turned end for end as it comes.
  function lay(kits,ballast,x0,x1,zAt=lineZ){
    const count=max(1,Math.round((x1-x0)/12)),L=(x1-x0)/count;
    for(let k=0;k<count;k++){
      const xa=x0+k*L,xb=xa+L,za=zAt(xa),zb=zAt(xb),ya=bed(xa),yb=bed(xb);
      const h=hypot(xb-xa,zb-za),l=hypot(h,yb-ya),slope=atan2(yb-ya,h),turn=atan2(zb-za,xb-xa),scale=[l/12,1,1];
      const {kit}=kits[((floor(xa*7.31+1000)%kits.length)+kits.length)%kits.length];
      farPlace(kit,(xa+xb)/2,(za+zb)/2,{y:(ya+yb)/2,turn,lean:[slope,0],scale});
      for(let i=0;i<12/PATCH;i++){
        const t=(i+.5)*PATCH/12,back=farHash(floor(xa*3.7),i)<.5;
        farPlace(ballast,mix(xa,xb,t),mix(za,zb,t),
          {y:mix(ya,yb,t),turn:turn+(back?PI:0),lean:[back?-slope:slope,0],scale});
      }
    }
  }

  // ---- The tunnels: a masonry headwall with its arch, wing walls stepped back along the
  // cutting, a short sooted vault going dark, and the slip of rock across the rails.
  function tunnel(xf,dir){
    const lz=lineZ(xf),cess=bed(xf)-.35,stone=T(0x5c584f),dark=T(0x16151a);
    const R=2.35,spring=3.3,crown=spring+R;
    const deep=x=>xf+dir*x;
    // Headwall: stop each course inside the arch ring. Centre tests
    // alone let the corners of large stones project into the opening.
    for(let y=0;y<9.2;){
      const h=rnd(.38,.5),half=3.6+(y+h)/2.6;
      const top=min(y+h,9.2),gap=sqrt(max(0,(R+.042)**2-max(0,y-spring)**2));
      aside(seed,()=>{
        for(const side of [-1,1])
          block([deep(-.613),cess+(top+y)/2,lz+side*(half+gap)/2],[0,0,half-gap],[0,top-y,0],[.29,0,0],mul(stone,.34),ROCK);
      });
      for(let z=-half;z<half;){
        const w=min(half-z,rnd(.55,1.15)),mid=z+w/2;
        const open=abs(mid)<R+.02&&y<spring+sqrt(max(0,(R+.02)**2-mid*mid));
        const a=mid<0||!gap?z:max(z,gap),b=mid<0&&gap?min(z+w,-gap):z+w;
        if(b-a>.031&&top-y>.029)aside(seed,()=>{
          const soot=.55+.45*max(smooth(R-.25,R+1.4,abs(mid)),smooth(crown+.43,crown+2.89,y));
          const x=deep(-.15+rnd(-.02,.02)),col=mul(vary(stone,.6,1.15),soot);
          // Whole stones at the two ends of a course. Between them only the faces show.
          if(a<=-half||b>=half)block([x,cess+(y+top)/2,lz+(a+b)/2],[0,0,b-a-.02],[0,top-y-.02,0],[1.3,0,0],col,ROCK);
          else{
            const f=x-dir*.65,p=(h,z)=>[f,cess+h,lz+z];
            face(p(y+.01,a+.01),p(y+.01,b-.01),p(top-.01,b-.01),p(top-.01,a+.01),[-dir,0,0],col,ROCK,b-a,top-y,rnd(0,8),rnd(0,8));
          }
        });
        if(!open)skip(4);
        z+=w;
      }
      y+=h;
    }
    // Wedge-shaped voussoirs close the vault down to two imposts.
    // Their front faces share a continuous mortar bed behind the joints.
    const K=17;
    for(let i=0;i<K;i++){
      const a=PI*i/K,b=PI*(i+1)/K,m=(a+b)/2,key=i===8;
      const point=(angle,r,d)=>[deep(d),cess+spring+sin(angle)*r,lz+cos(angle)*r];
      const col=vary(T(0x9a958a),.8,1.08),u=rnd(0,8),v=rnd(0,8);
      const r=R+(key?.732:.565),d=key?-1.047:-.954,front=[-dir,0,0];
      const A=point(a+.003,R,d),B=point(b-.003,R,d),C=point(b-.003,r,d),D=point(a+.003,r,d);
      const radial=[0,sin(m),cos(m)];
      face(point(a,R,-.757),point(b,R,-.757),point(b,R+.543,-.757),point(a,R+.543,-.757),front,mul(stone,.38),ROCK,.48,.54,u,v);
      face(A,B,C,D,front,col,SLATE,.48,r-R,u,v);
      face(A,B,point(b-.003,R,0),point(a+.003,R,0),mul(radial,-1),mul(col,.62),SLATE,.48,-d,u,v);
      face(D,C,point(b-.003,r,-.73),point(a+.003,r,-.73),radial,col,SLATE,.48,.25,u,v);
      for(const [p,q,t,s] of [[A,D,a+.003,-1],[B,C,b-.003,1]])
        face(p,q,point(t,r,-.757),point(t,R,-.757),[0,s*cos(t),-s*sin(t)],mul(col,.74),SLATE,r-R,.197,u,v);
      // The projecting upper stones hold a little snow. Follow
      // the slope and depth of each one, including the keystone.
      if(radial[1]>.69)aside(farSeed('rail/portal frost/'+dir+'/'+i),()=>{
        const length=hypot(...sub(D,C)),width=key?.198:.115;
        snowcap((t,s)=>at(lerp(D,C,t/length),X,dir*(.056+width*.25+s)),length,width,.053,{pitch:.283,bare:.244});
      });
    }
    aside(farSeed('rail/portal'),()=>{
      for(const side of [-1,1]){
        const z=lz+side*(R+.278);
        box(deep(-.445),cess+spring/2,z,.89,spring,.556,mul(stone,.53),ROCK);
        for(let k=0;k<7;k++)box(deep(-.507),cess+.22+.44*k,z,.873,.431,.56,vary(stone,1.1,1.6),ROCK);
        box(deep(-.464),cess+spring-.113,z,1.089,.228,.72,mul(stone,1.9),SLATE);
      }
    });
    for(let z=-7.2;z<7.2;z+=1.2)block([deep(-.25),cess+9.32,lz+z+.6],[0,0,1.18],[0,.24,0],[1.6,0,0],vary(T(0x6f6b63),.8,1.1),SLATE);
    // The vault: rough lining to the springing, then the arch, sooted black, a few metres in.
    for(let sg=0;sg<3;sg++){
      const x0=deep(sg*1.15),x1=deep((sg+1)*1.15);
      for(const side of [-1,1])face([x0,cess-.2,lz+side*R],[x1,cess-.2,lz+side*R],[x1,cess+spring,lz+side*R],[x0,cess+spring,lz+side*R],[0,0,-side],mul(dark,rnd(1.2,1.8)),ROCK,1.15,spring);
      aside(seed,()=>{
        for(let i=0;i<K;i++){
          const a=PI*i/K,b=PI*(i+1)/K;
          const ya=spring+sin(a)*R,za=cos(a)*R,yb=spring+sin(b)*R,zb=cos(b)*R;
          face([x0,cess+ya,lz+za],[x1,cess+ya,lz+za],[x1,cess+yb,lz+zb],[x0,cess+yb,lz+zb],[0,-sin((a+b)/2),-cos((a+b)/2)],mul(dark,rnd(.8,1.3)),ROCK,1.15,.43);
        }
      });
      skip(12);
    }
    // Beyond the lining, darkness.
    face([deep(3.42),cess-.3,lz-R-.1],[deep(3.42),cess-.3,lz+R+.1],[deep(3.42),cess+crown+.2,lz+R+.1],[deep(3.42),cess+crown+.2,lz-R-.1],[-dir,0,0],T(0x050506),ROCK);
    // The top of the masonry, and solid walls either side of the vault.
    face([deep(-.3),cess+9.416,lz-7.2],[deep(-.3),cess+9.416,lz+7.2],[deep(3.6),cess+9.416,lz+7.2],[deep(3.6),cess+9.416,lz-7.2],Y,mul(stone,.6),ROCK);
    for(const side of [-1,1])block([deep(1.6),cess+4.7,lz+side*(R+.4)],[3.7,0,0],[0,9.4,0],[0,0,.7],mul(stone,.5),ROCK);
    farRoom([min(xf,deep(3.42)),cess-1,lz-R],[max(xf,deep(3.42)),cess+crown,lz+R]);
    // Snow has blown in under the arch and lies across the rails, thinning into the dark.
    aside(farSeed('rail/mouth'+dir),()=>{
      const off=rnd(0,90),lift=(x,z)=>max(farGround(x,z),bed(x)+(abs(z-lz)<1.2?.05:-.3));
      snowSheet(9,8,(i,j)=>{
        const u=i/9,v=j/4-1,z=lz+v*(2.32+1.4*u),x=deep(mix(1.5,-3.6-1.3*farNoise(v*2+off,1),u));
        return [x,lift(x,z)+.3*sin(PI*min(1,u*1.5+.12))*(.55+.9*farNoise(u*3+off,v*2.2))*(1-.25*v*v)-(i%9&&j%8?0:.05),z];
      },(i,j)=>i%9&&j%8?min(1,.5+(1-i/9)*1.4)*smooth(.1,.45,farNoise(i*.6+off,j*.8)+.2):0,{ground:1});
    });
    // Icicles from the arch.
    for(let i=0;i<14;i++){
      const z=rnd(-R+.3,R-.3),top=spring+sqrt(max(0,R*R-z*z));
      icicle([deep(-.05),cess+top+.012,lz+z],rnd(.15,.7),rnd(.012,.03));
    }
    skip(5*7); // Five frozen seeps that used to run down the face here.
    aside(farSeed('rail/seeps'),()=>{
      // Water weeping through the masonry has frozen in fluted sheets down the face, and
      // hangs in a fringe from the string course and the parapet.
      for(const [z,y,l,w] of [[-4.7,8.9,6.2,.62],[-3.5,5.9,3.6,.34],[3.4,7.2,6.7,.5],[5.2,8.8,4.4,.42]])
        icefall(w,l,(s,t)=>[deep(-.79),cess+y-l*t,lz+z+s*w*(1-.35*t)+.09*sin(t*7+z)],[-dir,0,0]);
      for(let i=0;i<26;i++){
        const z=rnd(-6.9,6.9);
        icicle([deep(-1.02),cess+9.22,lz+z],rnd(.12,.8)*(.4+farNoise(z*.9,dir)),rnd(.012,.034));
      }
      // Snow along the parapet, blown thin in the middle.
      snowSheet(30,3,(i,j)=>{
        const z=mix(-7.15,7.15,i/30),k=.35+.9*farNoise(z*.7,dir*5);
        return [deep([-1.06,-1.0,-.45,.5][j]),cess+9.43+[-.015,.1,.17,.04][j]*k,lz+z];
      },(i,j)=>j===3?0:j?1:.7);
    });
    // The slip: boulders fallen from the cutting's faces across the rails.
    const slipX=xf-dir*rnd(9,11),rocks=T(0x57534c);
    for(let i=0;i<26;i++){
      const z=rnd(-4.2,3.6)+1.2,x=slipX+rnd(-2.2,2.2)*(1-.3*abs(z)/4),r=rnd(.35,1.1)*(1.15-.25*(z+3)/7);
      // Each came to rest on the bed: none hangs on the face it fell from.
      let zz=lz+z;
      while(farGround(x,zz)>cess+.75)zz-=.2*Math.sign(z);
      const size=[r*rnd(.9,1.3),r*rnd(.6,.9),r*rnd(.9,1.3)],col=vary(rocks,.65,1.2);
      aside(farSeed('rail/slip'+i+dir),()=>{
        const c=[x,farGround(x,zz)+r*.25,zz];
        powdered(()=>lump(c,size,col,ROCK,r>.6?9:7,r>.6?5:4,.2),p=>norm(p.map((v,k)=>(v-c[k])/size[k]**2)));
      });
      skip(37);
      if(r>.45)farPillar(x,zz,r*.95);
    }
    for(let i=0;i<40;i++){
      const z=rnd(-4,5),x=slipX+rnd(-4,4),r=rnd(.06,.22);
      const col=vary(rocks,.6,1.2),big=r>.13;
      aside(seed,()=>powdered(()=>lump([x,farGround(x,lz+z)+r*.2,lz+z],[r,r*.6,r],col,ROCK,big?6:5,big?3:2,.2)));
      skip(13);
    }
    // Nobody squeezes past the slip.
    farWall(slipX,lz-6,slipX,lz+6,1.2,cess-3,cess+6);
  }

  // Water frozen as it ran: a curtain with ribs standing out of it, w to either side of its
  // middle and l long, laid on the surface at(s, t) with s across from -1 to 1 and t down from
  // 0 to 1. Each rib swells and thins on its way and stops at its own height. n points out of
  // the surface.
  function icefall(w,l,surface,n){
    const count=max(4,Math.round(w*7)),glass=T(0x9fb8c6,.8),shift=rnd(0,90),rows=max(3,Math.round(l*1.1));
    const wide=t=>.25+.6*smooth(0,.22,t)*(.75+.5*farNoise(t*l*.9,shift));
    // It hangs in tongues, each ending at a height of its own.
    const tongue=[0,1,2,3,4,5,6].map(i=>i%2?rnd(.72,.98):rnd(.34,.72));
    snowSheet(6,rows,(i,j)=>{
      const s=i/3-1,t=j/rows*tongue[i],edge=1-s*s,p=surface(s*wide(t)*(1-.25*t),t);
      return at(p,n,edge<.01||j===rows?-.03:edge*(.03+.06*farNoise(i*1.3+shift,t*l*1.4)));
    },()=>1,{ice:mul(glass,.5),up:n});
    for(let i=0;i<count;i++){
      const s=(i+rnd(.1,.9))/count*2-1,from=rnd(0,.12)+.16*s*s,to=mix(from,1,(1-.62*abs(s)**1.5)*rnd(.55,1));
      const steps=max(3,Math.round((to-from)*l*1.4)),r=rnd(.035,.085)*(1.25-.6*abs(s)),off=rnd(0,90),pts=[];
      for(let j=0;j<=steps;j++){
        const t=mix(from,to,j/steps),p=surface(s+.12*(farNoise(t*l*.8,off)-.5),t);
        pts.push([at(p,n,r*.25),j===steps?.004:r*(j?.6+.8*farNoise(t*l*1.7,off+7):.5)]);
      }
      const c=mul(glass,rnd(.7,1.5));
      for(let j=0;j<steps;j++)tube(pts[j][0],pts[j+1][0],pts[j][1],pts[j+1][1],c,ICE,5);
    }
  }

  // ---- The cuttings by the tunnels. The rock is bedded, dipping a little to the west, and
  // has broken away along the beds and the joints across them, so each bed stands out of the
  // face in blocks or is lost in it. Snow lies on the steps between, and where a bed hangs
  // over the next one down there are icicles along it.
  function cuttings(){
    const rock=T(0x6b655d),beds=[0,.58,1.2,2.25,2.95,4.1,4.95,6.3,7.4];
    // How far out from the line the face has risen h above the cess.
    const faceAt=(x,side,h)=>{
      const level=bed(x)-.35+h,z=lineZ(x);
      let last=farGround(x,z+side*3.65);
      for(let d=3.8;d<15;d+=.15){
        const y=farGround(x,z+side*d);
        if(y>=level)return d-.15*clamp((y-level)/max(.001,y-last));
        last=y;
      }
      return null;
    };
    // The surface runs up from the foot of a bed to its brow, over its worn edge, and back
    // along the step to the foot of the next. lost is how far behind the face a missing bed is.
    const lost=-.32;
    const crag=(x0,x1,side)=>{
      const id=x0*.73+side*31,cols=[];
      for(let x=x0,i=0;x<x1;i++){
        const fade=min(1,(x-x0)/2.5,(x1-x)/2.5),near=side<0&&POLES.some(p=>abs(p-x)<1.1);
        const y=beds.map((h,k)=>h+(k?.05*(x-(x0+x1)/2)+rnd(-.11,.11):0)),rows=[],step=i%3===2?rnd(-.3,.24):0;
        for(let k=0;k<beds.length-1;k++){
          const foot=faceAt(x,side,max(.03,y[k])),top=faceAt(x,side,max(.1,y[k+1])),wide=y[k+1]-y[k];
          let o=(farFbm(x*.19+id,k*.52+id*1.7,2)-.3)*2.6*fade+rnd(-.17,.17)+step*rnd(.4,1.3);
          if(near||rnd()<.1||foot===null||top===null||y[k]<-.1||faceAt(x,side,y[k+1]+.7)===null)o=lost;
          // The lowest beds keep back from the ditch, where one can walk.
          o=clamp(o,lost,k<2?.3:.72);
          const a=foot??15,b=top??15,keep=(d,h)=>h<2.4?max(3.78,d):d;
          // On nearly level ground a bed would lie out over the turf as a long blade. There it goes
          // down into the earth at its foot, though numbers are drawn as if it stood.
          const sunk=(b-a>1.5*wide+.3||top===null)&&{foot:[y[k]-.1,a+.3],brow:[y[k]-.3,a+.35],crest:[y[k]-.4,a+.5]};
          rows.push({o,sunk,foot:[y[k]+.01,keep(a-(o>0?o*.5:o),y[k])],
            brow:[y[k+1]-.2*wide,keep(b-o-.02,y[k+1])],crest:[y[k+1],keep(b-o+.11,y[k+1])]});
        }
        cols.push({x,rows,snow:beds.map((_,k)=>smooth(.24,.5,farFbm(x*.45+id,k*2.3,2)))});
        // Some of the joints are clean breaks, square across the face.
        x+=i%3===1?.09:rnd(.6,1.6);
      }
      const base=x=>[bed(x)-.35,lineZ(x)],tone=beds.map((_,k)=>.68+.6*farHash(k*7+floor(id),k));
      const quad=(p,cs,lie,lift)=>{
        for(const t of [[0,1,2],[0,2,3]]){
          const [a,b,c]=t.map(k=>p[k]);
          let n=mul(cross(sub(b,a),sub(c,a)),-side);
          if(hypot(...n)<2e-4)continue;
          n=norm(n);
          const order=side<0?t:[t[0],t[2],t[1]],snowed=lie&&n[1]>.45;
          for(const k of order)
            if(snowed)V(p[k],norm(add(n,[0,.6,0])),lie[k]*smooth(.45,.8,n[1]),0,lerp(cs[k],BARE,.35),SNOW);
            else V(p[k],n,abs(n[0])>.7?p[k][2]:p[k][0],abs(n[1])>.7?p[k][2]:p[k][1]+lift,cs[k],ROCK);
        }
      };
      for(let i=1;i<cols.length;i++){
        const A=cols[i-1],B=cols[i],[ya,za]=base(A.x),[yb,zb]=base(B.x);
        const p=(c,k,e)=>{const r=c.rows[k],q=(r.sunk||r)[e];return c===A?[A.x,ya+q[0],za+side*q[1]]:[B.x,yb+q[0],zb+side*q[1]]};
        const shown=k=>max(A.rows[k].o,B.rows[k].o)>-.05,sunk=k=>A.rows[k].sunk&&B.rows[k].sunk;
        for(let k=0;k<beds.length;k++){
          const under=k&&shown(k-1),here=k<beds.length-1&&shown(k),col=mul(rock,tone[k]*rnd(.82,1.2)),lift=k*1.7+i*.37;
          // The step, or the underside of a bed that hangs over it.
          if(k&&(under||here)){
            const last=k===beds.length-1,heel=c=>last?c.rows[k-1].crest[1]+1:c.rows[k].foot[1];
            const hangs=heel(A)+heel(B)<A.rows[k-1].crest[1]+B.rows[k-1].crest[1];
            const back=c=>last?add(p(c,k-1,'crest'),[0,.05,side]):p(c,k,'foot');
            const a=p(A,k-1,'crest'),b=p(B,k-1,'crest'),c=back(B),d=back(A);
            const lit=mul(rock,tone[k-1]*1.1),dark=mul(col,hangs?.3:.7);
            if(!(sunk(k-1)&&(last||sunk(k))))quad([a,b,c,d],[lit,lit,dark,dark],[.3*A.snow[k],.3*B.snow[k],B.snow[k],A.snow[k]],lift);
            if(here&&hangs&&B.x-A.x>.5&&rnd()<.55){
              const count=floor(rnd(3,8));
              for(let j=0;j<count;j++){
                const t=(j+rnd(.2,.8))/count,l=rnd(.12,.8)*(.4+.6*sin(PI*(j+.5)/count)),r=rnd(.012,.032);
                // Behind the lip, where the bed hangs out far enough to hide the icicle's root.
                if(A.rows[k].sunk||B.rows[k].sunk||lerp(a,b,t)[2]*side-lerp(d,c,t)[2]*side<.1)skip(4);
                else icicle(add(lerp(d,c,t),[0,.02,side*.05]),l,r);
              }
            }
          }
          if(!here||sunk(k))continue;
          const [a,b,c,d]=[[A,'foot'],[B,'foot'],[B,'brow'],[A,'brow']].map(([q,e])=>p(q,k,e)),foot=mul(col,.42),brow=mul(col,1.1),edge=mul(col,1.4);
          quad([a,b,c,d],[foot,foot,brow,brow],null,lift);
          quad([d,c,p(B,k,'crest'),p(A,k,'crest')],[brow,brow,edge,edge],null,lift);
        }
      }
    };
    // Nobody climbs the rock or steps off its brow, where the slope alone leaves a few ways
    // in: a wall along the foot, another along the top, and one across the low end.
    const bounds=(mouth,end,side)=>{
      const from=Math.sign(end-mouth),spot=(x,d)=>[x,lineZ(x)+side*d],rise=(x,d)=>farGround(...spot(x,d));
      // They hang at the height of a walker's chest, as the ground is shaded under what stands on it.
      const wall=(p,q)=>{
        const n=1+floor(abs(farGround(...p)-farGround(...q))/.8),pt=k=>[mix(p[0],q[0],k/n),mix(p[1],q[1],k/n)];
        for(let k=0;k<n;k++)farWall(...pt(k),...pt(k+1),.1,min(farGround(...pt(k)),farGround(...pt(k+1)))+1.3);
      };
      let last=null;
      for(let x=mouth;(end-x)*from>0;x+=2*from){
        let top=4.2;
        for(let d=top;d<12;d+=.1)if(rise(x,d+.35)-rise(x,d-.35)>.58)top=d;
        const here=rise(x,top)-bed(x)+.35>1?[spot(x,3.93),spot(x,top)]:null;
        if(here){
          if(last)for(const k of [0,1])wall(last[k],here[k]);
          else wall(...here);
        }
        last=here;
      }
    };
    for(const [x0,x1] of [[-183.6,-139],[147,182]])for(const side of [-1,1]){
      crag(x0,x1,side);
      if(x0<0)bounds(x1,-179,side);else bounds(x0,179,side);
      // Broken stone in the ditch below, the larger pieces under the breaks.
      for(let x=x0;x<x1;x+=rnd(.45,1.7)){
        const r=rnd(.07,.27)*rnd(.6,1.2),z=lineZ(x)+side*rnd(3.2,4.1),big=r>.14;
        powdered(()=>lump([x,farGround(x,z)+r*.25,z],[r*rnd(.8,1.4),r*rnd(.5,.8),r],vary(rock,.55,1.25),ROCK,big?6:5,big?3:2,.24));
      }
    }
    // Snow blown down the cuttings fills the ditches and has banked against the foot of the
    // rock, h deep at the mouth end a and gone at b. It lies at its own slope from the wall to
    // the ballast, and wherever the ground comes up through it, it thins out.
    const across=[4.7,4.25,4,3.75,3.45,3.1,2.75,2.4,2.1];
    for(const [a,b,side,h] of [[-184.2,-168,1,1.05],[-184.2,-171,-1,.9],[-165,-154,1,.55],[182.9,170,1,.95],[182.9,167,-1,1.1],[166,155,-1,.55]]){
      const count=Math.ceil(abs(b-a)/.5),off=rnd(0,90),mouth=h>.8;
      const above=(i,j)=>{
        const f=i/count,x=mix(a,b,f),d=across[j],ditch=farGround(x,lineZ(x)+side*3.3),g=farGround(x,lineZ(x)+side*d);
        const full=h*(1-smooth(.35,1,f))*(mouth?1:smooth(0,.4,f))*(.62+.75*farFbm(x*.33+off,off,2));
        return ditch+full*smooth(2,4.1,d)*(.8+.4*farNoise(x*.9+off,d*1.3))+.1*(farNoise(x*1.9,d*2+off)-.5)-g;
      };
      snowSheet(count,across.length-1,(i,j)=>{
        const x=mix(a,b,i/count),z=lineZ(x)+side*across[j];
        return [x,farGround(x,z)+(j%8?max(-.02,above(i,j)):-.02),z];
      },(i,j)=>j%8&&(i||mouth)&&i<count?smooth(-.02,.2,above(i,j)):0,{ground:1});
    }
    // Falls of ice where springs come out between the beds.
    for(const [x,side,h,w] of [[-172,1,5.6,1.1],[-166.5,-1,4.7,.8],[-157,1,3.4,.7],[-153,-1,3.1,1],[162,-1,4.6,1],[168.5,1,5.4,1.2],[176,-1,5.8,.9]]){
      if(faceAt(x,side,h)===null)continue;
      icefall(w,h,(s,t)=>{
        const u=x+s*w*(.75+.55*t*t)+.12*sin(t*6+x),y=max(.02,h*(1-t)),d=faceAt(u,side,y);
        return [u,bed(u)-.35+y,lineZ(u)+side*(d??4)];
      },norm([0,.42,-side]));
    }
  }

  // ---- The trestle over the gully: timber bents on stone footings, stringers, an open
  // deck of ties, a plank walkway with a handrail on the north side, crib abutments.
  // Mark the approaches to the bridge on the existing handrail. The
  // middle housing is still there but has lost its lamp. All three are
  // centred on a post cap, on the outside of the planks.
  function trestleMarkers(x0){
    const metal=T(0x362f2c),paint=T(0x554637),brass=T(0xa57f50);
    const glass=T(0xffb665,.87),ruby=T(0xa83c26,.31);
    for(const j of [1,8,17]){
      const x=x0+.2+1.68*j,z=lineZ(x)+2.28,y=bed(x)+.06;
      const lit=j!==8;
      const pt=(h,u=0,d=0)=>[x+u,y+h,z+d];
      const height=lit?1.801:1.593;
      lathe(pt(1.181),[[.066,0],[.083,.042],[.051,.077],[.04,height-1.187]],6,paint,IRON);
      const c=pt(height);
      const polar=(i,r,h)=>{
        const a=i*PI/3;
        return add(c,[r*cos(a),h,r*sin(a)]);
      };
      lathe(c,[[.041,-.039],[.093,.015],[.084,.062],[.178,.097],[.167,.126]],6,metal);
      lathe(c,[[.155,.124],[.163,.147],[.14,.164],[0,.157]],6,brass,BRASS);
      for(let i=0;i<6;i++){
        const A=polar(i,.137,.157),B=polar(i+1,.137,.157);
        const C=polar(i+1,.195,.452),D=polar(i,.195,.452);
        const n=norm(cross(sub(D,A),sub(B,A)));
        if(lit)face(A,B,C,D,n,i===4?ruby:glass,LAMP);
        else if(i===4||i===5)face(A,B,C,D,n,metal,IRON);
        tube(A,D,.013,.017,metal,IRON,4);
        tube(D,C,.016,.016,metal,IRON,4);
      }
      lathe(c,[[.214,.443],[.204,.469],[.084,.547],[.087,.584],[.041,.608],[0,.719]],6,metal);
      lathe(c,[[.088,.567],[.093,.583]],6,brass,BRASS);
      if(!lit)lathe(c,[[.064,.145],[.064,.211],[.034,.246],[0,.248]],6,metal);
      for(const h of [.587,1.071]){
        box(...pt(h,0,.058),.141,.124,.025,metal,IRON);
        tube(pt(h,0,.069),pt(h,0,.094),.026,.021,brass,BRASS,5,true);
      }
      // Reflector with a worn cream centre on the outward face.
      box(...pt(.84,0,.059),.191,.277,.037,paint,IRON);
      const marker=(a,b)=>pt(.84+b,a,.079);
      face(marker(-.08,0),marker(0,.119),marker(.08,0),marker(0,-.119),Z,T(0xc4ad83),PLASTER);
    }
  }

  function trestle(){
    const wood=T(0x3b3229),dark=T(0x2a231d),iron=T(0x26231f),ice=T(0xaec4d4,.8);
    const deckY=x=>bed(x)+.06;
    const deck=(x,y,z)=>[x,deckY(x)+y,lineZ(x)+z];
    const member=(x,l,y,z,h,w,c,m)=>beam(deck(x,y,z),deck(x+l,y,z),h,w,c,m);
    // Crib abutments holding up the ends of the embankment.
    for(const [xa,dir] of [[TA,1],[TB,-1]]){
      const top=bed(xa)-.15,lz=lineZ(xa);
      for(let z=-2.6;z<=2.61;z+=.65){
        const g=farGround(xa+dir*.4,lz+z);
        post(xa,(top+g-1.2)/2,lz+z,.24,top-g+1.2,.24,vary(dark),WOOD);
      }
      for(let y=top-.2;y>farGround(xa+dir*.8,lz)-1;y-=.24)
        block([xa+dir*.15,y,lz],[0,0,5.6],[0,.22,0],[.08,0,0],vary(wood,.7,1.1),WOOD);
      // Recess the cap below the ties. Its old top stood proud of
      // the running boards and crossed both rail seats.
      block([xa,deckY(xa)-.449,lz],[0,0,5.8],[.35,0,0],[0,.5,0],vary(dark),WOOD);
    }
    // Bents every four metres between them.
    for(let bx=TA+4;bx<TB-.5;bx+=4){
      const lz=lineZ(bx),capY=deckY(bx)-.9;
      let g=Infinity;
      for(let z=-3;z<=3;z+=.5)g=min(g,farGround(bx,lz+z));
      const sill=min(g+.35,capY-.74),h=capY-sill,batter=.17;
      // Footings: dressed stone blocks bedded in the gully floor.
      for(const z of [-1.6-h*batter,-.75,.75,1.6+h*batter]){
        const bottom=min(farGround(bx,lz+z)-.4,sill-.25),top=sill-.15;
        box(bx,(bottom+top)/2,lz+z,.7,top-bottom,.7,vary(T(0x5e5a52),.7,1.1),ROCK);
      }
      block([bx,sill,lz],[0,0,3.6+2*h*batter],[.32,0,0],[0,.3,0],vary(dark),WOOD);
      block([bx,capY+.15,lz],[0,0,4.1],[.34,0,0],[0,.3,0],vary(dark),WOOD);
      const posts=[];
      for(const [zt,zb] of [[-1.6,-1.6-h*batter],[-.75,-.75],[.75,.75],[1.6,1.6+h*batter]]){
        const a=[bx,sill+.15,lz+zb],b=[bx,capY,lz+zt];
        beam(a,b,.3,.3,vary(wood,.8,1.1),WOOD);
        posts.push([a,b]);
        farPillar(bx,lz+zb,.22,g-1,g+2.2);
      }
      // Sway bracing in one or two tiers, a girt between them, bolts through.
      const tiers=h>4.5?2:1,p=(i,f)=>lerp(posts[i][0],posts[i][1],f);
      for(let t=0;t<tiers;t++){
        const f0=t/tiers,f1=(t+1)/tiers,o=t%2?-.18:.187,thick=t?.072:.08;
        beam(add(p(0,f0),[o,0,0]),add(p(3,f1),[o,0,0]),.22,thick,vary(wood,.7,1),WOOD);
        beam(add(p(3,f0),[-o,0,0]),add(p(0,f1),[-o,0,0]),.22,thick,vary(wood,.7,1),WOOD);
        if(t)beam(add(p(0,f0),[.176,0,0]),add(p(3,f0),[.176,0,0]),.24,.071,vary(wood,.7,1),WOOD);
      }
      for(const [a,b] of posts)for(const f of [.15,.5,.85]){
        const q=lerp(a,b,f);
        skip(2);stud(at(q,X,.149),X,.043,.055,iron);
      }
      // Ice that dripped from the deck and froze on the cap.
      for(let i=0;i<5;i++)icicle([bx+rnd(-.1,.1),capY+.006,lz+rnd(-1.6,1.6)],rnd(.1,.5),rnd(.01,.025));
      // Knees flaring out to the stringers and iron shoes over the sill.
      // Keep the knees short where the abutment climbs up into the deck.
      aside(farSeed('rail/bent/'+bx),()=>{
        for(const s of [-1,1]){
          const a=posts[s<0?0:3][0],depth=min(1.4,h*.67);
          box(a[0],a[1]+.074,a[2],.351,.155,.36,iron,IRON);
          box(bx,capY+.156,lz+s*1.863,.38,.345,.21,iron,IRON);
          for(const e of [-1,1]){
            const foot=[bx+.169*e,capY-depth,lz+s*.75];
            const top=deck(bx+e*depth*1.1,-.563,s*.818);
            beam(foot,top,.151,.202,vary(wood,1,1.25),WOOD);
            stud(at(foot,X,e*.075),[e,0,0],.046,.04,iron);
          }
        }
      });
    }
    // Girts tying the bents together, along the outer posts.
    for(const side of [-1,1])for(let a=TA;a<TB-.1;a+=4){
      const b=a+4;
      beam([a,deckY(a)-1.5,lineZ(a)+side*1.65],[b,deckY(b)-1.5,lineZ(b)+side*1.65],.2,.1,vary(wood,.7,1),WOOD);
    }
    // Keep the ragged stock lengths, but land every splice on a cap
    // or a tie. No deck boards end unsupported over the gully.
    const x0=TA-1.5,x1=TB+1.5;
    const splice=(a,b,origin,pitch,y,z,h,w,col,gap)=>{
      const joint=x=>{
        if(x<=x0)return x0;
        if(x>=x1-.1)return x1;
        let k=Math.round((x-origin)/pitch);
        if(pitch===.42&&k===31)k++; // The missing short tie.
        return min(x1,origin+k*pitch);
      };
      const start=joint(a),end=joint(b);
      if(end-start>.021)member(start+gap,end-start-2*gap,y,z,h,w,col,WOOD);
      else skip(2);
    };
    // Stringers, two under each rail, the full length.
    for(const z of [-1.0,-.55,.55,1.0])for(let x=x0;x<x1-.1;){
      const l=min(x1-x,rnd(7.5,8.5));
      splice(x,x+l,TA,4,-.4,z,.402,.2,vary(wood,.75,1.05),.0015);
      x+=l;
    }
    // Bridge ties, longer every fourth to carry the walkway; one missing, one charred.
    const ties=[];
    let i=0;
    for(let x=x0+.2;x<x1;x+=.42,i++){
      const lz=lineZ(x),y=deckY(x)-.1,long=i%4===0||x+.42>x1;
      if(i===31)continue;
      const z0=-1.5,z1=long?2.35:1.5,burnt=i===47,u=x+rnd(-.02,.02);
      block([u,y,lz+(z0+z1)/2],[0,0,z1-z0],[.2,0,0],[0,.2,0],burnt?T(0x1d1916):vary(T(0x2f261f),.75,1.15),burnt?CHAR:WOOD);
      ties.push({x,u,long,i});
      if(rnd()<.18)icicle([x,y-.095,lz+rnd(-1.4,1.4)],rnd(.1,.45),rnd(.008,.02));
    }
    // Guard timbers outside the rails.
    for(const z of [-1.28,1.28])for(let x=x0;x<x1-.1;){
      const l=min(x1-x,rnd(5,7));
      splice(x,x+l,x0+.2,.42,.074,z,.15,.16,vary(T(0x3a3129),.8,1.05),.004);
      x+=l;
    }
    // Rails across the deck, in chairs on every second tie.
    const rail=T(0x57392a),head=T(0x6e564a);
    for(const side of [-1,1])for(let x=x0;x<x1-.1;){
      const l=min(x1-x,10),at2=u=>[u,bed(u),lineZ(u)+side*RAIL_Z];
      skip(6);
      aside(seed,()=>{railLength(at2(x),at2(x+l/2),rail,head);railLength(at2(x+l/2),at2(x+l),rail,head)});
      x+=l;
    }
    for(let x=x0+.2;x<x1;x+=.84)for(const side of [-1,1]){
      aside(seed,()=>chair(x,lineZ(x)+side*RAIL_Z,side,.06,iron,.5-farHash(floor(x*31),side),bed(x)));
      skip(2);
    }
    // The walkway: three planks on the long ties, and a handrail on posts.
    for(const z of [1.68,1.9,2.12])for(let x=x0;x<x1-.1;){
      const l=min(x1-x,rnd(3.5,4.5));
      splice(x,x+l,x0+.2,1.68,.024,z,.052,.2,vary(T(0x4a4036),.7,1.1),.004);
      x+=l;
    }
    for(let x=x0+.2;x<x1+.1;x+=1.68)post(x,deckY(x)+.55,lineZ(x)+2.28,.09,1.1,.09,vary(wood,.8,1),WOOD);
    for(const [hy,w] of [[1.08,.12],[.58,.09]])for(let x=x0+.2;x<x1;){
      const l=min(x1-x,3.36);
      beam([x,deckY(x)+hy,lineZ(x)+2.3],[x+l,deckY(x+l)+hy,lineZ(x+l)+2.3],w,.05,vary(wood,.75,1.05),WOOD);
      x+=l;
    }
    aside(farSeed('rail/walkway'),()=>{
      // Wind-driven frost stops at each iron cap. Angle braces sit
      // outboard of the uprights, off the line of the walkway.
      let previous=null;
      for(let x=x0+.2,j=0;x<x1+.1;x+=1.68,j++){
        // Seated shoes over the longer ties and a pair of coach bolts
        // fixing the guard timbers, below the handrail and its cap.
        aside(farSeed('rail/shoes'+j),()=>{
          box(...deck(x,.053,2.28),.125,.117,.121,iron,IRON);
          for(const z of [-1.28,1.28])stud(deck(x,.148,z),Y,.03,.024,iron);
        });
        box(...deck(x,1.16,2.28),.125,.061,.126,iron,IRON);
        if(j%3===0)lathe(deck(x,1.19,2.28),[[.086,0],[.066,.061],[.076,.09],[0,.238]],6,iron);
        if(previous!==null){
          const a=j%2?previous:x,b=j%2?x:previous;
          beam(deck(a,.121,2.337),deck(b,.562,2.337),.064,.038,vary(wood,.84,1.12));
          if(j%4!==1){const from=previous+.07;snowcap((t,s)=>deck(from+t,1.14,2.3+s),1.54,.062,.034,{pitch:.5,bare:.34})}
        }
        previous=x;
      }
    });
    aside(farSeed('rail/deck snow'),()=>{
      const long=x1-x0-.4,on=(y,z)=>(t,s)=>deck(x0+.2+t,y,z+s);
      for(const z of [-1.28,1.28])snowcap(on(.149,z),long,.17,.045);
      snowcap(on(.05,2.02),long,.38,.05,{pitch:.5,bare:.41});
      snowcap(on(.05,1.66),long,.22,.022,{pitch:.5,bare:.48});
      // Between the ties the wind goes through, so it lies on each of them by itself: a thin
      // dusting that comes and goes along the deck, worn away beside the rails and trodden off
      // between them where one steps on and off at the abutments.
      const trodden=(x,z)=>max(smooth(.25,.8,abs(z)),smooth(.4,1.6,min(abs(x-TA),abs(x-TB))));
      const lies=(x,z,tie)=>trodden(x,z)*(.8*smooth(.36,.66,farFbm(x*.31+3,z*.95+7,3)+.34*(farHash(tie,5)-.5))+.7*(farNoise(x*2.3,z*2.9+tie*3)-.5))*smooth(.1,.3,abs(abs(z)-RAIL_Z));
      // Follow each tie's skew and level. Sink the tapered edges
      // just into the wood so no snow projects over the gaps.
      for(const {x,u,long,i} of ties){
        const z=k=>mix(-1.48,long?1.56:1.48,k/9),h=deckY(x),lz=lineZ(x);
        snowSheet(9,2,(k,j)=>[u+(j-1)*.098,h+(j===1&&k%9?.006+.012*clamp(lies(x,z(k),i)):-.0015),lz+z(k)],
          (k,j)=>k%9?lies(x+(j-1)*.25,z(k),i):0);
      }
    });
    aside(farSeed('rail/markers'),()=>trestleMarkers(x0));
    // Walking: the ties and the walkway, the handrail on the north. The south is open.
    farFloor((x,z)=>{
      if(x<x0||x>x1)return null;
      const d=z-lineZ(x);
      if(d<-1.5||d>2.3)return null;
      return deckY(x)+(d>1.58?.05:0);
    },[x0,x1,-290,-278]);
    farWall(x0,lineZ(x0)+2.3,(x0+x1)/2,lineZ((x0+x1)/2)+2.3,.12,B0-.5,B0+2.4);
    farWall((x0+x1)/2,lineZ((x0+x1)/2)+2.3,x1,lineZ(x1)+2.3,.12,B0-.5,B0+2.4);
    // The south side has only its guard timber, but nobody steps off it by mistake.
    farWall(TA,lineZ(TA)-1.5,(TA+TB)/2,lineZ((TA+TB)/2)-1.5,.12,B0-.5,B0+2.4);
    farWall((TA+TB)/2,lineZ((TA+TB)/2)-1.5,TB,lineZ(TB)-1.5,.12,B0-.5,B0+2.4);
    // The frozen pool under the trestle, and the trickle that fed it frozen in its bed.
    const basin=[120,136,lineZ(128)-8,lineZ(128)+8];
    let low=[128,lineZ(128)],lowY=Infinity;
    each(...basin,(k,x,z)=>{if(far.height[k]<lowY){lowY=far.height[k];low=[x,z]}});
    const y=lowY+.14;
    // Let the ground cut out the shoreline. The old radial fan
    // ended nearly a hand above the stream just under the bridge.
    let west=low[0],east=west,south=low[1],north=south;
    each(...basin,(k,x,z)=>{
      if(far.height[k]>y)return;
      west=min(west,x-s);east=max(east,x+s);south=min(south,z-s);north=max(north,z+s);
    });
    face([west,y,south],[east,y,south],[east,y,north],[west,y,north],Y,ice,ICE,east-west,north-south);
    skip(40); // Radii of the old ice fan.
    aside(farSeed('rail/gully'),()=>{
      // The old ice was a line of disjoint rectangles. Sample both
      // banks at the terrain pitch, taper them into the snow and fit
      // each section to the last pair of vertices.
      let last,shade;
      for(let k=1;k<GULLY.length;k++){
        const [ax,az]=GULLY[k-1],[bx,bz]=GULLY[k],count=Math.ceil((bz-az)/.5);
        for(let i=k===1?0:1;i<=count;i++){
          const z=mix(az,bz,i/count),x=mix(ax,bx,i/count)+.195*sin(z*.83);
          const w=(.37+.117*sin(z*1.2)+rnd(-.076,.084))*smooth(-263,-280,z);
          const end=w<.007;
          if(end&&!last)break;
          const row=[-2,-1,1,2].map(j=>{
            const lip=abs(j)===2,u=x+Math.sign(j)*(max(.007,w)+(lip?.062:0));
            return [u,farGround(u,z)+(end||lip?-.021:.017),z];
          });
          if(last){
            // Continue each tint into the next section and let it
            // fade into the flat ice as the stream reaches the pool.
            const next=end?.6:rnd(.51,.83);
            for(let j=0;j<3;j++){
              const a=last[j],b=row[j],c=row[j+1],d=last[j+1],n=norm(cross(sub(b,a),sub(d,a)));
              const tint=(v,k)=>mul(ice,mix(1,k*(j===1?1:.76),smooth(y,y+.18,v[1])));
              const p=[a,b,c,d];
              toned(p,n,[tint(a,shade??next),tint(b,next),tint(c,next),tint(d,shade??next)],ICE,p.map(v=>[v[0],v[2]]));
            }
            shade=next;
          }
          if(end){last=null;break}
          if(i%3===0){
            const sign=rnd()<.5?-1:1,r=rnd(.06,.32),u=x+sign*(w+r*.56);
            lump([u,farGround(u,z),z],[r,r*.54,r*.82],vary(T(0x766f67)),ROCK,5,2,.26);
            sedge(u+sign*r*.84,z-.1,r+.2);
          }
          last=row;
        }
      }
      for(let x=TA+4;x<=TB-8;x+=4)for(const side of [-1,1]){
        // Sway braces between bents, clear of the track above.
        for(const q of [0,1]){
          const a=x+q*4,b=x+4-q*4;
          const z=lineZ(a)+side*1.94,h=max(farGround(a,z)+.38,deckY(a)-3.86);
          if(h>=deckY(b)-1.72)continue;
          const p=[a,h,lineZ(a)+side*(1.59+(deckY(a)-h-.9)*.17+(q?.184:-.184))];
          beam(p,deck(b,-1.47,side*(1.68+(q?.19:-.19))),.156,.079,vary(wood),WOOD);
        }
      }
    });
    skip(80); // Width and colour of the original forty ice sections.
    for(let k=0;k<14;k++){
      const a=rnd(0,TAU),r=rnd(.5,3),x=low[0]+cos(a)*r*1.2,z=low[1]+sin(a)*r*1.4;
      lump([x,farGround(x,z)+.05,z],[rnd(.15,.4),rnd(.05,.12),rnd(.15,.4)],vary(T(0x5a564f),.6,1),ROCK,6,3,.2);
    }
  }

  // Frosted stems beside the rails and the meltwater. The pale upper
  // triangle catches the moon, while the foot sinks into the ballast.
  function sedge(x,z,h){
    const root=T(0x463d31),frost=T(0xb3b1a2);
    for(let j=0;j<7;j++){
      const a=rnd(0,TAU),d=dir(a),p=at([x,0,z],d,rnd(.03,.158));
      p[1]=farGround(p[0],p[2])-.031;
      const height=h*rnd(.6,1.16),m=at(at(p,d,height*.28),Y,height*.7);
      const w=mul(dir(a+PI/2),.014),n=norm(dir(a,.57)),c=vary(T(0x978b72));
      const b=add(m,w),q=sub(m,w),tip=at(at(m,d,.32*height),Y,height*rnd(-.2,.32));
      V(p,n,0,0,root,GRASS);V(b,n,1,.6,c,GRASS);V(q,n,0,.6,c,GRASS);
      V(q,n,0,.6,c,GRASS);V(b,n,1,.6,c,GRASS);V(tip,Y,.5,1,frost,GRASS);
    }
  }

  // Wind catches the dry grass against the paling and the telegraph
  // poles. Root each clump separately where the embankment slopes away.
  function railVerge(){
    const stone=T(0x888175);
    const patch=(x,z)=>{
      for(let j=0;j<3;j++){
        const u=x+rnd(-.29,.29),v=z+rnd(-.13,.13),r=rnd(.062,.159);
        sedge(u,v,rnd(.13,.41));
        if(j!==1)lump([u,farGround(u,v)-.013,v],[r,.58*r,.71*r],vary(stone,.52,1.18),ROCK,5,2,.2);
      }
    };
    for(const [a,b] of [[40.6,48.59],[50.82,56.6],[70.46,93.34]]){
      for(let x=a;x<b;x+=rnd(1.1,3.05))patch(x,PB+rnd(.26,.44));
    }
    for(const x of POLES)patch(x+.28,poleZ(x)-.17);
    for(const s of [-1,1])for(const x of [103,110,145,149])patch(x,lineZ(x)+s*rnd(2.55,3.11));
  }

  // One stone of the platform's coping, from a to b along the edge: a rounded nose standing
  // out over the wall, worn pale by boots, with an open joint at each end.
  function copingStone(a,b,tilt,col){
    const gap=.006,s0=rnd(0,8),t0=rnd(0,8),lift=rnd(.008,.017),drop=rnd(-.004,.004);
    const l=a+gap,r=b-gap,pale=mul(col,1.12),dull=mul(col,.72);
    // From the back of the top over the nose and in under the lip: z, height, colour.
    const edge=[[.545,-.05,mul(dull,.6)],[.53,0,dull],[.19,0,mul(col,.95)],[-.032,-.003,pale],[-.062,-.025,pale],[-.067,-.079,dull],[.012,-.084,mul(dull,.5)]];
    const p=(x,k)=>[x,rampTop(x)+lift+edge[k][1]+(edge[k][0]-.23)*tilt+(x===l?drop:-drop),PE+edge[k][0]];
    // Scoured clean opposite the waiting room. Elsewhere the frost
    // follows the actual tilt of each stone, thinning over its nose.
    const frost=x=>smooth(.307,.642,farFbm(x*.69,4.63,2))*smooth(.743,3.527,abs(x-X0-6.7));
    const left=frost(l),right=frost(r),depth=[0,0,.101,.543,.061,0,0];
    let v=t0;
    for(let k=1;k<edge.length;k++){
      const A=p(l,k-1),B=p(r,k-1),C=p(r,k),D=p(l,k),w=hypot(D[1]-A[1],D[2]-A[2]);
      let n=norm(cross(sub(B,A),sub(D,A)));
      if(n[1]-n[2]*.6<0&&k<6)n=mul(n,-1);
      if(k===1)n=[0,0,1];
      if(k===6)n=[0,-1,0];
      const c=[edge[k-1][2],edge[k-1][2],edge[k][2],edge[k][2]];
      if(k>1&&k<5&&max(left,right)>.18){
        toned([A,B,C,D],n,c,SNOW,[[left*depth[k-1],0],[right*depth[k-1],0],[right*depth[k],0],[left*depth[k],0]]);
      }else toned([A,B,C,D],n,c,ROCK,[[s0,v],[s0+r-l,v],[s0+r-l,v+w],[s0,v+w]]);
      v+=w;
    }
  }

  // Behind the coping, a gutter of narrow setts and two courses of flags run the length of
  // the platform, with a few flags gone and cinders showing. Snow has blown in along the
  // fence and lies in the lee of the walls.
  function platformPaving(){
    const stone=T(0x6a665e);
    for(let x=40.1;x<93.9;){
      const w=min(93.9-x,rnd(.42,.78));
      if(w>.1&&rnd()>.03)box(x+w/2,P+.006+rnd(-.004,.006),PE+.616,w-.014,.044,.132,vary(T(0x57534c),.75,1.15),ROCK);
      x+=w;
    }
    const flag=(l,r,z,d,rise,skew=0)=>{
      const yl=rampTop(l),yr=rampTop(r);
      block([(l+r)/2,(yl+yr)/2+rise,z],[r-l-.016,yr-yl+rnd(-.008,.008),0],[0,.042,rnd(-.004,.004)],[skew,0,d],vary(stone,.68,1.15),SLATE);
    };
    // Toward both ramps the courses give out one by one, with stones missing and the last of
    // them sunk and broken. Here and there a flag of a third course has outlasted the rest.
    const ends=[[38.7,97.1],[39.5,95.4]],gone=x=>max(smooth(41.5,38.5,x),smooth(92.6,97,x));
    for(const [a,b] of [[0,56.05],[70.75,99]])for(let row=0;row<2;row++)for(let x=max(a,ends[row][0])+(row?-.3:0),stop=min(b,ends[row][1]);x<stop;){
      const w=rnd(.62,1.04),l=max(a,x),r=min(b,x+w),worn=gone((l+r)/2);
      // The flags stop short of the lamps' and the crane's bases.
      if(r-l>.12&&rnd()>.055+.55*worn)flag(l,r,PE+.99+row*.59,.574-.12*worn*rnd(),.006+rnd(-.006,.008)-.013*worn,worn*rnd(-.12,.12));
      x+=w;
    }
    for(const [a,b] of [[41,55.6],[71.4,94.6]])for(let x=a;x<b;x+=rnd(.7,1.1)){
      if(farFbm(x*.4,41,2)+rnd(-.1,.1)<.44)continue;
      const w=rnd(.3,.68);
      flag(x,x+w,PE+2.13+rnd(-.04,.1),rnd(.3,.54),-.006+rnd(-.006,.006),rnd(-.09,.09));
    }
    for(const [a,b] of [[40.3,48.7],[50.5,56.9],[70.3,76],[78.2,86],[86.4,93.7]])drift([a,PB-.112],[b,PB-.112],[0,-1],rnd(.8,1.25),rnd(.2,.32));
    for(const [a,b] of [[40.4,48.2],[51.2,56],[71,80],[81.4,93.6]])drift([a,PB-.06],[b,PB-.06],[0,1],rnd(.7,1.1),rnd(.12,.22));
  }

  // ---- The platform: stone face, coping, flagstones, and the paling fence along the yard.
  function platform(){
    const stone=T(0x67625a),coping=T(0x8f8b82);
    aside(farSeed('rail/retaining-wall'),()=>{
      // A continuous mortar bed behind the facing, including both
      // ramps. Its top sits just inside the tilted coping stones.
      for(const [a,b] of [[34.1,40],[40,94],[94,99.9]]){
        const y=rampTop(a),h=rampTop(b)-y;
        block([(a+b)/2,y+h/2-.809,PE+.188],[b-a,h,0],[0,1.473,0],[0,0,.356],mul(stone,.42),ROCK);
      }
    });
    for(let row=0;row<6;row++){
      const y0=B0-.45+row*.3;
      for(let x=34.1;x<99.9;){
        const w=min(99.9-x,rnd(.45,1.05)),mid=x+w/2,top=rampTop(mid);
        if(y0<top-.1){
          const h=min(.3,top-.08-y0);
          if(h>.04){
            const col=vary(stone,.55,1.15);
            // Clip the exposed nose to the actual ramp at each end.
            const start=x+.008,end=x+w-.008;
            const height=u=>min(y0+.292,rampTop(u)-.087);
            let a=start,b=end;
            if(height(a)<y0+.019)a=mix(a,b,clamp((y0+.019-height(a))/(height(b)-height(a))));
            if(height(b)<y0+.019)b=mix(b,a,clamp((y0+.019-height(b))/(height(a)-height(b))));
            const lo=y0+.0075,ha=height(a),hb=height(b),z=PE-.01,back=PE+.051;
            const u=rnd(0,8),v=rnd(0,8);
            if(b-a>.015&&min(ha,hb)>lo){
              face([a,lo,z],[b,lo,z],[b,hb,z],[a,ha,z],mul(Z,-1),col,ROCK,b-a,h,u,v);
              // The top edge lies deep in the joint, where no lamp on the platform finds it and
              // no frost: it is lit as the face is.
              toned([[a,ha,z],[b,hb,z],[b,hb,back],[a,ha,back]],mul(Z,-1),Array(4).fill(mul(col,.2)),ROCK,[[u,v],[u+b-a,v],[u+b-a,v+.06],[u,v+.06]]);
              face([a,lo,z],[b,lo,z],[b,lo,back],[a,lo,back],mul(Y,-1),mul(col,.74),ROCK,b-a,.061,u,v);
              for(const [edge,y,sign] of [[a,ha,-1],[b,hb,1]])
                face([edge,lo,z],[edge,y,z],[edge,y,back],[edge,lo,back],mul(X,sign),mul(col,.8),ROCK,y-lo,.061,u,v);
            }
          }
        }
        x+=w;
      }
    }
    // Coping slabs overhanging the edge, a few tilted, one or two cracked across.
    for(let x=34.1;x<99.9;){
      const w=min(99.9-x,rnd(.8,1)),a=x,b=x+w;
      const tilt=rnd()<.06?rnd(-.04,.04):0,col=vary(coping,.8,1.1);
      if(rnd()<.05){
        skip(4);
        aside(farSeed('rail/coping'+x),()=>{copingStone(a,a+w*.48,tilt,col);copingStone(a+w*.52,b,-tilt,mul(col,.9))});
      }else{
        skip(2);
        aside(farSeed('rail/coping'+x),()=>copingStone(a,b,tilt,col));
      }
      x+=w;
    }
    // Flagstones before the building, under the canopy.
    for(let z=-281.75;z<-279.65;z+=.6)for(let x=56.4;x<70.6;){
      const w=min(70.6-x,rnd(.5,.9));
      box(x+w/2,P+.015,z+.3,w-min(.02,w*.24),.04,.58,vary(T(0x6c6860),.7,1.15),SLATE);
      x+=w;
    }
    // The paling fence along the back of the platform, with its gate to the yard.
    const paint=T(0x8a8270),posts=[];
    for(const [a,b] of [[40.2,49.05],[50.35,57],[70,93.8]]){
      const count=Math.ceil((b-a)/2.4);
      for(let i=0;i<=count;i++)posts.push(mix(a,b,i/count));
      for(let i=0;i<count;i++){
        const pa=mix(a,b,i/count),pb=mix(a,b,(i+1)/count);
        for(const y of [.32,.98])box((pa+pb)/2,P+y,PB-.057,pb-pa,.07,.049,vary(paint,.7,1),WOOD);
        let previous=pa-.013;
        for(let x=pa+.08;x<pb-.04;x+=.13){
          if(rnd()<.04)continue;
          const h=rnd()<.05?rnd(.4,.9):1.16+rnd(-.02,.02),lean=rnd()<.06?rnd(-.12,.12):0;
          // A leaning paling may brush the next one but cannot pass
          // through it. Reserve room for all remaining tips in the bay.
          const remaining=max(0,Math.ceil((pb-.04-x)/.13)-1);
          const tip=clamp(x+lean*h,previous+.078,pb-.054-remaining*.078);
          block([(x+tip)*.5,P+h/2+.02,PB-.09],[tip-x,h,0],[.075,0,0],[0,0,.022],vary(paint,.6,1.1),WOOD);
          previous=tip;
        }
      }
      farWall(a,PB-.07,b,PB-.07,.1,P-1,P+1.4);
    }
    for(const x of posts){
      post(x,P+.62,PB-.02,.1,1.3,.1,vary(T(0x5a5246),.8,1),WOOD);
      box(x,P+1.29,PB-.02,.13,.04,.13,vary(T(0x5a5246),.7,.9),WOOD);
    }
    // The gate, swung open into the yard.
    const hinge=[49.07,P,PB-.07],swing=[.38,0,1.1];
    const along=norm(swing),out=cross(Y,along);
    for(const y of [.25,.6,1.0])beam(at(hinge,Y,y),at(add(hinge,swing),Y,y),.06,.03,vary(paint,.7,.9),WOOD);
    const brace=at(hinge,out,-.029);
    beam(at(brace,Y,.25),at(add(brace,swing),Y,1),.06,.031,vary(paint,.6,.8),WOOD);
    for(let i=0;i<9;i++){
      const p=at(at(hinge,Y,.62),swing,.068+i*.117);
      block(at(p,out,.031),mul(Y,1.1),mul(along,.069),mul(out,.034),vary(paint,.7,1),WOOD);
    }
    aside(farSeed('rail/gate'),()=>{
      const metal=T(0x403431);
      for(const h of [.25,1]){
        const p=at(hinge,Y,h);
        tube(at(p,Y,-.077),at(p,Y,.077),.031,.031,metal,IRON,6,true);
        beam(at(p,out,.056),at(at(p,out,.056),swing,.366),.049,.017,metal,IRON);
      }
    });
  }

  // A platform lamp: a fluted cast-iron column, a ladder bar, a square lantern.
  function platformLamp(x,z,lit){
    const iron=T(0x1f1e1c),y=farGround(x,z);
    lathe([x,y,z],[[.15,0],[.15,.18],[.12,.22],[.12,.4],[.09,.46],[.075,.62]],12,iron);
    for(let i=0;i<8;i++){
      const a=i/8*TAU;
      tube([x+cos(a)*.062,y+.6,z+sin(a)*.062],[x+cos(a)*.048,y+2.9,z+sin(a)*.048],.014,.012,iron,IRON,4);
    }
    tube([x,y+.6,z],[x,y+2.95,z],.055,.045,iron,IRON,8);
    lathe([x,y+2.9,z],[[.05,0],[.09,.06],[.06,.12]],10,iron);
    tube([x-.32,y+2.62,z],[x+.32,y+2.62,z],.016,.016,iron,IRON,5);
    for(const sd of [-1,1])tube([x+sd*.32,y+2.62,z],[x+sd*.29,y+2.68,z],.02,.012,iron,IRON,4);
    const top=y+3.02;
    box(x,top,z,.3,.03,.3,iron,IRON);
    for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]])box(x+dx*.13,top+.22,z+dz*.13,.025,.42,.025,iron,IRON);
    if(lit)box(x,top+.22,z,.24,.4,.24,T(0xffbc72,1.7),LAMP);
    else box(x,top+.22,z,.24,.4,.24,T(0x1c1c1f),GLASS);
    tube([x,top+.424,z],[x,top+.612,z],.247,.044,iron,IRON,4,true,PI/4);
    lathe([x,top+.6,z],[[.03,.01],[.052,.018],[.029,.083],[0,.13]],7,iron);
    aside(seed,()=>tube([x,top+.664,z],[x,top+.772,z],.016,.006,iron,IRON,4,true));
    farPillar(x,z,.17);
    if(lit)farLight([x,top+.22,z],[4.4,2.4,1.05],12);
  }

  // A platform bench: cast-iron ends, wooden slats, one slat gone on the older one.
  function bench(x,z,length,old){
    const iron=T(0x22211f),wood=T(0x4a3a2c),g=farGround(x,z),at2=(a,y,b)=>[x+a,g+y,z+b];
    for(const a of [-length/2+.15,length/2-.15]){
      tube(at2(a,0,.25),at2(a,.44,.18),.025,.02,iron,IRON,4);
      tube(at2(a,0,-.22),at2(a,.44,-.18),.025,.02,iron,IRON,4);
      tube(at2(a,.44,.22),at2(a,.44,-.18),.02,.02,iron,IRON,4);
      tube(at2(a,.44,.2),at2(a,.92,.3),.02,.018,iron,IRON,4);
      tube(at2(a,.62,-.18),at2(a,.66,.24),.018,.018,iron,IRON,4);
      aside(561,()=>arc(at2(a,.53,-.18),Y,[0,0,-1],.09,0,PI,.017,iron));
    }
    for(let k=0;k<4;k++){
      if(old&&k===2)continue;
      const b=-.18+k*.12;
      beam(at2(-length/2,.46,b),at2(length/2,.46,b),.03,.09,vary(wood,.7,1.1),WOOD);
    }
    for(let k=0;k<3;k++){
      const y=.58+k*.12,b=.23+k*.025;
      beam(at2(-length/2,y,b),at2(length/2,y,b),.08,.025,vary(wood,.7,1.1),WOOD);
    }
    aside(farSeed('rail/bench'+x),()=>{
      // The castings turn outward at the foot. A broken layer of
      // powder follows the slats, missing the lost one altogether.
      for(const a of [-length/2+.15,length/2-.15]){
        for(const d of [-.22,.25])lathe(at2(a,0,d),[[.049,-.008],[.047,.021],[.018,.044]],6,iron);
        for(let i=0;i<3;i++)stud(at2(a,.58+i*.12,.218+i*.025),mul(Z,-1),.017,.011,agedGold);
      }
      for(let i=0;i<4;i++)if(!old||i!==2)
        snowcap((t,s)=>at2(t-.49*length,.475,s-.18+i*.12),.98*length,.08,.024,{pitch:.294,bare:.381});
      snowcap((t,s)=>at2(t-.49*length,.86,s+.28),.98*length,.022,.019,{pitch:.248,bare:.31});
    });
    farWall(x-length/2,z,x+length/2,z,.5,g-1,g+.9);
  }

  // ---- The halt building: office, waiting room and lamp room under one slate roof, with
  // the canopy over the platform before it. Openings are [from, to, bottom, top] along each
  // long wall, measured from its west end.
  const FRONT=[[1.3,2.3,FL+1,FL+2.5],[4.1,5.1,FL+1,FL+2.5],[6.23,7.17,FL,FL+2.1],[8.3,9.3,FL+1,FL+2.5],[10.98,11.82,FL,FL+2.05]];
  const BACK=[[1.3,2.3,FL+1,FL+2.5],[4.1,5.1,FL+1,FL+2.5],[6.23,7.17,FL,FL+2.1],[8.3,9.3,FL+1,FL+2.5],[11,11.8,FL+1.3,FL+2.3]];
  // The two partitions: office and waiting room, waiting room and lamp room.
  const PW=X0+3.6,PX=X0+9.8;
  // The waiting room stove, and its flue up through the roof.
  const STOVE=[X0+8.0,ZB-.6];
  function building(){
    const cream=T(0xb3a68b),brown=T(0x3e2b20),bare=T(0x5c564c),floorC=T(0x3b2e24);
    const paint=y=>y<FL+.85?vary(brown,.75,1.15):rnd()<.12?vary(bare,.8,1.1):vary(cream,.78,1.08);
    const OUT={front:[0,0,-1],back:[0,0,1],west:[-1,0,0],east:[1,0,0]};
    // Stone plinth under the walls.
    for(const [x,z,a,b] of [[(X0+X1)/2,ZF,X1-X0+.3,.3],[(X0+X1)/2,ZB,X1-X0+.3,.3],[X0,(ZF+ZB)/2,.3,ZB-ZF-.3],[X1,(ZF+ZB)/2,.3,ZB-ZF-.3]])
      box(x,P+.004,z,a,.207,b,vary(T(0x5f5a52),.7,1),ROCK);
    // Weatherboards outside, cut round the openings.
    const clad=(a,b,nrm,holes)=>{
      for(let y=FL-.1;y<EAVES-.05;y+=.2){
        paint(y);skip(2);
        // The window heads and lintels fall exactly on a joint. A
        // rounding error used to omit the entire course above them.
        const cuts=holes.filter(([,,h0,h1])=>y+.2>h0+.0001&&y<h1-.0001);
        aside(farSeed('rail/lap'+a+b+floor(y*9)),()=>lapped(a,b,nrm,y,cuts));
      }
    };
    // One course of weatherboards as a single skin. Each board leans out over the one below
    // with a thin lip along its foot, and lies in the shadow of the next across its top.
    const lapped=(a,b,nrm,y,holes)=>{
      const len=hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,0,(b[1]-a[1])/len];
      const low=y<FL+.85,p=(t,h,d)=>[a[0]+u[0]*t+nrm[0]*d,y+h,a[1]+u[2]*t+nrm[2]*d];
      const n=norm(add(nrm,[0,.08,0])),grime=(low?mix(.62,1,clamp((y-FL+.1)/.5)):1)*mix(1,.62,smooth(EAVES-.75,EAVES-.1,y));
      let from=-rnd(0,2.4);
      while(from<len){
        const to=from+rnd(2.3,4.1),s0=rnd(0,9),t0=rnd(0,9);
        const c=mul(low?vary(brown,.9,1.1):rnd()<.07?lerp(cream,bare,.45):vary(cream,.92,1.05),grime);
        let runs=[[max(0,from+.004),min(len,to)]];
        for(const [h0,h1] of holes)runs=runs.flatMap(([l,r])=>[[l,min(r,h0)],[max(l,h1),r]]);
        for(const [l,r] of runs){
          if(r-l<.02)continue;
          const uv=(t,h)=>[s0+t*.3,t0+h*2.1];
          for(const [h0,h1,k0,k1] of [[0,.158,1.04,1],[.158,.2,1,.4]]){
            const d0=mix(.053,.035,h0/.2),d1=mix(.053,.035,h1/.2);
            toned([p(l,h0,d0),p(r,h0,d0),p(r,h1,d1),p(l,h1,d1)],n,[mul(c,k0),mul(c,k0),mul(c,k1),mul(c,k1)],PAINT,[uv(l,h0),uv(r,h0),uv(r,h1),uv(l,h1)]);
          }
          face(p(l,0,.053),p(r,0,.053),p(r,0,.03),p(l,0,.03),mul(Y,-1),mul(c,.45),PAINT,(r-l)*.3,.04,s0,t0);
        }
        from=to;
      }
    };
    clad([X0-.08,ZF],[X1+.08,ZF],OUT.front,FRONT.map(([s0,e0,a,b])=>[s0+.08,e0+.08,a,b]));
    clad([X0-.08,ZB],[X1+.08,ZB],OUT.back,BACK.map(([s0,e0,a,b])=>[s0+.08,e0+.08,a,b]));
    clad([X0,ZF-.08],[X0,ZB+.08],OUT.west,[]);
    clad([X1,ZF-.08],[X1,ZB+.08],OUT.east,[]);
    // Corner boards, a rail at the dado line and the wall plate under the eaves.
    for(const [x,z] of [[X0,ZF],[X1,ZF],[X0,ZB],[X1,ZB]])box(x,(FL+EAVES)/2,z,.17,EAVES-FL+.1,.17,vary(cream,.85,1),PAINT);
    for(const [a,b,nrm] of [[[X0,ZF],[X1,ZF],OUT.front],[[X0,ZB],[X1,ZB],OUT.back],[[X0,ZF],[X0,ZB],OUT.west],[[X1,ZF],[X1,ZB],OUT.east]]){
      // Return the waist rail into the trim at each door. The previous
      // uncut rail ran across all three openings at waist height.
      const cuts=nrm===OUT.front?FRONT:nrm===OUT.back?BACK:[];
      const holes=cuts.filter(([,,y0])=>y0===FL).map(([l,r])=>[(l-.06)/(X1-X0),(r+.06)/(X1-X0)]);
      flaked(()=>board(at([a[0],FL+.86,a[1]],nrm,.07),at([b[0],FL+.86,b[1]],nrm,.07),[0,.07,0],mul(nrm,.05),vary(brown,.8,1),holes,PAINT));
      flaked(()=>beam(at([a[0],EAVES-.05,a[1]],nrm,.06),at([b[0],EAVES-.05,b[1]],nrm,.06),.16,.08,vary(cream,.8,.95),PAINT));
    }
    // Windows and doors in the long walls: architraves, reveals, sills, sashes and glass.
    const warm=T(0xffc488,.62),black=T(0x0c0c0e);
    for(const [list,z,side] of [[FRONT,ZF,-1],[BACK,ZB,1]])for(const [s0,e0,y0,y1] of list){
      const x0=X0+s0,x1=X0+e0,xm=(x0+x1)/2,w=x1-x0,door=y0===FL;
      // Make a flush soffit over the open doors. The old narrow step
      // between the casing and the reveal broke into a dotted line.
      const head=y1-(door?.03:.014),top=y1+.118;
      for(const face2 of [1,-1]){
        const zz=z+face2*side*.069,trim=vary(cream,.9,1);
        box(x0-.049,(y0+head)/2,zz,.103,head-y0,.094,trim,PAINT);
        box(x1+.049,(y0+head)/2,zz,.103,head-y0,.094,trim,PAINT);
        box(xm,(top+head)/2,zz,w+.2,top-head,.099,trim,PAINT);
      }
      for(const x of [x0+.015,x1-.015])box(x,(y0+y1-.03)/2,z,.03,y1-y0-.03,.2,vary(cream,.8,.9),PAINT);
      box(xm,y1-.015,z,w,.03,door?.039:.2,vary(cream,.8,.9),PAINT);
      if(door){box(xm,FL-.02,z,w+.06,.05,.26,vary(T(0x6a665e),.8,1),SLATE);continue}
      if(y1-y0<1.2){
        // The lamp room's small window high in the back wall, boarded over from outside.
        for(let k=0;k<4;k++)box(xm+rnd(-.02,.02),y0+.13+k*.25,z+side*.12,w+.12,.2,.025,vary(T(0x4c463e),.8,1.1),WOOD);
        aside(seed,()=>box(xm,y0-.023,z-.042,w+.186,.088,.327,mul(cream,.77),PAINT));
        continue;
      }
      box(xm,y0-.036,z+side*.04,w+.19,.135,.326,vary(cream,.85,1),PAINT);
      const glow=s0===4.1||s0===8.3?warm:black,mid=(y0+y1)/2;
      // Two sashes, each of four panes; the top one has dropped a hand's width.
      for(const [ya,yb,dz] of [[y0+.03,mid+.02,.03],[mid-.04,y1-.03,-.02]]){
        const sash=vary(cream,.85,1);
        for(const x of [x0+.03,x1-.03])box(x,(ya+yb)/2,z+dz,.05,yb-ya,.05,sash,PAINT);
        for(const y of [ya+.025,yb-.025])box(xm,y,z+dz,w-.11,.05,.05,sash,PAINT);
        box(xm,(ya+yb)/2,z+dz,.025,yb-ya-.1,.035,sash,PAINT);
        box(xm,(ya+yb)/2,z+dz,w-.11,.025,.031,sash,PAINT);
        farGlass(()=>face([x0+.05,ya+.04,z+dz],[x1-.05,ya+.04,z+dz],[x1-.05,yb-.04,z+dz],[x0+.05,yb-.04,z+dz],[0,0,side],glow,WINDOW,2,2));
      }
    }
    // Doors: the waiting room's front and back doors stand open, the lamp room's too.
    const door=(hinge,width,angle,tone)=>{
      const d=[cos(angle),0,sin(angle)],nrm=[-sin(angle),0,cos(angle)];
      block(add(hinge,add(mul(d,width/2),[0,1.02,0])),mul(d,width-.02),[0,2.02,0],mul(nrm,.045),tone,WOOD);
      for(const [y,h] of [[.6,.5],[1.5,.9]])for(const sd of [-1,1])
        block(add(add(hinge,mul(d,width/2)),add([0,y,0],mul(nrm,sd*.027))),mul(d,width-.26),[0,h,0],mul(nrm,.013),mul(tone,.85),WOOD);
      const knob=add(add(hinge,mul(d,width-.09)),[0,1.0,0]);
      aside(1786,()=>{
        const brass=T(0x6a5530);
        for(const y of [.236,1.692]){
          const pin=at(hinge,Y,y);
          tube(at(pin,Y,-.077),at(pin,Y,.077),.027,.027,brass,BRASS,6,true);
          for(const sd of [-1,1]){
            const a=at(pin,nrm,.024*sd);
            beam(a,at(a,d,.18),.042,.009,brass,BRASS);
          }
        }
        for(const sd of [-1,1]){
          const point=t=>at(knob,nrm,sd*t);
          tube(point(.021),point(.034),.042,.034,brass,BRASS,8,true);
          tube(point(.034),point(.066),.01,.014,brass,BRASS,6);
          lump(point(.078),[.027,.027,.027],brass,BRASS,7,4,0);
        }
      });
      const end=add(hinge,mul(d,width));
      farWall(hinge[0],hinge[2],end[0],end[2],.06,FL-.5,FL+2.1);
    };
    door([X0+6.25,FL,ZF+.05],.9,PI/2+.15,vary(brown,.9,1));
    door([X0+6.25,FL,ZB-.05],.9,-PI/2-.15,vary(brown,.9,1));
    door([X0+11.0,FL,ZF+.05],.8,PI/2+.15,vary(brown,.8,.9));
    // The walls as things in the way, open at the doors; the partitions likewise. Each run
    // stops short of a doorway by its own half thickness, so the opening is all passable.
    const walls=(z,list)=>{
      let from=X0;
      for(const [s0,e0,y0] of list)if(y0===FL){farWall(from,z,X0+s0-.09,z,.18,P-1,EAVES);from=X0+e0+.09}
      farWall(from,z,X1,z,.18,P-1,EAVES);
    };
    walls(ZF,FRONT);walls(ZB,BACK);
    farWall(X0,ZF,X0,ZB,.18,P-1,EAVES);farWall(X1,ZF,X1,ZB,.18,P-1,EAVES);
    farWall(PW,ZF,PW,ZB,.14,P-1,EAVES);farWall(PX,ZF,PX,ZB,.14,P-1,EAVES);
    // The floor: boards across the whole building.
    aside(farSeed('rail/subfloor'),()=>{
      const x=(X0+X1)/2,z=(ZF+ZB)/2;
      box(x,FL-.096,z,X1-X0-.178,.094,ZB-ZF-.166,T(0x1b1715),WOOD);
      box(x,FL+3.038,z,X1-X0-.184,.022,ZB-ZF-.184,T(0x241f1d),WOOD);
    });
    // Divide the clear span evenly so the last board finishes at the
    // lining instead of running through the plinth into the back wall.
    const rows=Math.ceil((ZB-ZF-.16)/.145),pitch=(ZB-ZF-.16)/rows;
    for(let row=0;row<rows;row++)for(let x=X0+.08;x<X1-.08;){
      const l=min(X1-.08-x,rnd(1.6,3.6));
      // The underside is buried in the subfloor. Keep the exposed
      // edges, even on short cuts where a board meets the end wall.
      bedded([x+l/2,FL-.025,ZF+.08+(row+.5)*pitch],[l-min(.008,l*.18),0,0],
        [0,.05,0],[0,0,pitch-.005],vary(floorC,.7,1.25),WOOD);
      x+=l;
    }
    farFloor((x,z)=>x>X0&&x<X1&&z>ZF-.13&&z<ZB+.13?FL:null,[X0,X1,ZF-.2,ZB+.2]);
    // Ceilings.
    for(let x=X0+.1;x<X1-.1;x+=.11)
      bedded([x+.05,FL+3.02,(ZF+ZB)/2],[0,0,ZB-ZF-.16],[0,-.02,0],[.1,0,0],vary(T(0x6a5a48),.8,1.1),WOOD,false);
    // Inside: plaster above a boarded dado in the waiting room, plain boards elsewhere.
    // holes are [from, to, bottom, top] along the lining from a.
    const lining=(a,b,nrm,from,to,holes,m)=>{
      const len=hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,0,(b[1]-a[1])/len];
      const c=[(a[0]+b[0])/2,(from+to)/2,(a[1]+b[1])/2];
      const cuts=holes.map(([s0,e0,y0,y1])=>[(s0+e0)/2-len/2,(max(y0,from)+min(y1,to))/2-(from+to)/2,e0-s0,min(y1,to)-max(y0,from)]).filter(o=>o[3]>0);
      wallWithOpening(c,u,nrm,len,to-from,.02,cuts,m===PLASTER?vary(T(0xb7ae97),.9,1.05):vary(T(0x4f4033),.85,1.1),m);
    };
    const shift=(list,by)=>list.map(([s0,e0,a,b])=>[s0-by,e0-by,a,b]);
    const hatch=[[1.35,2.0,FL+1.05,FL+1.6]];
    const roomCuts=list=>shift(list,PW-X0+.07).filter(([s0,e0])=>e0>0&&s0<PX-PW-.14);
    const wf=roomCuts(FRONT),wb=roomCuts(BACK);
    lining([PW+.07,ZF+.09],[PX-.07,ZF+.09],[0,0,1],FL+1.05,FL+3.01,wf,PLASTER);
    lining([PW+.07,ZB-.09],[PX-.07,ZB-.09],[0,0,-1],FL+1.05,FL+3.01,wb,PLASTER);
    lining([PW+.07,ZF+.09],[PW+.07,ZB-.09],[1,0,0],FL+1.05,FL+3.01,hatch,PLASTER);
    lining([PX-.07,ZF+.09],[PX-.07,ZB-.09],[-1,0,0],FL+1.05,FL+3.01,[],PLASTER);
    // The dado: narrow upright boards, a rail along the top and a skirting, broken at doors.
    const dado=(a,b,nrm,holes)=>{
      const len=hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,0,(b[1]-a[1])/len];
      const doors=holes.filter(([,,y0])=>y0===FL),openings=holes.filter(([,,y0])=>y0>FL);
      for(let t=.05;t<len;t+=.1){
        if(doors.some(([h0,h1])=>t>h0-.05&&t<h1+.05))continue;
        const h=openings.some(([l,r,y])=>y<FL+1.04&&t>l-.05&&t<r+.05)?1:1.04;
        const l=max(t-.0475,nrm[0]?.02:0),r=min(t+.0475,len-(nrm[0]?.02:0));
        // Ends lie inside the skirting, rail or window sill.
        bedded(add([a[0],FL+h/2,a[1]],add(mul(u,(l+r)/2),mul(nrm,.012))),
          [0,h,0],mul(nrm,.016),mul(u,r-l),vary(T(0x4a3527),.8,1.15),WOOD,false);
      }
      let from=0;
      for(const stop of [...doors.map(([h0,h1])=>[h0,h1]),[len,len]]){
        if(stop[0]-from>.05){
          // Butt the returns at the corners. The upper moulding stops
          // at the sash casings and the counter of the ticket hatch.
          const end=stop[0],trim=nrm[0]?.055:0,jamb=.049+.103/2;
          const l=from?from+jamb:from+trim,r=end<len?end-jamb:end-trim;
          const pt=(s,h,d)=>at(at([a[0],FL+h,a[1]],u,s),nrm,d);
          // A dark lining keeps the light outside from leaking in
          // through the cracks. Stop at the sill and each doorway.
          face(pt(from,0,0),pt(end,0,0),pt(end,1,0),pt(from,1,0),nrm,T(0x211c18),WOOD,end-from,1);
          const q=t=>(t-l)/(r-l),margin=nrm[0]?.12:jamb;
          const cuts=openings.map(([a,b])=>[q(a-margin),q(b+margin)]);
          board(pt(l,1.05,.03),pt(r,1.05,.03),mul(Y,.06),mul(nrm,.05),vary(T(0x3a2a1f),.9,1),cuts);
          const edge=nrm[0]?.015:0;
          beam(pt(l-edge,.07,.025),pt(r+edge,.07,.025),.14,.03,vary(T(0x2e2219),.9,1),WOOD);
        }
        from=stop[1];
      }
    };
    dado([PW+.07,ZF+.09],[PX-.07,ZF+.09],[0,0,1],wf);
    dado([PW+.07,ZB-.09],[PX-.07,ZB-.09],[0,0,-1],wb);
    dado([PW+.07,ZF+.09],[PW+.07,ZB-.09],[1,0,0],hatch);
    dado([PX-.07,ZF+.09],[PX-.07,ZB-.09],[-1,0,0],[]);
    // The office and the lamp room: lined in boards.
    lining([X0+.09,ZF+.09],[PW-.07,ZF+.09],[0,0,1],FL,FL+3.01,shift(FRONT.filter(([s0])=>s0<3.6),.09),WOOD);
    lining([X0+.09,ZB-.09],[PW-.07,ZB-.09],[0,0,-1],FL,FL+3.01,shift(BACK.filter(([s0])=>s0<3.6),.09),WOOD);
    lining([X0+.09,ZF+.09],[X0+.09,ZB-.09],[1,0,0],FL,FL+3.01,[],WOOD);
    lining([PW-.07,ZF+.09],[PW-.07,ZB-.09],[-1,0,0],FL,FL+3.01,hatch,WOOD);
    lining([PX+.07,ZF+.09],[X1-.09,ZF+.09],[0,0,1],FL,FL+3.01,shift(FRONT.filter(([s0])=>s0>9.8),9.87),WOOD);
    lining([PX+.07,ZB-.09],[X1-.09,ZB-.09],[0,0,-1],FL,FL+3.01,shift(BACK.filter(([s0])=>s0>9.8),9.87),WOOD);
    lining([PX+.07,ZF+.09],[PX+.07,ZB-.09],[1,0,0],FL,FL+3.01,[],WOOD);
    lining([X1-.09,ZF+.09],[X1-.09,ZB-.09],[-1,0,0],FL,FL+3.01,[],WOOD);
    farRoom([X0+.1,FL-.1,ZF+.1],[PW-.08,FL+3,ZB-.1]);
    farRoom([PW+.08,FL-.1,ZF+.1],[PX-.08,FL+3,ZB-.1]);
    farRoom([PX+.08,FL-.1,ZF+.1],[X1-.1,FL+3,ZB-.1]);
    roof(cream,brown);
    canopy(cream,brown);
    waitingRoom();
    office();
    lampRoom();
    outside();
    aside(farSeed('rail/building details'),()=>stationTrim(cream,brown));
    aside(farSeed('rail/platform clock'),()=>platformClock(cream,brown));
    aside(farSeed('rail/left luggage'),()=>waitingRoomDetails(cream,brown));
    aside(farSeed('rail/lantern'),()=>stationCupola(cream,brown));
    aside(farSeed('rail/verges'),()=>stationVerges(cream,brown));
    aside(farSeed('rail/hood'),()=>stationPathHood(cream,brown));
    aside(farSeed('rail/pendants'),platformPendants);
    aside(farSeed('rail/travel prints'),()=>waitingRoomFittings(cream,brown));
    aside(farSeed('rail/oils'),()=>wickRack(cream,brown));
  }

  // A lantern at the ridge, aligned with both doors and the platform
  // clock. The lower skirt meets the pitch of the existing slate roof.
  // Keep all the lit glass opaque. No extra local lights are needed.
  function stationCupola(cream,brown){
    const x=X0+6.7,z=(ZF+ZB)/2,green=T(0x304737),lead=T(0x46454a);
    const dark=T(0x242123),brass=T(0xb18b50);
    const p=(u,h,d)=>[x+u,RIDGE+h,z+d];
    for(const s of [-1,1]){
      const bottom=-PITCH*.779;
      box(...p(0,(.14+bottom)/2,s*.771),1.7,.14-bottom,.12,green);
      box(...p(0,bottom+.157,s*.842),1.69,.041,.039,cream);
      for(const side of [-1,1]){
        const A=p(side*.842,.145,0),B=p(side*.842,.145,s*.801);
        const C=p(side*.842,bottom,s*.801),D=p(side*.842,-.018,0);
        face(A,B,C,D,mul(X,side),brown,WOOD,.8,.74);
      }
      for(let j=-3;j<=3;j++)post(...p(j*.233,bottom+.425,s*.832),.047,.481,.048,brown);
      beam(p(-.885,bottom+.048,s*.867),p(.885,bottom+.048,s*.867),.109,.148,lead,SLATE);
    }
    for(const [h,w,d,col] of [[.107,.087,1.84,brown],[.177,.057,1.91,cream],[.231,.069,1.759,green]])
      box(...p(0,h,0),d,w,d,col);
    // Faces point down each track and along the approach. Split their
    // upper lights into a fan and the lower lights into two lancets.
    const ring=(i,h,r=.838)=>{
      const a=(i+.5)*TAU/8;
      return p(r*cos(a),h,r*sin(a));
    };
    for(let j=0;j<8;j++){
      const a=(j+1)*TAU/8,n=[cos(a),0,sin(a)];
      const pt=(t,h,k=0)=>at(lerp(ring(j,h),ring(j+1,h),t),n,k);
      const panel=(l,r,b,t,offset,col,m)=>face(pt(l,b,offset),pt(r,b,offset),
        pt(r,t,offset),pt(l,t,offset),n,col,m,r-l,t-b);
      panel(0,1,.234,1.263,0,green,WOOD);
      panel(.106,.894,.346,1.145,.006,T(0xffc37d,.29),LAMP);
      panel(.106,.894,.911,1.145,.012,T(0xbe5032,.26),LAMP);
      const shaft=ring(j,.252);
      lathe(shaft,[[.074,0],[.076,.099],[.046,.133],[.042,.865],[.081,.894],[.081,.968]],6,cream,WOOD);
      tube(ring(j,.348),ring(j,.396),.081,.08,brass,BRASS,6);
      for(const h of [.303,.898,1.162])
        beam(pt(.04,h,.017),pt(.96,h,.017),.045,.055,brown,WOOD);
      tube(pt(.5,.327,.037),pt(.5,.896,.037),.02,.021,green,WOOD,5);
      for(const t of [.104,.896]){
        tube(pt(t,1.143,.029),pt(.5,.9,.029),.018,.021,brass,BRASS,5);
        tube(pt(t,.589,.031),pt(.5,.892,.031),.018,.018,green,WOOD,5);
      }
      tube(pt(.5,.894,.029),pt(.5,.894,.073),.051,.037,brass,BRASS,6,true);
      // Mitre the three octagonal cornices. Radial cuts prevent
      // overlapping faces at the eight corners of each rail.
      for(const [h,r,H,w,c] of [[1.221,.838,.14,.166,green],[1.302,.956,.091,.251,brown],[1.284,1.071,.045,.061,cream]]){
        const atEdge=(k,up,out)=>ring(j+k,h+up*H/2,r+out*w/(2*cos(PI/8)));
        const a=rnd(0,8),b=rnd(0,8),length=r*2*sin(PI/8);
        for(const s of [-1,1]){
          face(atEdge(0,s,-1),atEdge(1,s,-1),atEdge(1,s,1),atEdge(0,s,1),mul(Y,s),c,WOOD,length,w,a,b);
          face(atEdge(0,-1,s),atEdge(1,-1,s),atEdge(1,1,s),atEdge(0,1,s),mul(n,s),c,WOOD,length,H,a,b);
        }
      }
      const courses=[[1.079,1.339],[.751,1.514],[.484,1.749],[.264,2.122],[.125,2.511]];
      for(let i=1;i<courses.length;i++){
        const [r,y]=courses[i-1],[r1,y1]=courses[i];
        const A=ring(j,y,r),B=ring(j+1,y,r),C=ring(j+1,y1,r1),D=ring(j,y1,r1);
        const normal=norm(cross(sub(D,A),sub(B,A)));
        face(A,B,C,D,normal,vary(lead),SLATE,.66*r,y1-y);
        tube(A,D,.025,.023,dark,IRON,5);
      }
    }
    lathe(p(0,2.469,0),[[.135,0],[.163,.075],[.114,.125],[.066,.184],[.038,.483],[0,.827]],8,brass,BRASS);
    lathe(p(0,2.679,0),[[.05,0],[.117,.075],[.131,.148],[.102,.221],[.044,.257]],8,green,IRON);
  }

  // Wide painted verges and a fretwork sunburst cut into the space
  // between each gable's existing air vent and wall plate.
  function stationVerges(cream,brown){
    const mid=(ZB+ZF)/2,green=T(0x234037),gold=T(0xc69a60);
    for(const [x,s] of [[X0,-1],[X1,1]]){
      const p=(z,h,k=.449)=>[x+s*k,roofY(z)+h,mid+z];
      const pt=(z,h,k)=>[x+s*k,FL+h,mid+z];
      for(const e of [-1,1]){
        const end=e*(WALL_HALF+OVER);
        plumbBeam(p(0,-.085),p(end,-.085),.185,.072,brown);
        plumbBeam(p(0,-.035,.488),p(end-e*.012,-.035,.488),.044,.013,cream);
        plumbBeam(p(0,-.131,.488),p(end-e*.012,-.131,.488),.038,.012,claret);
        for(let i=0;i<9;i++){
          const a=end*(i+.04)/9,b=end*(i+.96)/9;
          const tip=p((a+b)/2,-(i%2?.335:.409));
          for(const d of [-1,1]){
            const n=mul(X,d);
            for(const q of [p(a,-.156),p(b,-.156),tip])V(at(q,X,d*.018),n,q[2],q[1],green,WOOD);
          }
          if(i%2===0)tube(p((a+b)/2,-.226,.431),p((a+b)/2,-.226,.481),.035,.032,gold,BRASS,6,true);
        }
        // Three splayed ribs fit between the continuous raking cap
        // and the cornice. Both braces spring from the fanlight rim.
        const cap=t=>pt(e*mix(.392,1.543,t),mix(3.568,3.005,t),.106);
        for(let i=0;i<3;i++)
          beam(cap(.333+i*.174),pt(e*(.841+i*.236),3.002,.106),.043,.062,green,WOOD);
        beam(cap(0),cap(1),.053,.082,brown);
        beam(pt(e*.376,3.445,.105),pt(e*.757,3.008,.105),.053,.078,brown);
        // Enamel wash and latch edges on the two slatted shutters.
        const ctr=e*.785;
        for(const j of [-1,1]){
          const u=ctr+j*.346;
          post(...pt(u,2.187,.146),.058,.59,.059,mul(green,1.25));
          for(const h of [1.969,2.376])
            tube(pt(u,h,.173),pt(u,h,.196),.023,.019,gold,BRASS,6,true);
        }
        for(const h of [1.87,2.511])box(...pt(ctr,h,.204),.037,.018,.815,gold,BRASS);
      }
      const o=pt(0,3.56,.123);
      arc(o,Z,Y,.393,0,TAU,.022,gold,BRASS,20);
      for(let i=0;i<12;i++){
        const t=i*PI/6;
        const boss=pt(.354*cos(t),3.56+.354*sin(t),.103);
        tube(boss,at(boss,X,.052*s),.019,.016,cream,WOOD,5,true);
      }
      beam(p(0,-.079),p(0,-.079,.091),.145,.128,brown);
      lathe(p(0,-.455),[[0,0],[.072,.11],[.039,.176],[.067,.221],[.075,.357]],7,gold,BRASS);
    }
  }

  // Curved lead hood on the path side, sprung from cast brackets over
  // the door frame. Its edge remains high enough to see the lamp inside.
  function stationPathHood(cream,brown){
    const x=X0+6.7,green=T(0x293f36),lead=T(0x484951);
    const pt=(a,h,z)=>[x+a,FL+h,ZB+z];
    const roof=(a,t,h=0)=>pt(a,2.469+.344*(1-sin(PI*.5*t))+h,.058+t*1.119);
    for(let j=0;j<6;j++){
      const a=j/6,b=(j+1)/6;
      const v=sub(roof(0,b),roof(0,a));
      block(lerp(roof(0,a),roof(0,b),.5),mul(X,2.302),v,mul(Y,.071),lead,SLATE);
      for(let i=-2;i<=2;i++){
        const u=i*.557;
        beam(roof(u,a,.044),roof(u,b,.044),.031,.036,green,IRON);
      }
    }
    for(const s of [-1,1]){
      const u=s*.904;
      post(...pt(u,2.134,.133),.129,1.051,.13,green);
      tube(pt(u,1.833,.169),pt(u,1.833,.241),.051,.043,agedGold,BRASS,7,true);
      beam(pt(u,2.396,.123),pt(u,2.396,1.155),.107,.116,brown);
      arc(pt(u,1.683,.844),mul(Z,-1),Y,.643,0,PI/2,.037,green,IRON,8);
      arc(pt(u,2.125,.386),Z,Y,.147,0,TAU,.025,agedGold,BRASS,10);
      for(let j=0;j<6;j++)
        beam(roof(s*1.146,j/6,-.02),roof(s*1.146,(j+1)/6,-.02),.099,.071,green);
      const o=pt(u,2.344,1.061);
      lathe(o,[[0,-.252],[.052,-.154],[.032,-.104],[.075,-.076],[.061,.029]],7,agedGold,BRASS);
    }
    box(...pt(0,2.415,1.177),2.347,.161,.092,green);
    box(...pt(0,2.457,1.226),2.347,.027,.019,cream);
    box(...pt(0,2.369,1.226),2.347,.017,.014,agedGold,BRASS);
    for(let i=-6;i<=6;i++){
      const u=i*.17;
      const p=pt(u,2.334,1.184);
      tube(p,at(p,Y,i%2?-.084:-.124),.073,0,brown,WOOD,4,true,PI/4);
    }
  }

  // Enamelled pendants either end of the platform. Broken glass at
  // the far end leaves only the bulbous metal ribs and dull wick.
  function platformPendants(){
    const iron=T(0x312a23),green=T(0x203930),lamp=T(0xffcb86,.88);
    const ze=-281.75,z=ze+1.028;
    const y=mix(EAVES-.62,EAVES-.3,(z-ze)/(ZF-.05-ze))-.095;
    for(const s of [-1,1]){
      const x=X0+6.7+s*4.36;
      const o=[x,y,z];
      lathe(o,[[0,-.081],[.066,-.051],[.133,-.031],[.13,.019]],8,green,IRON);
      tube(at(o,Y,-.066),at(o,Y,-.149),.017,.017,agedGold,BRASS,6);
      lathe(o,[[.18,-.208],[.167,-.172],[.067,-.141],[.039,-.117],[0,-.117]],8,green,IRON);
      lathe(o,[[.176,-.216],[.179,-.194]],8,agedGold,BRASS);
      lathe(o,[[0,-.514],[.063,-.453],[.106,-.431],[.114,-.414],[0,-.409]],8,iron);
      if(s>0){
        lathe(o,[[.071,-.423],[.113,-.35],[.128,-.216],[.108,-.184]],8,lamp,LAMP);
      }else{
        lathe(o,[[.046,-.421],[.056,-.379],[.024,-.351],[.019,-.31],[0,-.31]],8,iron);
      }
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        const pt=(h,r)=>add(o,[cos(a)*r,h,sin(a)*r]);
        tube(pt(-.41,.103),pt(-.332,.14),.008,.009,iron,IRON,4);
        tube(pt(-.332,.14),pt(-.163,.153),.01,.012,iron,IRON,4);
      }
    }
  }

  // A raised clock and pierced iron crest sit astride the canopy beam.
  // Their supports straddle the lamp and leave the platform headroom intact.
  function platformClock(cream,brown){
    const x=X0+6.7,z=-281.888,y=EAVES-.62,iron=T(0x24231f),green=T(0x354a42);
    const p=(u,v,d=0)=>[x+u,y+v,z+d],centre=p(0,.604);
    box(...p(0,.006,.034),3.56,.164,.184,green);
    box(...p(0,-.059,-.058),3.65,.046,.068,cream);
    box(...p(0,.091,.013),3.46,.034,.16,agedGold,BRASS);
    tube(p(0,.604,.113),p(0,.604,-.076),.584,.559,brown,WOOD,24,true);
    farStoppedDial(p(0,.604,-.103),[0,0,-1],.462);
    arc(centre,X,Y,.588,0,PI,.039,iron,IRON,16);
    for(const s of [-1,1]){
      const axis=mul(X,s),a=s*1.623;
      // Deep brackets anchor the clock shelf to the rafter tails.
      box(...p(a,-.016,.168),.119,.15,.426,brown);
      post(...p(a,.342),.084,.582,.113,green);
      lathe(p(a,.549),[[.094,0],[.094,.065],[.053,.112],[.079,.186],[0,.37]],7,agedGold,BRASS);
      beam(p(a,.573),p(.786*s,.114),.044,.054,iron,IRON,Z);
      arc(p(s*1.345,.24),X,Y,.141,0,TAU,.016,iron,IRON,10);
      beam(p(a,.573),p(.387*s,1.037),.044,.056,iron,IRON,Z);
      for(let j=1;j<=4;j++){
        const u=mix(.733,1.623,j/5),v=.573+(1.623-u)*.376;
        const low=u<.981?.614-sqrt(.51**2-(.981-u)**2):.114+.459*(u-.786)/.837;
        tube(p(u*s,low),p(u*s,v),.014,.014,iron,IRON,5);
      }
      // Sweep down from the clock's rim and turn back into the shelf.
      arc(p(.981*s,.614),mul(axis,-1),Y,.51,0,-PI/2,.027,iron,IRON,10);
      for(const k of [.32,.62,.86]){
        const t=k*PI/2,u=s*(.981-.51*cos(t));
        tube(p(u,.078),p(u,.614-.51*sin(t)),.013,.014,iron,IRON,4);
      }
      for(const d of [.87,1.15,1.46])tube(p(s*d,.017,-.052),p(s*d,.017,-.085),.029,.018,agedGold,BRASS,6,true);
    }
    lathe(p(0,1.17),[[.084,0],[.095,.045],[.039,.094],[.061,.17],[0,.356]],7,agedGold,BRASS);
    // Oil lamp under a hooded reflector on the wrought bracket.
    beam(p(0,1.22),p(0,1.22,-.386),.036,.046,iron,IRON);
    tube(p(0,1.231,-.382),p(0,1.109,-.382),.019,.041,iron,IRON,6);
    tube(p(0,1.04,-.382),p(0,1.128,-.382),.147,.033,green,IRON,10);
    lathe(p(0,1.043,-.382),[[.067,0],[.067,.031],[.056,.053],[.031,.072],[.029,.086]],8,agedGold,BRASS);
    tube(p(0,1.05,-.382),p(0,.992,-.382),.07,.044,T(0xffc78c,1.26),LAMP,8,true);
    farLight(p(0,.918,-.393),[1.76,.937,.416],5.3);
    // A little broken frost on the vanishing edge of the canopy.
    for(const [lo,hi] of [[-6.93,-2.146],[2.29,6.87]]){
      let prev=null;
      for(let j=0;j<=19;j++){
        const u=mix(lo,hi,j/19),r=sin(PI*j/19),v=r*rnd(.041,.095);
        const strip=[p(u,-.04,.009),p(u,v,.19),p(u,.044,.4+r*rnd(.12,.51))];
        if(prev)for(let i=0;i<2;i++)
          face(prev[i],prev[i+1],strip[i+1],strip[i],Y,vary(T(0xb4b9ba),.68,.92),PLASTER,.3,.45);
        prev=strip;
      }
    }
    // A brass-edged lamp over the yard door picks out the return route.
    const b=(dx,h,d)=>[x+dx,FL+h,ZB+d];
    for(const s of [-1,1]){
      beam(b(s*.673,2.072,.044),b(s*.673,2.51,.543),.056,.057,green,WOOD);
      post(...b(s*.673,2.27,.063),.093,.514,.086,brown);
    }
    block(b(0,2.539,.356),[1.706,0,0],[0,.072,0],[0,-.23,.73],green,WOOD);
    box(...b(0,2.407,.71),1.75,.095,.081,cream);
    tube(b(0,2.555,.357),b(0,2.361,.357),.014,.014,iron,IRON,5);
    tube(b(0,2.314,.357),b(0,2.394,.357),.156,.034,iron,IRON,6,true);
    tube(b(0,2.136,.357),b(0,2.315,.357),.068,.09,T(0xffc689,1.44),LAMP,6);
    tube(b(0,2.096,.357),b(0,2.145,.357),.036,.114,agedGold,BRASS,6,true);
    farLight(b(0,2.221,.357),[1.9,1.072,.46],5.9);
  }

  // Buckled travel cases, one left on a bench and two stacked against
  // the station wall. The front pair stand between the window bays.
  function travelCase(x,y,z,w,h,d,side,leather){
    const edge=mul(leather,.55),strap=T(0x815639),p=(u,v,q)=>[x+u,y+v,z+q*side];
    box(x,y+h*.364,z,w,h*.728,d,leather,CLOTH);
    box(x,y+h*.86,z,w+.012,h*.28,d+.009,mul(leather,1.17),CLOTH);
    box(x,y+h*.727,z,w+.016,.019,d+.018,edge,CLOTH);
    for(const s of [-1,1]){
      const u=s*w*.341;
      box(...p(u,h/2,d*.5+.006),.038,h,.015,strap,CLOTH);
      box(...p(u,h+.004,0),.038,.011,d+.026,strap,CLOTH);
      box(...p(u,h*.692,d/2+.019),.056,.051,.013,agedGold,BRASS);
      box(...p(u,h*.692,d/2+.027),.028,.024,.006,edge,CLOTH);
      box(...p(s*(w*.5-.043),h-.02,d/2+.013),.088,.043,.019,edge,CLOTH);
      tube(p(s*.063,h*.51,d*.5),p(s*.063,h*.51,d*.5+.047),.012,.012,agedGold,BRASS,5);
    }
    tube(p(-.071,h*.51,d*.5+.047),p(.071,h*.51,d*.5+.047),.017,.017,edge,CLOTH,6,true);
  }

  // The left luggage stall. Keep the walk from the end of the
  // station path to the platform gate and rear door clear behind it.
  function leftLuggage(){
    const x=54.61,z=-269.446,y=farGround(x,z);
    const p=(u,h,d=0)=>[x+u,y+h,z+d];
    const oxblood=T(0x762732),linen=T(0xc1a982),iron=T(0x27312e),teak=T(0x513626);
    const sides=[-1,1],eaves=2.325;
    for(const s of sides)for(const f of sides){
      const a=1.622*s,d=.702*f;
      const base=p(a,0,d),top=p(a,eaves,d);
      base[1]=farGround(base[0],base[2]);
      tube(base,top,.049,.039,iron,IRON,7);
      farPillar(base[0],base[2],.069);
      lathe(base,[[.11,-.075],[.111,.071],[.084,.103],[.08,.225],[.059,.273],[.054,.416],[.042,.473]],7,iron);
      lathe(at(base,Y,.13),[[.076,0],[.087,.03],[.078,.058]],7,agedGold,BRASS);
      lathe(p(a,eaves-.318,d),[[.04,0],[.064,.022],[.063,.043],[.039,.068]],7,agedGold,BRASS);
      beam(p(a,1.873,d),p(a-s*.449,eaves,d),.054,.054,iron,IRON);
      beam(p(a,1.873,d),p(a,eaves,d-f*.416),.054,.054,iron,IRON);
      arc(p(a-s*.118,2.192,d),X,Y,.084,0,TAU,.012,agedGold,BRASS,8);
    }
    for(const s of sides){
      box(...p(0,eaves,s*.702),3.377,.107,.087,iron,IRON);
      box(...p(s*1.622,eaves),.082,.104,1.591,iron,IRON);
      post(...p(s*1.622,2.579),.072,.479,.072,iron,IRON);
      lathe(p(s*1.622,2.814),[[.052,0],[.061,.067],[.042,.099],[.065,.156],[0,.365]],7,agedGold,BRASS);
    }
    box(...p(0,2.767),3.684,.079,.07,teak);
    // Continuous canvas over the curved ribs, cut into scallops.
    const roof=(u,t)=>p(u,2.819-.571*t*t,1.013*t);
    for(const u of [-1.622,0,1.622]){
      const row=Array.from({length:13},(_,j)=>at(roof(u,j/6-1),Y,-.023));
      wire(row,.021,iron,IRON,5);
    }
    for(let j=0;j<15;j++){
      const a=(j-7.5)*.256,b=a+.256,col=j%2?linen:oxblood;
      for(let i=0;i<12;i++){
        const t=i/6-1,h=t+1/6;
        face(roof(a,t),roof(b,t),roof(b,h),roof(a,h),norm([0,1,(t+h)*.564]),col,CLOTH,.256,.183);
      }
      for(const f of sides){
        const edge=k=>at(roof(a+.064*k,f),Y,-.079-.121*sin(k*PI/4));
        for(let k=0;k<4;k++)face(roof(a+.064*k,f),roof(a+.064*(k+1),f),edge(k+1),edge(k),mul(Z,f),col,CLOTH);
        if(j%2)tube(edge(2),at(edge(2),Y,-.081),.021,.006,agedGold,CLOTH,6,true);
      }
    }
    // A slatted teak bench with the parcels left behind on top.
    for(const a of [-1.278,.1,1.295]){
      box(...p(a,.523),.079,.096,1.087,teak);
      for(const s of sides)post(...p(a,.24,s*.437),.091,.534,.071,teak);
    }
    for(const s of sides)box(...p(0,.463,s*.472),3.059,.147,.057,teak);
    for(let i=-2;i<=2;i++)box(...p(0,.593,i*.211),3.023,.053,.2,vary(T(0x775741)));
    farBox(x-1.49,x+1.49,z-.535,z+.535,y-.071,y+1.75);
    const luggage=(a,h,d,...params)=>travelCase(...p(a,h,d),...params);
    luggage(-.974,.619,.04,.889,.393,.581,1,T(0x4d2b21));
    luggage(-.938,1.021,.069,.741,.212,.414,1,T(0x4b5243));
    luggage(.085,.619,-.254,.657,.272,.371,-1,T(0x6a3626));
    luggage(1.077,.619,-.037,.614,.445,.501,1,oxblood);
    // A cord-bound hat box with pleated ribbon on the lid.
    const o=p(.081,.619,.237);
    lathe(o,[[.202,0],[.206,.214],[.219,.218],[.219,.244],[0,.249]],14,linen,CLOTH);
    for(const h of [.039,.178])lathe(at(o,Y,h),[[.208,0],[.209,.029]],14,oxblood,BROCADE);
    for(const s of sides){
      const a=at(o,X,s*.21);
      tube(a,at(a,Y,.257),.008,.008,oxblood,CLOTH,4);
      arc(at(at(o,Y,.284),X,s*.043),X,Y,.044,0,TAU,.013,oxblood,CLOTH,7);
    }
    box(...p(.081,.875,.237),.431,.014,.016,oxblood,CLOTH);
    // An empty travelling cage, its perch still hung by both hooks.
    const base=p(1.074,1.072,-.037),radius=.177;
    lathe(base,[[0,0],[.186,0],[.192,.039],[.185,.064],[0,.069]],12,teak,WOOD);
    for(const h of [.127,.375])lathe(at(base,Y,h),[[.177,0],[.182,.022]],12,agedGold,BRASS);
    for(let i=0;i<12;i++){
      const v=dir(i*TAU/12);
      const row=[at(at(base,Y,.042),v,radius)];
      for(let j=0;j<=4;j++){
        const t=j*PI/8;
        row.push(at(at(base,Y,.396+radius*sin(t)),v,radius*cos(t)));
      }
      wire(row,.006,iron,IRON,4);
    }
    lathe(at(base,Y,.562),[[.035,0],[.058,.023],[.019,.058],[0,.064]],8,agedGold,BRASS);
    arc(at(base,Y,.67),X,Y,.051,0,TAU,.009,agedGold,BRASS,9);
    const bar=at(base,Y,.222);
    tube(at(bar,X,-.122),at(bar,X,.122),.011,.011,teak,WOOD,6,true);
    for(const s of sides)tube(at(bar,X,s*.106),at(at(bar,X,s*.106),Y,.308),.004,.004,iron,IRON,4);
    const lamp=p(-.421,2.103);
    tube(at(lamp,Y,.115),at(lamp,Y,.671),.009,.009,iron,IRON,4);
    lathe(lamp,[[0,-.157],[.095,-.139],[.068,-.106],[.055,-.104]],8,iron);
    tube(at(lamp,Y,-.116),at(lamp,Y,.087),.061,.084,T(0xffc387,1.34),LAMP,8);
    lathe(lamp,[[.079,.079],[.124,.074],[.125,.094],[.032,.156],[0,.18]],8,iron);
    farLight(lamp,[2.83,1.413,.544],5.65);
  }

  // A matching pair of framed railway prints on the regulator wall.
  // The two little landscapes are built from cut shapes, with a few
  // pale incisions over the ink. No imported images or text. Work in
  // the gilt frame's coordinates, from its bottom centre upward.
  function waitingRoomPrint(z,chapel){
    const center=[PX-.104,FL+1.32,z],n=mul(X,-1);
    const point=(u,v,h=0)=>add(center,[-h,v,u]);
    const walnut=T(0x492e23),inky=T(0x272026),gold=T(0xc19355),ivory=T(0xd9c3a0);
    const night=chapel?T(0x676577):T(0x844d48);
    const haze=chapel?T(0x9791a1):T(0xbc8265),shade=mul(night,.58);
    const bar=(u,v,h,w,d,l,col,m=WOOD)=>box(...point(u,v,h),l,d,w,col,m);
    bar(0,.491,.021,.747,.965,.043,walnut);
    bar(0,.491,.048,.68,.886,.013,ivory,CLOTH);
    for(const s of [-1,1]){
      bar(s*.351,.489,.049,.047,.959,.061,walnut);
      bar(s*.32,.49,.064,.017,.891,.027,gold,BRASS);
      bar(0,.49+s*.451,.052,.697,.062,.065,walnut);
      bar(0,.49+s*.423,.065,.657,.012,.033,gold,BRASS);
      tube(point(s*.228,.954,.009),point(0,1.219,.013),.005,.005,walnut,IRON,4);
    }
    tube(point(0,1.219,-.041),point(0,1.219,.044),.031,.024,gold,BRASS,6,true);
    const shape=(h,col,...poly)=>{
      for(let i=2;i<poly.length;i++)for(const [u,v] of [poly[0],poly[i-1],poly[i]])
        V(point(u,v,h),n,u,v,col,CLOTH);
    };
    const rectangle=(a,b,v,w,d,c)=>shape(d,c,[a,v],[b,v],[b,w],[a,w]);
    rectangle(-.268,.268,.156,.846,.056,night);
    // The same pale moon in each print. The cut edges of the middle
    // distance and the foreground have different profiles.
    disc(point(.114,.682,.057),n,.091,ivory,CLOTH,18);
    for(const [d,col,base,rise] of [[.058,haze,.508,.076],[.06,shade,.421,.057]]){
      let y=base;
      for(let i=1;i<=9;i++){
        const next=base+rnd(-rise,rise),u=mix(-.268,.268,(i-1)/9),v=mix(-.268,.268,i/9);
        shape(d,col,[u,.157],[v,.157],[v,next],[u,y]);
        y=next;
      }
    }
    if(chapel){
      rectangle(-.168,-.071,.327,.605,.062,inky);
      shape(.062,inky,[-.183,.606],[-.118,.782],[-.055,.606]);
      rectangle(-.072,.164,.325,.442,.064,inky);
      shape(.064,inky,[-.072,.442],[-.064,.504],[.128,.504],[.183,.442]);
      disc(point(-.121,.565,.065),n,.019,gold,CLOTH,9);
      for(let i=0;i<4;i++){
        const u=i*.05-.045;
        shape(.065,ivory,[u,.366],[u+.017,.366],[u+.017,.409],[u+.009,.429],[u,.409]);
      }
    }else{
      rectangle(-.266,.266,.42,.447,.062,inky);
      for(let i=-2;i<=2;i++){
        const u=.104*i;
        for(const s of [-1,1]){
          const a=u+s*.035;
          shape(.063,inky,[a-.009,.421],[a+.009,.421],[u+s*.051,.205],[u+s*.031,.205]);
          shape(.064,inky,[a-.006,.395],[a+.006,.395],[u-s*.032,.279],[u-s*.044,.279]);
        }
      }
      for(const [a,b] of [[-.203,-.119],[-.114,-.03],[-.025,.059],[.064,.163]]){
        rectangle(a,b,.448,.492,.065,inky);
        for(let i=0;i<3;i++)rectangle(a+.011+i*.022,a+.024+i*.022,.469,.482,.066,ivory);
      }
      shape(.065,inky,[.121,.486],[.137,.527],[.163,.527],[.161,.486]);
    }
    shape(.067,inky,[-.268,.156],[.268,.156],[.268,.289],[.092,.337],[-.268,.266]);
    for(const [u,b,h] of [[-.234,.192,.371],[-.192,.211,.216],[.182,.217,.174],[.219,.205,.36]]){
      shape(.068,inky,[u-.009,b],[u+.01,b],[u,b+h]);
      for(let i=0;i<4;i++){
        const y=b+h*(.38+i*.149),w=.039-.005*i;
        shape(.069,inky,[u-w,y],[u,y+h*.23],[u+w,y]);
      }
    }
    for(const s of [-1,1]){
      const a=s*.153,b=s*.012;
      shape(.07,haze,[a-.008,.157],[a+.008,.157],[b+.002,.258],[b-.002,.258]);
    }
    rectangle(-.086,.086,.114,.121,.057,shade);
  }

  // Fanlight over the closed booking hatch. A pair of brass rails
  // takes the weight of the blind, with a pull cord on its left.
  function ticketSurround(){
    const x=PW+.081,z=ZF+1.765,oak=T(0x553624),brass=T(0xb99663),green=T(0x233730);
    const pt=(u,h,d=.061)=>[x+d,FL+h,z+u];
    for(const s of [-1,1]){
      const a=.352*s;
      post(...pt(a,1.399,.062),.066,.57,.082,green);
      lathe(pt(a,1.105),[[.07,-.035],[.074,-.018],[.066,0],[.066,.043],[.053,.071],[.058,.173],[.058,.192],[.031,.198]],8,brass,BRASS);
      lathe(pt(a,1.539),[[.029,0],[.056,.009],[.054,.089],[.081,.107],[.081,.142],[.058,.15],[.058,.173]],8,brass,BRASS);
      // Carry the brass through the dark post, seating the stop just
      // above the turned foot and returning into the upper collar.
      lathe(pt(a,1.28,.094),[[.016,0],[.013,.037],[.012,.282]],7,brass,BRASS);
      tube(pt(a,1.338,.093),pt(a,1.338,.124),.028,.022,brass,BRASS,8,true);
      box(...pt(a,.936),.07,.191,.065,oak);
      beam(pt(a,.854),pt(a,1.037,.13),.037,.041,oak);
    }
    box(...pt(0,1.734),.143,.047,.938,green);
    box(...pt(0,1.768),.153,.026,.961,brass,BRASS);
    const halfDisc=(r,h,k,col,m)=>{
      const centre=pt(0,h,k);
      const p=i=>pt(r*cos(i*PI/12),h+r*sin(i*PI/12),k);
      for(let i=0;i<12;i++)for(const v of [centre,p(i+1),p(i)])V(v,X,v[2],v[1],col,m);
    };
    halfDisc(.432,1.78,.051,oak,WOOD);
    halfDisc(.372,1.78,.054,T(0x732627),CLOTH);
    arc(pt(0,1.779),Y,Z,.418,-PI/2,PI/2,.019,brass,BRASS,12);
    for(let i=1;i<8;i++){
      const angle=i*PI/8;
      const q=r=>pt(cos(angle)*r,1.778+sin(angle)*r,.067);
      tube(q(.092),q(.382),.017,.009,brass,BRASS,5);
    }
    halfDisc(.121,1.782,.087,brass,BRASS);
    const pin=pt(.452,1.73,.1);
    tube(pin,at(pin,Y,-.521),.006,.006,T(0x866039),CLOTH,4);
    lathe(at(pin,Y,-.652),[[0,0],[.031,.01],[.011,.088],[.022,.117],[.006,.148]],6,claret,CLOTH);
  }

  // A uniform left hanging by the shutter. Its shoulders sag away
  // from the middle hook. Follow the folds down to the uneven hem.
  function stationCoat(){
    const p=(u,h,d)=>[PW+.08+d,FL+h,ZF+.819+u];
    const oak=T(0x4a3020),brass=T(0xb28a4f),cloth=T(0x2f4542),dark=T(0x1b2524);
    box(...p(0,2.105,.021),.05,.126,1.014,oak);
    box(...p(0,2.17,.026),.067,.026,1.057,mul(oak,1.33));
    for(const u of [-.389,0,.389]){
      tube(p(u,2.096,.042),p(u,2.096,.058),.045,.041,brass,BRASS,8,true);
      const peg=[[2.103,.049],[2.085,.091],[2.022,.106],[2.008,.143],[2.033,.17],[2.069,.173]].map(([h,d])=>p(u,h,d));
      farSweep(peg,[.018,.014,.012,.01,.012,.016],6,brass,BRASS);
      lathe(peg[5],[[.014,-.007],[.019,.01],[.009,.024],[0,.026]],6,agedGold,BRASS);
    }
    const rows=[[2.028,.081,0,.117],[1.908,.22,-.007,.138],[1.726,.196,-.011,.145],
      [1.49,.17,.003,.079],[1.321,.187,.016,.078],[.893,.235,.037,.149]];
    const ribs=[-.98,-.821,-.613,-.43,.018,.338,.581,.809,.99];
    const folds=[-.07,-.042,.001,-.021,.009,-.01,.004,-.053,-.078];
    const panel=rows.map(([h,w,drift,d],j)=>ribs.map((u,i)=>
      p(u*w+drift,h-(j===5?.046*u+.023*sin(9*u):0),d+folds[i]*(j===3||j===4?.741:1))));
    const quad=(a,b,c,d,col,out=X)=>{
      const n=norm(cross(sub(c,a),sub(d,b)));
      face(a,b,c,d,dot(n,out)<0?mul(n,-1):n,col,CLOTH,hypot(...sub(b,a)),hypot(...sub(d,a)));
    };
    const back=r=>[PW+.099,r[1],r[2]];
    for(let j=1;j<rows.length;j++){
      const a=panel[j-1],b=panel[j];
      for(let i=1;i<ribs.length;i++)quad(a[i-1],a[i],b[i],b[i-1],cloth);
      for(const i of [0,8])quad(a[i],back(a[i]),back(b[i]),b[i],dark,i?Z:mul(Z,-1));
      const q=t=>at(lerp(a[4],b[4],t),X,.003);
      quad(at(q(0),Z,-.008),q(0),q(1),at(q(1),Z,-.008),dark);
      for(const h of [1.679,1.565,1.451,1.337,1.223])if(h<a[4][1]-FL&&h>=b[4][1]-FL){
        const button=q((a[4][1]-FL-h)/(a[4][1]-b[4][1]));
        tube(at(button,X,-.006),at(button,X,.009),.014,.011,brass,BRASS,7,true);
      }
    }
    for(const row of [panel[0],panel.at(-1)])for(let i=1;i<row.length;i++)
      quad(row[i-1],row[i],back(row[i]),back(row[i-1]),dark,row===panel[0]?Y:mul(Y,-1));
    for(const s of [-1,1]){
      const pt=(u,h,d)=>p(s*u,h,d);
      // Slanted pocket flaps follow the creases in the skirt.
      const pocket=(i,h,d)=>{
        const k=4+i*s;
        return at(lerp(panel[4][k],panel[5][k],.11+.028*i+h),X,d);
      };
      for(let i=1;i<=2;i++)
        quad(pocket(i,0,-.002),pocket(i+1,0,-.002),pocket(i+1,.079,.005),pocket(i,.079,.005),mul(cloth,.65));
      // Hang the sleeves flat against the wall, even where the
      // player can look straight at them at eye level.
      const cuff=s<0?.226:.256;
      const arm=[pt(.122,1.89,.055),pt(.224,1.845,.081),pt(.267,1.61,.069),pt(.265,1.462,.052),
        pt(cuff,1.32+.016*s,.055),pt(cuff-.008,1.261+.016*s,.076),pt(cuff-.009,1.25+.016*s,.079)];
      farSweep(arm,[.061,.076,.057,.044,.043,.044,0],8,i=>i>=4?dark:cloth,CLOTH);
      tube(arm[4],lerp(arm[4],arm[5],.193),.046,.046,claret,CLOTH,8);
      // Velvet collar with a brass stud on each lapel.
      const a=pt(.076,2.019,.111),b=pt(.141,1.901,.164),c=pt(.015,1.729,.163),d=pt(.012,1.932,.157);
      quad(a,b,c,d,claret);
      const pin=lerp(lerp(a,c,.46),b,.245);
      tube(at(pin,X,-.003),at(pin,X,.007),.015,.011,agedGold,BRASS,6,true);
    }
  }

  function waitingRoomFittings(cream,brown){
    const mid=(ZF+ZB)/2;
    waitingRoomPrint(mid-.855,true);
    waitingRoomPrint(mid+.855,false);
    ticketSurround();
    aside(farSeed('rail/uniform'),stationCoat);
    // The shade is stitched in burgundy with hanging amber prisms.
    // Reuse the original lamp's light and leave the wick exposed.
    const lamp=[X0+6.7,FL+2.45,mid],brass=T(0xbf944f);
    const q=(a,r,h)=>add(lamp,[r*cos(a),h,r*sin(a)]);
    for(let i=0;i<16;i++){
      const a=i*TAU/16,b=(i+1)*TAU/16;
      const foot=q(a,.363,.214);
      tube(foot,q(b,.363,.214),.011,.011,claret,CLOTH,4);
      tube(foot,q(a,.07,.385),.008,.007,brass,BRASS,4);
      tube(foot,q(a,.363,.157),.005,.005,brass,BRASS,4);
      lathe(q(a,.363,.157),[[0,-.066],[.017,-.027],[.009,0],[0,.006]],5,T(0xfebb67,.61),LAMP);
    }
    const iron=T(0x201e1c),gold=agedGold;
    const [x,z]=STOVE;
    // The stove's glazed footplate, hand rails and scuttle bail.
    for(const s of [-1,1]){
      box(x+s*.426,FL+.014,z,.018,.01,.87,gold,BRASS);
      box(x,FL+.015,z+s*.426,.834,.013,.013,gold,BRASS);
      const pt=a=>[x+s*.298*cos(a),FL+.666,z+.298*sin(a)];
      for(const angle of [-.969,.969])tube(pt(angle),lerp(pt(angle),[x,FL+.666,z],.19),.016,.016,iron,IRON,6);
      arc([x,FL+.666,z],mul(X,s),Z,.298,-.969,.969,.014,brass,BRASS,8);
    }
    const c=[x-.25,FL+.245,z-.75];
    arc(c,X,Y,.182,0,PI,.009,iron,IRON,9);
    for(const s of [-1,1])tube(at(c,X,s*.154),at(c,X,s*.191),.019,.017,brass,BRASS,6,true);
    // A crooked cane handle, ferrule and narrow gilt bands on the
    // umbrella left by the entrance.
    const ux=X0+5.9,uz=ZF+.3;
    arc([ux+.016,FL+1.02,uz+.02],X,Y,.054,0,PI,.012,brown,WOOD,8);
    tube([ux-.038,FL+1.02,uz+.02],[ux-.038,FL+.997,uz+.02],.012,.013,gold,BRASS,6,true);
    const stand=[ux,FL,uz];
    for(const h of [.045,.407])lathe(stand,[[.098,h],[.106,h+.005],[.106,h+.015],[.098,h+.019]],10,gold,BRASS);
    lathe(stand,[[.096,.503],[.106,.508],[.106,.519],[.087,.523],[.086,.516]],10,gold,BRASS);
    for(let i=0;i<6;i++){
      const a=i*TAU/6,p=h=>add(stand,[.103*cos(a),h,.103*sin(a)]);
      tube(p(.05),p(.42),.009,.009,iron,IRON,4);
    }
    // A double moulding and corner stops on the door facing the stove.
    for(const z of [ZF,ZB]){
      const d=z===ZF?1:-1,pt=(u,h,k)=>[X0+6.7+u,FL+h,z+d*k];
      box(...pt(0,2.317,.126),1.375,.118,.097,brown);
      box(...pt(0,2.394,.131),1.44,.047,.12,cream);
      box(...pt(0,2.343,.18),1.381,.015,.017,gold,BRASS);
      for(const s of [-1,1])for(const h of [.139,.796,1.962])
        box(...pt(s*.557,h,.163),.101,.053,.056,brown);
    }
  }

  // Steps of spindle wound wick, cut glass chimneys and rubbed metal
  // cups on a little service rack. The rack is on the walled side of
  // the oil drum and leaves the door and ladder free.
  function wickRack(cream,brown){
    const x=PX+.426,y=FL+1.567,z=ZB-.128;
    const green=T(0x2b3b37),iron=T(0x2b2a27),brass=T(0xb28e53);
    const pt=(u,h,d=.083)=>[x+u,y+h,z-d];
    box(...pt(0,-.043,.106),.623,.068,.307,brown);
    box(...pt(0,-.023,.264),.631,.043,.017,brass,BRASS);
    for(const s of [-1,1]){
      post(...pt(s*.249,.017,-.011),.078,.92,.075,green);
      beam(pt(s*.249,-.318,.024),pt(s*.249,-.063,.236),.031,.043,iron,IRON);
    }
    for(const u of [-.186,-.041]){
      const base=pt(u,-.012,.133);
      lathe(base,[[.061,0],[.068,.041],[.051,.087],[.037,.128],[.052,.136],[0,.14]],8,iron);
      lathe(base,[[.032,.132],[.046,.229],[.023,.293],[.019,.354],[.027,.364]],8,T(0x716050),GLASS);
      lathe(base,[[.048,.092],[.055,.096],[.05,.112],[.04,.115]],8,brass,BRASS);
    }
    const spool=pt(.142,-.011,.16);
    lathe(spool,[[.071,0],[.072,.025],[.033,.038],[.033,.167],[.067,.181],[.067,.201],[0,.207]],8,brown,WOOD);
    for(let j=0;j<7;j++){
      const h=.038+j*.018;
      lathe(spool,[[j?.048:.03,h],[.052,h+.009],[j<6?.048:.03,h+.018]],6,cream,CLOTH);
    }
    tube(pt(-.282,.479),pt(.282,.479),.017,.017,brass,BRASS,6,true);
    for(const u of [-.242,.242])tube(pt(u,.479,.007),pt(u,.479),.021,.021,iron,IRON,5);
    const p=(u,h,t)=>[PX+.108+t,FL+h,ZB-1.682+u];
    box(...p(0,1.929,.013),.091,.167,1.041,brown);
    for(let i=0;i<4;i++){
      const u=(i-1.5)*.238;
      tube(p(u,1.936,.058),p(u,1.879,.164),.014,.013,iron,IRON,5);
      tube(p(u,1.879,.164),p(u,1.913,.186),.013,.015,brass,BRASS,5,true);
      if(i===1)continue;
      const radius=.082+.006*i;
      for(let j=0;j<(i===0?3:1);j++)
        arc(p(u,1.88-radius,.154+j*.01),Y,Z,radius,0,TAU,.008,i===0?cream:iron,i===0?CLOTH:IRON,9);
      if(i!==0)disc(p(u,1.88-radius,.154),X,radius-.007,i===2?claret:green,CLOTH,10);
    }
  }

  function waitingRoomDetails(cream,brown){
    const mid=(ZF+ZB)/2,x=PX-.08,gold=T(0xb48d51),iron=T(0x242424),green=T(0x344b46);
    // The old regulator has stopped with its pendulum in sight.
    const p=(u,h,d)=>[x-d,FL+h,mid+u];
    box(...p(0,1.798,.024),.08,.66,.442,brown);
    box(...p(0,1.836,.072),.019,.517,.326,T(0x161518),CHAR);
    box(...p(0,1.476,.062),.152,.08,.52,mul(brown,1.38));
    box(...p(0,1.416,.033),.101,.049,.366,gold,BRASS);
    for(const s of [-1,1]){
      const u=s*.19;
      post(...p(u,1.82,.084),.059,.631,.056,mul(brown,1.37));
      for(const h of [1.548,2.066])lathe(p(u,h,.084),[[.041,0],[.042,.023],[.032,.052]],6,gold,BRASS);
    }
    tube(p(0,2.08,.093),p(-.029,1.698,.093),.011,.009,gold,BRASS,5);
    tube(p(-.029,1.698,.086),p(-.029,1.698,.118),.101,.086,gold,BRASS,12,true);
    tube(p(-.029,1.698,.116),p(-.029,1.698,.133),.044,.027,brown,WOOD,8,true);
    box(...p(0,2.083,.066),.142,.089,.46,brown);
    for(let i=0;i<12;i++){
      const a=i*TAU/12,u=.254*cos(a),h=2.35+.254*sin(a);
      tube(p(u,h,.002),p(u,h,.032),.022,.015,gold,BRASS,5,true);
    }
    // Cream picture rail with dark returns below the ceiling.
    for(const [h,w,col] of [[2.732,.073,green],[2.804,.037,gold],[2.968,.102,brown]]){
      for(const a of [PW+.098,PX-.098])box(a,FL+h,mid,.056,w,3.8,col);
      for(const z of [ZF+.124,ZB-.124])box((PW+PX)/2,FL+h,z,PX-PW-.252,w,.061,col);
    }
    for(const s of [-1,1]){
      const u=X0+6.7+s*.558;
      for(const [z,side] of [[ZF,1],[ZB,-1]]){
        post(u,FL+1.037,z+side*.129,.073,2.072,.047,cream);
        box(u,FL+2.164,z+side*.13,.148,.158,.073,brown);
        tube([u,FL+2.164,z+side*.159],[u,FL+2.164,z+side*.184],.041,.027,gold,BRASS,7,true);
      }
    }
    // An abandoned case under the rear sash, and a mourning bonnet
    // turned over beside the glove on the long bench.
    travelCase(PW+1.052,FL+.458,ZB-.342,.611,.274,.301,-1,T(0x623427));
    const hat=[x-.277,FL+.458,mid+1.051];
    lathe(hat,[[.142,0],[.171,.02],[.121,.025],[.114,.118],[.099,.143],[0,.145]],12,T(0x1f191c),CLOTH);
    lathe(at(hat,Y,.038),[[.126,0],[.123,.036]],12,claret,CLOTH);
    driedRose(add(hat,[-.126,.069,.022]),.04);
    travelCase(X0+3.18,P+.036,ZF-.338,.792,.347,.413,-1,T(0x4c3726));
    travelCase(X0+3.14,P+.392,ZF-.337,.593,.244,.306,-1,T(0x492029));
    farBox(X0+2.78,X0+3.58,ZF-.562,ZF-.118,P-1,P+.66);
    // Refreshment shelf and stove. All stove metal follows its
    // changing radius from the ash pan to the chimney.
    const [sx,sz]=STOVE,fire=T(0xff8c38,.63);
    for(const [h,r,t,k] of [[.226,.241,.242,14],[.579,.273,.277,14],[.755,.247,.224,14],
      [.944,.074,.074,8],[2.807,.074,.074,8]])
      lathe([sx,FL+h,sz],[[r-.002,0],[r+.012,.006],[t+.012,.022],[t-.002,.031]],k,mul(gold,.75),BRASS);
    lathe([sx,FL+2.91,sz],[[.078,0],[.124,.031],[.144,.081],[.144,.102]],10,iron,IRON);
    tube([sx,FL+.426,sz-.24],[sx,FL+.426,sz-.299],.14,.114,iron,IRON,10,true);
    disc([sx,FL+.426,sz-.301],[0,0,-1],.09,fire,LAMP,12);
    for(let j=-1;j<=1;j++)box(sx+j*.044,FL+.43,sz-.304,.012,.184,.017,iron,IRON);
    const handle=Array.from({length:7},(_,i)=>{
      const a=(.305+i*.065)*PI;
      return [sx-.25+.182*cos(a),FL+.245+.182*sin(a),sz-.75];
    });
    farSweep(handle,[.006,.015,.016,.016,.016,.015,.006],6,brown,WOOD);
    skip(18);
    farLight([sx-.22,FL+.393,sz-.327],[1.11,.393,.087],3.27);
    // A small bracket holds the fire irons together beside the stove.
    box(sx+.43,FL+.061,sz-.441,.159,.12,.108,iron,IRON);
    for(const dx of [.36,.42])arc([sx+dx,FL+(dx===.36?.771:.721),sz-.48],X,Y,.024,0,TAU,.006,gold,BRASS,7);
  }
  // Raised panels beneath the tall sashes. Each bevel starts at
  // the previous cut, including at the four mitres.
  function stationApron(x,z,side){
    const p=(u,h,d)=>[x+u,FL+.434+h,z+side*d];
    const ring=(w,h,d)=>[p(-w,-h,d),p(w,-h,d),p(w,h,d),p(-w,h,d)];
    let outer=ring(.556,.254,.032);
    for(const [w,h,d,c] of [[.551,.249,.086,0x34221b],[.541,.239,.096,0x805738],
      [.516,.214,.096,0x632f27],[.49,.188,.064,0x754533],[.451,.149,.081,0x603528]]){
      const inner=ring(w,h,d);
      for(let i=0;i<4;i++){
        const j=(i+1)%4,a=outer[i],b=outer[j],v=sub(inner[i],a),u=sub(b,a);
        face(a,b,inner[j],inner[i],norm(mul(cross(u,v),side)),T(c),WOOD,hypot(...u),hypot(...v));
      }
      outer=inner;
    }
    face(...outer,mul(Z,side),T(0x583125),WOOD,.902,.298);
  }

  // A pair of lit enamel lamps indicate the ends of the canopy. The
  // existing light selection covers them along with the stove and platform.
  function stationTrim(cream,brown){
    const metal=T(0x262324),gold=T(0xac8552),green=T(0x294038),mid=(ZF+ZB)/2;
    for(const [x,side] of [[X0,-1],[X1,1]]){
      const pt=(k,h,z=mid)=>[x+side*k,FL+h,z];
      // Ventilated fanlight with an open radial grille in the gable.
      const cy=3.56,nrm=mul(X,side);
      tube(pt(.032,cy),pt(.106,cy),.442,.4,brown,WOOD,20,true);
      disc(pt(.11,cy),nrm,.336,T(0x130e0b),CHAR,20);
      for(let j=-3;j<=3;j++){
        const h=j*.082,w=sqrt(.33**2-h*h);
        beam(pt(.121,cy+h,mid-w),pt(.121,cy+h,mid+w),.033,.043,green,WOOD);
      }
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        tube(pt(.147,cy),pt(.147,cy+.347*cos(a),mid+.347*sin(a)),.015,.012,metal,IRON,5);
      }
      tube(pt(.105,cy),pt(.166,cy),.073,.054,gold,BRASS,9,true);
      box(x+side*.093,EAVES-.13,mid,.145,.1,ZB-ZF+.22,green);
      box(x+side*.107,EAVES-.056,mid,.18,.05,ZB-ZF+.29,cream);
      for(const e of [-1,1]){
        const z=mid+e*1.44;
        post(x+side*.072,FL+1.922,z,.105,2.05,.137,brown);
        beam(pt(.1,2.86,z),pt(.1,2.42,z-e*.43),.078,.086,brown,WOOD,X);
        const vent=pt(.118,1.99,z);
        tube(vent,at(vent,nrm,.026),.032,.028,gold,BRASS,6,true);
        for(let j=1;j<9;j++){
          const u=e*j*.255;
          post(x+side*.12,roofY(u)-.168,mid+u,.046,.26,.111,brown);
        }
      }
      // The level rail over the fire buckets carries the lamp bracket.
      const z=mid-.09,h=2.68,g=pt(.56,h-.358,z),p=(k,y)=>pt(k,y,z);
      post(x+side*.091,FL+2.39,z,.081,.689,.132,green);
      tube(p(.118,h),p(.68,h),.021,.016,metal,IRON,6,true);
      arc(p(.489,h-.366),mul(X,-side),Y,.367,0,PI/2,.014,metal,IRON,8);
      tube(p(.56,h),p(.56,h-.14),.012,.013,metal,IRON,5);
      box(g[0],g[1],g[2],.18,.266,.18,T(0xffc282,1.3),LAMP);
      for(const e of [-1,1])for(const f of [-1,1])
        post(g[0]+e*.096,g[1],z+f*.096,.018,.28,.018,metal,IRON);
      tube(at(g,Y,.134),at(g,Y,.242),.17,.026,metal,IRON,4,true,PI/4);
      tube(at(g,Y,-.158),at(g,Y,-.131),.137,.167,metal,IRON,4,true,PI/4);
      lathe(at(g,Y,-.233),[[0,0],[.041,.044],[.022,.055],[.049,.08]],7,gold,BRASS);
      farLight(g,[2.42,1.28,.63],7);
      // Worn vent shutters over the service wall, clear of the buckets.
      for(const e of [-1,1]){
        const a=mid+e*.785;
        box(x+side*.074,FL+2.183,a,.071,.596,.757,green,WOOD);
        for(let j=0;j<6;j++)beam(pt(.132,1.98+j*.08,a-.314),pt(.132,1.98+j*.08,a+.314),.073,.065,mul(green,1.52),WOOD,Y,side*.41);
        box(x+side*.11,FL+2.512,a,.155,.065,.846,cream);
        box(x+side*.12,FL+1.857,a,.178,.067,.868,brown);
      }
      // Continue the panel moulding around both gable ends beneath
      // the bucket rail. The dropped castings return into the plinth.
      for(const [h,t,col] of [[.111,.137,brown],[.719,.023,gold],[.786,.061,claret]])
        box(x+side*.084,FL+h,mid,.062,t,3.912,col);
      for(let j=0;j<7;j++)post(x+side*.081,FL+.446,mid+(j-3)*.608,.05,.534,.086,green);
      // The watering apron is sloped back down to the level of the
      // platform. Offset the joints so there is no repeated grid.
      for(let i=0;i<3;i++){
        const a=.141+i*.562,b=a+.549,h=.036-i*.009;
        for(let d=.26;d<4;){
          const l=min(4-d,rnd(.527,.887)),w=l-min(.013,.22*l);
          box(x+side*(a+b)*.5,P+h-.025,ZF+d+l*.5,b-a,.05,w,vary(T(0x64615c),.7,1.14),SLATE);
          d+=l;
        }
      }
      // Shallow banks of windblown snow below the fence and in the
      // sheltered corners, giving way to sedge along the worn edge.
      for(let i=0;i<9;i++){
        const u=x+side*rnd(.25,2.846),v=ZB+rnd(-.141,.019);
        lump([u,farGround(u,v)+.002,v],[rnd(.161,.313),rnd(.056,.117),rnd(.136,.257)],
          vary(T(0xaeb0b0),.76,.96),PLASTER,6,2,.187);
        if(i%3===0)sedge(u,v-.134,.193);
      }
      // Tapered iron drain grate set slightly above the flags.
      const gx=x+side*1.567,gz=mid-.771;
      box(gx,P+.024,gz,.341,.009,.604,T(0x171614),CHAR);
      for(let j=-2;j<=2;j++)box(gx+j*.066,P+.036,gz,.033,.017,.595,metal,IRON);
      for(const s of [-1,1])box(gx,P+.034,gz+s*.304,.374,.023,.035,metal,IRON);
    }
    // Narrow brass line and burgundy bead below the weatherboard rail.
    // Follow the same cuts as the waist rail, even at the lamp-room door.
    for(const [z,side,list] of [[ZF,-1,FRONT],[ZB,1,BACK]]){
      const holes=list.filter(([,,h])=>h===FL).map(([a,b])=>[(a-.07)/(X1-X0),(b+.07)/(X1-X0)]);
      for(const [y,h,c,m] of [[.787,.062,claret,WOOD],[.74,.013,gold,BRASS]])
        board([X0,FL+y,z+side*.076],[X1,FL+y,z+side*.076],mul(Y,h),mul(Z,.04),c,holes,m);
      for(const [a,b,y0,y1] of list){
        if(y0===FL){
          // A fluted pediment and two ceramic rosettes over the doors.
          for(const s of [-1,1]){
            const q=[X0+(a+b)/2+s*((b-a)/2+.064),y1+.081,z+side*.115];
            tube(q,at(q,Z,.037*side),.044,.036,gold,BRASS,8,true);
          }
          box(X0+(a+b)/2,y1+.147,z+side*.123,b-a+.326,.061,.133,green);
          aside(seed,()=>{
            // A turned button between two reeds at the door head.
            const p=(u,d)=>[X0+(a+b)/2+u,y1+.067,z+side*d];
            for(const s of [-1,1])tube(p(s*.046,.127),p(s*((b-a)/2-.049),.127),.017,.013,green,WOOD,6,true);
            tube(p(0,.115),p(0,.15),.058,.05,green,WOOD,10,true);
            tube(p(0,.148),p(0,.163),.037,.019,gold,BRASS,8,true);
          });
        }else if(y1-y0>1.2){
          // Carry each iron glazing bar onto the actual crossrail.
          const x=X0+(a+b)*.5,zz=z-.02+side*.026,rail=(3*y1+y0)/4-.035;
          for(const e of [-1,1]){
            plumbBeam([x,y1-.064,zz],[x+e*.444,rail,zz],.025,.022,green);
            beam([x+e*.438,y1-.07,zz],[x+e*.18,rail,zz],.026,.025,green,WOOD,Z);
          }
          stationApron(x,z,side);
        }
      }
    }
    // Enamel rain hood and brass frame on the letter box.
    const x=X0+.55,z=ZF-.5;
    box(x,P+1.492,z,.301,.035,.241,metal,IRON);
    box(x,P+1.42,z-.123,.192,.014,.055,gold,BRASS);
    box(x,P+1.26,z-.104,.162,.111,.012,gold,BRASS);
    box(x,P+1.26,z-.111,.131,.082,.006,T(0xc9bfab),CLOTH);
    for(let i=0;i<3;i++)box(x,P+1.242+i*.019,z-.115,.092,.004,.003,brown,IRON);
    // Two suspended flower troughs, behind the pillars and well clear
    // of the doorways. Last year's dry stems bow beneath the sill.
    for(const [x,z,sd] of [[X0+1.8,ZF,-1],[X0+4.6,ZB,1]]){
      const p=(u,y,v)=>[x+u,FL+y-.123,z+v*sd];
      box(...p(0,.838,.217),.923,.184,.204,green);
      box(...p(0,.94,.217),.965,.026,.228,cream);
      box(...p(0,.958,.217),.9,.016,.185,T(0x3b2e26),ROCK);
      for(const e of [-1,1]){
        const u=e*.322;
        beam(p(u,.538,.04),p(u,.749,.305),.026,.028,metal,IRON);
        beam(p(u,.765,.05),p(u,.765,.315),.031,.028,metal,IRON);
        post(...p(u,.837,.324),.036,.189,.016,metal,IRON);
        tube(p(u,.879,.328),p(u,.879,.344),.012,.011,gold,BRASS,5,true);
      }
      for(let i=0;i<17;i++){
        const u=rnd(-.435,.435),q=p(u,.96,.236),tip=p(u+rnd(-.112,.112),rnd(1.04,1.25),rnd(.211,.305));
        tube(q,tip,.005,.002,T(0x604831),BARK,3);
        const leaf=lerp(q,tip,.54),v=dir(i*2.4,.317),e=norm(cross(v,Y)),mid=at(leaf,v,.047);
        face(leaf,at(mid,e,.016),at(mid,v,.044),at(mid,e,-.016),norm(cross(e,v)),T(0x64503c),CLOTH,.094,.03);
        if(i%5===0){
          lump(tip,[.014,.027,.014],claret,CLOTH,4,2,.17);
          for(let j=0;j<6;j++){
            const a=i+j*PI/3,point=k=>at(tip,dir(a+k*.49,.53),k?.026:.038);
            face(at(tip,Y,-.011),point(-1),point(0),point(1),norm(dir(a+PI,1)),mul(claret,1+.29*cos(a)),CLOTH,.03,.03);
          }
        }
      }
    }
  }

  // The slate roof: courses of slates on dark boards, a ridge of half-round tiles, boarded
  // gables with bargeboards and finials, gutters, the office chimney and the stove's flue.
  const WALL_HALF=(ZB-ZF)/2,OVER=.45,RIDGE=EAVES+.05+1.5,PITCH=1.5/WALL_HALF;
  const roofY=dz=>RIDGE-PITCH*abs(dz);
  function roof(cream,brown){
    const mid=(ZF+ZB)/2,half=WALL_HALF+OVER,eaveY=roofY(half),slate=T(0x383b41),pipe=T(0x2a2724);
    const run=hypot(half,RIDGE-eaveY);
    for(const side of [-1,1]){
      const down=norm([0,-(RIDGE-eaveY),side*half]),nrm=norm([0,half,side*(RIDGE-eaveY)]);
      block(add([(X0+X1)/2,(RIDGE+eaveY)/2,mid+side*half/2],mul(nrm,-.03)),[X1-X0+.9,0,0],mul(down,run),mul(nrm,.025),T(0x1c1815),WOOD);
      for(let t=.08;t<run-.05;t+=.215){
        const p=add([0,RIDGE,mid],mul(down,run-t));
        for(let x=X0-.45;x<X1+.45;){
          const l=min(X1+.45-x,rnd(1.2,3.6)),gap=rnd()<.06;
          if(!gap){
            // The old roof read as a handful of long, coplanar stripes.
            // Lap short slates over the course below, leaving the black
            // underlay visible through the narrow joints.
            const lift=.03+rnd(-.004,.004),col=vary(slate,.75,1.2),count=max(1,Math.round(l/.34));
            const q=(u,y,h)=>at(at([x+u,p[1],p[2]],down,y),nrm,h);
            const s0=rnd(0,8),t0=rnd(0,8);
            for(let j=0;j<count;j++){
              const a=l*j/count,b=l*(j+1)/count-.006;
              if(b<=a)continue;
              const c=mul(col,.82+.36*farHash(floor((x+a)*71),floor(t*17)));
              face(q(a,.146,lift),q(b,.146,lift),q(b,-.154,.004),q(a,-.154,.004),nrm,c,SLATE,b-a,.3,s0+a,t0);
            }
            face(q(0,.146,lift),q(l,.146,lift),q(l,.146,.003),q(0,.146,.003),down,mul(col,.54),SLATE,l,.028,s0,t0);
          }
          x+=l+(gap?rnd(.25,.6):0);
        }
      }
      // A few slates slipped down the roof.
      for(let i=0;i<3;i++){
        const p=add([rnd(X0,X1),RIDGE,mid],mul(down,run-rnd(.4,run-.6)));
        block(add(p,mul(nrm,.036)),add(mul(X,.26),mul(down,.022)),mul(down,.4),mul(nrm,.016),vary(slate,.8,1.2),SLATE);
      }
      // Fascia and gutter along the eaves, a downpipe at each end of the wall.
      // On the platform side the canopy meets this edge. Keep the
      // drip board and gutter clear of the soffit below.
      const ez=mid+side*half,fascia=side<0?.135:.18,gutterY=eaveY-(side<0?.072:.12);
      box((X0+X1)/2,eaveY+.01-fascia/2,ez+side*.02,X1-X0+.9,fascia,.03,vary(cream,.75,.9),WOOD);
      tube([X0-.45,gutterY,ez+side*.08],[X1+.45,gutterY,ez+side*.08],.06,.06,pipe,IRON,6);
      for(const x of [X0+.15,X1-.15]){
        const wz=mid+side*(WALL_HALF+.07);
        tube([x,gutterY,ez+side*.08],[x,eaveY-.55,wz],.038,.038,pipe,IRON,6);
        const butt=side===1&&x===X0+.15;
        const stop=butt?farGround(X0+.55,ZB+.5)+1.141:P+.12;
        tube([x,eaveY-.55,wz],[x,stop,wz],.038,.038,pipe,IRON,6);
        aside(farSeed('rail/drain'),()=>{
          if(butt){
            tube([x,stop,wz],[X0+.55,stop-.161,ZB+.49],.039,.039,pipe,IRON,6);
            tube([X0+.55,stop-.161,ZB+.49],[X0+.55,stop-.304,ZB+.49],.039,.045,pipe,IRON,6);
          }
          for(const h of [FL+.323,FL+1.362,FL+2.129])if(h>stop)
            box(x,h,wz-side*.023,.116,.049,.143,pipe,IRON);
        });
      }
    }
    // Snow held along the eaves where it has not yet slid off, its lip hung over the gutter.
    aside(farSeed('rail/roof snow'),()=>{
      for(const side of [-1,1]){
        const down=norm([0,-(RIDGE-eaveY),side*half]),nrm=norm([0,half,side*(RIDGE-eaveY)]),off=rnd(0,50);
        const count=52,body=[[-.03,-.02],[-.075,.028],[-.035,.078],[.12,.092],[.62,.074],[1,-.014]];
        const lies=(i,x)=>smooth(.4,.64,farFbm(x*.42+off,off,3))*min(1,i/2,(count-i)/2);
        snowSheet(count,body.length-1,(i,j)=>{
          const x=mix(X0-.44,X1+.44,i/count),k=lies(i,x);
          const top=.12+k*(1.15+.7*(farNoise(x*1.7,off)-.5)),[t,h]=body[j];
          const o=add([x,RIDGE,mid],mul(down,run-(j<3?t*k:t*top)));
          return at(o,nrm,mix(-.02,h*(.8+.4*farNoise(x*2.3,j+off)),k));
        },(i,j)=>lies(i,mix(X0-.44,X1+.44,i/count))*[.5,.8,1,1,.8,0][j],{under:[.05,.054,.062],up:nrm});
        // The other side drops its melt on the canopy.
        if(side>0)for(let i=0;i<9;i++){
          const x=rnd(X0,X1-.6);
          for(let j=0;j<4;j++)icicle(add([x+j*rnd(.09,.16),RIDGE-.13,mid],mul(down,run+.05)),rnd(.1,.55),rnd(.008,.022));
        }
      }
    });
    // The ridge, in half-round tiles.
    for(let x=X0-.45;x<X1+.45;x+=.45)tube([x,RIDGE+.02,mid],[min(x+.44,X1+.45),RIDGE+.02,mid],.085,.085,vary(T(0x45484d),.8,1.1),SLATE,6);
    // Gables: upright boards, bargeboards and a finial at each apex.
    for(const [x,side] of [[X0,-1],[X1,1]]){
      for(let z=ZF-.05;z<ZB+.05;z+=.18){
        const h=roofY(z+.09-mid)-EAVES;
        if(h>.05){
          // Tuck the downhill corner under the sheathing, behind the verge.
          const height=max(.015,h-PITCH*.085-.027);
          box(x+side*.035,EAVES+height/2-.02,z+.09,.025,height,.17,vary(cream,.75,1.05),PAINT);
        }
      }
      for(const sd of [-1,1])plumbBeam([x+side*.12,RIDGE+.02,mid],[x+side*.12,eaveY-.02,mid+sd*half],.24,.04,vary(brown,.85,1));
      post(x+side*.12,RIDGE+.25,mid,.07,.6,.07,vary(brown,.85,1),WOOD);
      lathe([x+side*.12,RIDGE+.425,mid],[[.026,.008],[.08,0],[.061,.062],[.083,.137],[.039,.22],[.057,.248],[0,.43]],7,pipe,IRON);
    }
    // The office chimney: a brick stack through the roof with two pots.
    const cx=X0+1.6,cz=mid-.6,top=RIDGE+1.1;
    aside(farSeed('rail/stack'),()=>{
      box(cx,(EAVES+top)/2,cz,.603,top-EAVES+.024,.441,T(0x382727),ROCK);
      const y=roofY(cz-mid);
      block([cx,y+.057,cz],[.772,0,0],[0,.082,0],[0,(roofY(cz-mid+.315)-roofY(cz-mid-.315)),.63],pipe,IRON);
    });
    for(let y=EAVES+.4;y<top;y+=.075)box(cx,y,cz,.62,.07,.46,vary(T(0x5e3326),.65,1.2),ROCK);
    box(cx,top+.06,cz,.72,.12,.56,vary(T(0x4a2a21),.8,1),ROCK);
    for(const dx of [-.15,.15])lathe([cx+dx,top+.12,cz],[[.1,0],[.09,.3],[.075,.36],[.093,.37],[.095,.4],[.055,.4],[.054,.27],[0,.26]],9,vary(T(0x6b3a28),.8,1.1),ROCK);
    // The stove's flue, out through the slates under its cowl.
    const [fx,fz]=STOVE,fy=roofY(fz-mid);
    tube([fx,FL+2.999,fz],[fx,fy+.9,fz],.075,.075,T(0x23211f),IRON,8);
    // Leave a draught gap under the rain cap, held on three iron straps.
    aside(farSeed('rail/rain-cap'),()=>{
      for(let j=0;j<3;j++){
        const u=dir(j*TAU/3);
        beam(at([fx,fy+.843,fz],u,.071),at([fx,fy+.927,fz],u,.174),.018,.031,pipe,IRON);
      }
    });
    lathe([fx,fy+.9,fz],[[0,0],[.18,0],[.16,.04],[.04,.18],[0,.2]],8,T(0x23211f));
    lathe([fx,fy,fz],[[.2,0],[.1,.05],[.08,.08]],8,T(0x3a3632));
  }

  // One board of the valance, hung from p with its face across u. Shoulders are cut in at
  // the foot, and the tongue below them runs down to a point, picked out in dark red under
  // the gilt bead. A board broken short has lost its tongue.
  function daggerBoard(p,u,w,h,cream){
    const n=norm(cross(u,Y)),whole=h>.45,c=vary(cream,.84,1.05),tip=vary(cream,1,1.2),off=rnd(0,9);
    const cut=whole?[[1,0],[1,h-.15],[.64,h-.122],[.64,h-.079],[.36,h-.032],[.04,h]]:[[1,0],[1,h-.03],[.3,h]];
    const pt=(k,s,d)=>at(at(at(p,Y,-cut[k][1]),u,s*cut[k][0]*w/2),n,d*.011);
    const uv=(k,s)=>[off+cut[k][1]*.9,s*cut[k][0]*w*1.5+off];
    // Weather gets at the foot of the boards, and the head is in the shadow of the gutter.
    for(let k=1;k<cut.length;k++){
      const lower=whole&&k>3,c0=lower?tip:mul(c,k===1?.55:1),c1=lower?tip:c;
      for(const d of [-1,1])toned([pt(k-1,-1,d),pt(k-1,1,d),pt(k,1,d),pt(k,-1,d)],mul(n,d),[c0,c0,c1,c1],PAINT,[uv(k-1,-1),uv(k-1,1),uv(k,1),uv(k,-1)]);
      if(k>1)for(const s of [-1,1]){
        const a=pt(k-1,s,-1),b=pt(k,s,-1),e=norm(cross(sub(b,a),n));
        face(a,b,pt(k,s,1),pt(k-1,s,1),dot(e,mul(u,s))-e[1]<0?mul(e,-1):e,mul(c1,.7),PAINT,.05,.022,off,s);
      }
    }
    if(whole)for(const d of [-1,1])disc(at(at(p,Y,-.27),n,d*.0125),mul(n,d),.016,T(0x0b0a0a),IRON,5);
  }

  // The canopy over the platform: a lean-to on cast-iron columns with scrolled brackets,
  // boarded beneath, felted above, edged with a saw-toothed timber valance.
  function canopy(cream,brown){
    const x0=X0-.6,x1=X1+.6,zw=ZF-.05,ze=-281.75,yw=EAVES-.3,ye=EAVES-.62,iron=T(0x252321);
    for(const x of [X0+.4,X0+4.5,X0+8.9,X1-.4]){
      const z=ze+.2;
      lathe([x,P,z],[[.13,0],[.13,.2],[.1,.24],[.1,.32],[.07,.4],[.06,.5]],10,iron);
      for(let i=0;i<8;i++){
        const a=i/8*TAU;
        tube([x+cos(a)*.05,P+.5,z+sin(a)*.05],[x+cos(a)*.045,ye-.42,z+sin(a)*.045],.012,.012,T(0x38423d),IRON,4);
      }
      tube([x,P+.5,z],[x,ye-.4,z],.05,.045,iron,IRON,8);
      lathe([x,ye-.42,z],[[.05,0],[.1,.08],[.12,.14],[.12,.2]],10,iron);
      for(const sd of [-1,1]){
        // Spring from the casting and meet the tie beam, leaving the
        // walkway clear under the canopy.
        arc([x+sd*.7,ye-1,z],[-sd,0,0],Y,.7,0,PI/2,.016,iron,IRON,7);
        arc([x+sd*.5,ye-.8,z],[-sd,0,0],Y,.5,0,PI/2,.012,iron,IRON,6);
        for(const f of [.25,.5,.75]){
          const a=f*PI/2;
          tube([x+sd*(.7-.7*cos(a)),ye-1+.7*sin(a),z],[x+sd*(.5-.5*cos(a)),ye-.8+.5*sin(a),z],.01,.01,iron,IRON,4);
        }
      }
      arc([x,ye-.82,z+.9],[0,0,-1],Y,.9,0,PI/2,.016,iron,IRON,7);
      farPillar(x,z,.14,P-1,P+3);
    }
    // The beam along the front and the rafters back to the wall.
    box((x0+x1)/2,ye-.22,ze+.2,x1-x0,.2,.12,vary(brown,.85,1),WOOD);
    for(let x=x0+.05;x<=x1;x+=.75)beam([x,ye-.18,ze+.15],[x,yw-.14,zw],.16,.08,vary(brown,.8,1),WOOD);
    const slope=norm([0,yw-ye,zw-ze]),len=hypot(zw-ze,yw-ye);
    for(let x=x0;x<x1;x+=.12){
      const a=max(x,x0+.013),w=min(x+.115,x1-.013)-a;
      // The grain runs from the fascia back to the wall. Leave off the
      // hidden tops inside the deck and the ends inside both fascias.
      const overhang=a<X0||a+w>X1,span=mul(slope,len+(overhang?0:.033));
      bedded(at([a+w/2,ye-.08,ze],span,.5),span,
        [0,-.02,0],[w,0,0],vary(T(0x6a5c4a),.8,1.1),WOOD,overhang);
    }
    aside(farSeed('rail/soffit'),()=>{
      // Felt sits on a solid roof deck. A rebated fascia catches the
      // hanging valance and supports the gutter along the outer edge.
      block([(x0+x1)/2,(yw+ye)/2-.033,(zw+ze)/2],[x1-x0-.019,0,0],mul(slope,len+.018),[0,.079,0],T(0x29221d),WOOD);
      box((x0+x1)/2,ye-.049,ze-.014,x1-x0,.107,.119,brown);
      for(const x of [x0+.029,x1-.029])beam([x,ye-.046,ze],[x,yw-.046,zw],.107,.068,brown);
    });
    block([(x0+x1)/2,(yw+ye)/2+.02,(zw+ze)/2],[x1-x0,0,0],mul(slope,len+.1),[0,.03,0],T(0x1d1c1d),CLOTH);
    for(let x=x0+.2;x<x1;x+=.5)block([x,(yw+ye)/2+.05,(zw+ze)/2],[.04,0,0],mul(slope,len+.1),[0,.03,0],T(0x222122),CLOTH);
    aside(farSeed('rail/canopy snow'),()=>{
      const edge=d=>mix(ye+.038,yw+.038,d/(zw-ze));
      snowcap((t,s)=>[x0+t,edge(s+.12),ze+s+.12],x1-x0,.5,.085,{pitch:.4,bare:.33});
      for(const z of [.75,1.2])snowcap((t,s)=>[x0+t,edge(s+z),ze+s+z],x1-x0,.5,.05,{pitch:.5,bare:.45});
    });
    // The valance: upright boards with pointed ends, along the front and down both ends.
    // The numbers the old sawtooth drew are drawn still, for the sake of what follows.
    for(let x=x0+.05;x<x1;x+=.1)if(rnd()>.03){if(rnd()<.04)rnd();skip(3)}
    for(let i=0;i<2;i++)for(let z=ze+.05;z<zw;z+=.1)if(rnd()>.04)skip(3);
    aside(farSeed('rail/valance'),()=>{
      const pitch=(x1-x0)/96;
      for(let i=0;i<96;i++)if(rnd()>.025)daggerBoard([x0+(i+.5)*pitch,ye-.08,ze-.02],X,pitch-.006,rnd()<.03?rnd(.3,.4):.545,cream);
      const deep=Math.round((zw-ze)/pitch);
      for(const x of [x0,x1])for(let i=0;i<deep;i++){
        const t=(i+.5)/deep;
        if(rnd()>.03)daggerBoard([x,mix(ye,yw,t)-.08,mix(ze,zw,t)],Z,pitch-.006,.53,cream);
      }
    });
    tube([x0,ye-.06,ze-.12],[x1,ye-.06,ze-.12],.055,.055,iron,IRON,6);
    aside(1863,()=>{
      // A scalloped fascia, held by collars on the fluted uprights.
      // A damaged section still exposes the rafters above it.
      for(const x of [X0+.4,X0+4.5,X0+8.9,X1-.4]){
        const z=ze+.2;
        for(const y of [P+.518,ye-.463])lathe([x,y,z],[[.053,0],[.081,.022],[.081,.048],[.064,.064]],8,agedGold,BRASS);
        for(const sd of [-1,1]){
          arc([x+sd*.145,ye-.44,z],X,Y,.115,0,TAU,.016,iron,IRON,9);
          // Small cast bosses on the outer valance.
          tube([x+sd*.104,ye-.294,ze-.03],[x+sd*.104,ye-.294,ze-.075],.053,.033,agedGold,BRASS,8,true);
        }
      }
      for(const [y,w] of [[ye-.154,.036],[ye-.391,.045],[ye-.445,.016]]){
        box((x0+x1)/2,y,ze-.046,x1-x0,w,.036,w<.02?agedGold:claret,w<.02?BRASS:WOOD);
      }
      for(const x of [x0,x1]){
        const d=x===x0?-1:1;
        for(const y of [.154,.391])beam([x+.02*d,ye-y,ze],[x+.02*d,yw-y,zw],.042,.064,claret,WOOD);
        for(let j=0;j<6;j++){
          const dz=.124*j;
          icicle([x+d*.02,mix(ye,yw,dz/(zw-ze))-.401,ze+dz],rnd(.073,.306),rnd(.009,.021));
        }
      }
      for(let i=0;i<8;i++){
        const x=rnd(x0+.1,x1-.3);
        for(let j=0;j<4;j++)icicle([x+rnd(0,.24),ye-.095,ze-.121],rnd(.08,.61),rnd(.009,.027));
      }
    });
    // The lantern hung over the waiting room's door.
    const lx=X0+6.7,lz=ze+.9,ly=mix(ye,yw,.9/(zw-ze))-.08;
    tube([lx,ly+.05,lz],[lx,ly-.08,lz],.008,.008,iron,IRON,4);
    // Four tapered panes, each with an amber transom. Keep the lamp's
    // original light centre and the full headroom beneath the shoe.
    const lamp=[lx,ly,lz],bronze=T(0x846746);
    lathe(lamp,[[0,-.5],[.068,-.491],[.112,-.447],[.095,-.432]],8,iron);
    lathe(lamp,[[.091,-.466],[.116,-.454],[.106,-.444]],8,bronze,BRASS);
    lathe(lamp,[[0,-.149],[.15,-.149],[.163,-.133],[.05,-.081],[.038,-.047],[0,-.047]],8,iron);
    const pane=(i,h)=>{
      const d=.097+h*.054;
      return [lx+(i<2?d:-d),ly+h,lz+(i===1||i===2?d:-d)];
    };
    const glow=T(0xffcb87,1.68),amber=T(0xfc8f42,.93);
    for(let i=0;i<4;i++){
      const j=(i+1)%4,n=dir(i*PI/2,-.054),a=pane(i,-.434),b=pane(i,-.143);
      tube(at(a,Y,-.026),b,.011,.013,iron,IRON,4);
      for(const [h,k,c,d] of [[-.441,-.223,amber,glow],[-.223,-.147,amber,mul(amber,.37)]])
        toned([pane(i,h),pane(j,h),pane(j,k),pane(i,k)],norm(n),[c,c,d,d],LAMP,[[0,0],[1,0],[1,1],[0,1]]);
      aside(seed,()=>tube(pane(i,-.223),pane(j,-.223),.009,.009,bronze,BRASS,4));
    }
    skip(4); // The old hood and glass.
    farLight([lx,ly-.33,lz],[3.6,2.0,.85],10);
  }

  // Inside the waiting room: benches round the walls, the stove burning, the ticket hatch
  // into the office, a stopped clock, a notice board of blank sheets, the hanging lamp, and
  // the few things the last people waiting left behind.
  function waitingRoom(){
    const wood=T(0x4b3a2b),iron=T(0x201e1c),brass=T(0x7a6236);
    const x0=PW+.08,x1=PX-.08,z0=ZF+.1,z1=ZB-.1,cz=(z0+z1)/2;
    // A long bench down the east wall, a short one under the west window at the back.
    const seat=(a,b,nrm)=>{
      const len=hypot(b[0]-a[0],b[2]-a[2]),u=norm(sub(b,a)),c=lerp(a,b,.5);
      for(let k=0;k<3;k++)block(add(c,add(mul(nrm,.1+k*.13),[0,.44,0])),mul(u,len),mul(nrm,.11),[0,.035,0],vary(wood,.7,1.15),WOOD);
      for(let k=0;k<3;k++)block(add(c,add(mul(nrm,.03),[0,.6+k*.14,0])),mul(u,len),[0,.1,0],mul(nrm,.025),vary(wood,.7,1.15),WOOD);
      const legs=max(1,Math.round(len/1.4));
      for(let i=0;i<=legs;i++){
        const p=add(a,mul(u,len*i/legs));
        tube(add(p,mul(nrm,.44)),add(add(p,mul(nrm,.42)),[0,.44,0]),.02,.018,iron,IRON,5);
        tube(add(p,mul(nrm,.06)),add(add(p,mul(nrm,.06)),[0,.44,0]),.02,.018,iron,IRON,5);
        tube(add(add(p,mul(nrm,.44)),[0,.43,0]),add(add(p,mul(nrm,.04)),[0,.43,0]),.018,.018,iron,IRON,4);
        aside(1954,()=>tube(at(at(p,nrm,.06),Y,.43),at(at(p,nrm,.05),Y,.94),.016,.013,iron,IRON,5));
      }
      const q=add(a,mul(nrm,.25)),r=add(b,mul(nrm,.25));
      farWall(q[0],q[2],r[0],r[2],.5,FL-1,FL+.9);
    };
    seat([x1-.02,FL,z0+.25],[x1-.02,FL,z1-.25],[-1,0,0]);
    seat([x0+.3,FL,z1-.02],[x0+1.9,FL,z1-.02],[0,0,-1]);
    // The stove, on an iron plate, its door open a crack on the fire.
    const [sx,sz]=STOVE;
    box(sx,FL+.005,sz,.9,.01,.9,T(0x2c2a27),IRON);
    lathe([sx,FL+.12,sz],[[.2,0],[.24,.06],[.25,.3],[.28,.5],[.26,.62],[.2,.7],[.12,.74],[.08,.76]],14,iron);
    for(const a of [0,TAU/3,2*TAU/3])tube([sx+cos(a)*.18,FL,sz+sin(a)*.18],[sx+cos(a)*.2,FL+.14,sz+sin(a)*.2],.025,.02,iron,IRON,4);
    box(sx-.22,FL+.42,sz-.16,.04,.2,.18,T(0x2a2724),IRON);
    box(sx-.255,FL+.42,sz-.05,.01,.12,.06,T(0xff7a2a,1.25),LAMP);
    // Light escaping at the ash drawer follows the facets of the stove.
    const glow=(i,h,r=.245)=>[sx-r*cos(i*TAU/14),FL+h,sz+r*sin(i*TAU/14)];
    for(let i=-1;i<=0;i++){
      const normal=dir(PI-(i+.5)*TAU/14);
      face(glow(i,.19),glow(i+1,.19),glow(i+1,.211),glow(i,.211),normal,T(0xff6a22,.5),LAMP,.11,.021);
      face(glow(i,.19),glow(i+1,.19),glow(i+1,.183,.238),glow(i,.183,.238),norm(sub(normal,Y)),iron,IRON,.11,.01);
    }
    skip(2);
    tube([sx,FL+.76,sz],[sx,FL+3.0,sz],.075,.075,iron,IRON,8);
    farPillar(sx,sz,.4,FL-1,FL+2);
    // The coal scuttle and the fire irons.
    lathe([sx-.25,FL,sz-.75],[[.16,0],[.18,.25],[.15,.3]],10,T(0x2b2926));
    lathe([sx-.25,FL+.27,sz-.75],[[.168,0],[0,-.005]],10,T(0x1e1716),CHAR);
    for(let i=0;i<7;i++)lump([sx-.25+rnd(-.08,.08),FL+.28,sz-.75+rnd(-.08,.08)],[.05,.035,.05],T(0x101011),CHAR,5,3,.25);
    for(const [dx,l] of [[0,.75],[.06,.7]])tube([sx+.4+dx,FL+.02,sz-.42],[sx+.36+dx,FL+l,sz-.48],.008,.008,iron,IRON,4);
    // The ticket hatch in the west wall: its shelf, its shutter down, the brass bell.
    const tz=ZF+.09+1.675;
    box(x0+.06,FL+1.05,tz,.22,.04,.89,vary(wood,.8,1),WOOD);
    for(let y=FL+1.08;y<FL+1.6;y+=.11)box(PW,y+.055,tz,.025,.105,.648,vary(T(0x5a4535),.8,1.1),WOOD);
    box(x0+.03,FL+1.68,tz,.05,.08,.8,vary(wood,.8,1),WOOD);
    const bell=[x0+.08,FL+1.07,tz+.22];
    lathe(bell,[[0,0],[.051,0],[.052,.01],[.044,.016],[.041,.038],[.027,.056],[.006,.062],[.006,.074],[.014,.076],[.014,.081],[0,.082]],12,agedGold,BRASS);
    lathe(bell,[[.043,.014],[.045,.018],[.042,.024]],12,iron,IRON);
    aside(1864,()=>{
      // Brass-edged shutter, latch and the last pair of punched tickets.
      for(const s of [-1,1]){
        post(PW,FL+1.34,tz+s*.33,.122,.563,.039,wood);
        post(x0+.023,FL+1.36,tz+s*.355,.052,.57,.06,wood);
        box(x0+.012,FL+1.36,tz+s*.32,.04,.57,.012,brass,BRASS);
      }
      box(PW+.027,FL+1.165,tz,.035,.15,.085,brass,BRASS);
      arc([PW+.06,FL+1.185,tz],Z,Y,.038,0,-PI,.006,agedGold,BRASS);
      for(const s of [-1,1])tube([PW+.038,FL+1.185,tz+s*.038],[PW+.06,FL+1.185,tz+s*.038],.007,.007,agedGold,BRASS,5);
      for(const [z,a,h] of [[-.11,.32,.002],[-.16,-.12,.005]]){
        const o=[x0+.08,FL+1.07+h,tz+z],u=dir(a),v=dir(a+PI/2);
        block(o,mul(u,.055),mul(Y,.003),mul(v,.108),T(0xcbb68b),CLOTH);
        for(const d of [-.035,.035])block(at(at(o,v,d),Y,.002),mul(u,.052),mul(Y,.001),mul(v,.004),claret,CLOTH);
        disc(at(at(at(o,u,.013),v,.023),Y,.002),Y,.006,wood,WOOD,6);
      }
    });
    // The clock over the east bench, stopped.
    const cy=FL+2.35;
    tube([x1+.005,cy,cz],[x1-.034,cy,cz],.252,.238,wood,WOOD,24,true);
    farStoppedDial([x1-.049,cy,cz],[-1,0,0],.2);
    skip(26); // Retain the old marks and hands' seed budget.
    // The notice board: a frame and pinned sheets, all blank.
    const nz=ZB-1.05,ny=FL+1.85;
    box(x0+.017,ny,nz,.038,.9,1.2,vary(T(0x3a2b1f),.9,1),WOOD);
    box(x0+.04,ny,nz,.011,.82,1.12,T(0x2a2522),CLOTH);
    for(let i=0;i<5;i++){
      const w=rnd(.18,.32),h=rnd(.22,.36),y=ny+rnd(-.25,.25),z=nz+rnd(-.4,.4);
      const x=x0+.047+i*.002,skew=rnd(-.02,.02);
      // A fold across each sheet and a rolled lower edge on the top
      // notice. Each paper still has a single tack and no lettering.
      const paper=vary(T(0xc4bba4),.75,1.05),u=rnd(0,8),v=rnd(0,8);
      const point=(a,b,d)=>[x+d,y+h*b,z+w*a+skew*b];
      for(const [b,t,d,e,k] of [[-.5,-.36,i===4?.018:.001,0,.72],[-.36,.05,0,.001,.89],[.05,.5,.001,0,1.06]]){
        const low=mul(paper,k);
        toned([point(-.5,b,d),point(.5,b,d),point(.5,t,e),point(-.5,t,e)],norm([1,(d-e)/(h*(t-b)),0]),
          [low,low,paper,paper],PLASTER,[[u,v+b*h],[u+w,v+b*h],[u+w,v+t*h],[u,v+t*h]]);
      }
      const pin=point(0,.5-.03/h,.007);
      tube([x0+.034,pin[1],pin[2]],pin,.005,.008,brass,BRASS,6,true);
    }
    aside(farSeed('rail/notices'),()=>{
      for(const s of [-1,1]){
        box(x0+.044,ny+s*.43,nz,.036,.044,1.201,wood);
        post(x0+.044,ny,nz+s*.58,.036,.816,.044,wood);
        for(const dz of [-.578,.578])tube([x0+.059,ny+s*.43,nz+dz],[x0+.072,ny+s*.43,nz+dz],.016,.013,brass,BRASS,5,true);
      }
      // Three hooks beside the dispatches. The middle key is missing.
      box(x0+.056,ny+.146,nz+.342,.027,.092,.361,wood);
      for(const i of [-1,0,1]){
        const q=(d,h,u=0)=>[x0+d,ny+h,nz+.342+i*.117+u];
        tube(q(.066,.143),q(.119,.143),.009,.009,brass,BRASS,6);
        tube(q(.117,.143),q(.129,.143),.015,.012,agedGold,BRASS,6,true);
        if(!i)continue;
        const l=i<0?.123:.187;
        arc(q(.099,.111),Y,Z,.039,0,TAU,.007,agedGold,BRASS,9);
        tube(q(.099,.075),q(.099,-l),.01,.008,brass,BRASS,6,true);
        for(const v of [.021,.044])box(...q(.099,v-l,.015),.014,.014,.038,agedGold,BRASS);
      }
    });
    // A small table under the east front window with a jug and a tin cup.
    const tx=X0+8.75,tz2=ZF+.45;
    box(tx,FL+.72,tz2,.6,.03,.42,vary(wood,.8,1),WOOD);
    for(const [dx,dz] of [[-.26,-.17],[.26,-.17],[.26,.17],[-.26,.17]])box(tx+dx,FL+.36,tz2+dz,.035,.72,.035,vary(wood,.8,1),WOOD);
    // A striped tea towel hangs over the near edge. Its stripes turn
    // the corner with it and share vertices with the linen.
    const clothY=FL+.737,linen=T(0xb2a382),red=T(0x722c24);
    const edge=x=>{
      const wave=.009*sin(x*37)+.006*cos(x*25),drop=.142-.11*x+.014*cos(x*19);
      return [[tx+x,clothY-.004,tz2-.175],[tx+x,clothY,tz2-.173],[tx+x,clothY,tz2+.211],
        [tx+x,clothY-.008,tz2+.217],[tx+x,clothY-drop*.65,tz2+.226+wave*.62],[tx+x,clothY-drop,tz2+.233+wave]];
    };
    let left=edge(-.238);
    for(const [x,c] of [[-.217,linen],[-.202,red],[-.19,linen],[-.184,red],[-.11,linen],[-.05,linen],
      [0,linen],[.05,linen],[.118,linen],[.184,linen],[.19,red],[.202,linen],[.217,red],[.238,linen]]){
      const right=edge(x);
      for(let k=0;k<left.length-1;k++){
        const u=sub(right[k],left[k]),v=sub(left[k+1],left[k]);
        face(left[k],right[k],right[k+1],left[k+1],norm(cross(v,u)),c,CLOTH,hypot(...u),hypot(...v),x-u[0],k*.38);
      }
      left=right;
    }
    const jug=[tx-.1,clothY,tz2],cup=[tx+.14,clothY,tz2+.05],glaze=T(0xb4af99),blue=T(0x234158);
    lathe(jug,[[.06,0],[.07,.06],[.06,.16],[.035,.2],[.045,.24],[.038,.24],[.03,.2],[.053,.16],[.061,.06],[0,.01]],12,glaze,GLASS);
    lathe(jug,[[.0635,.133],[.0624,.144]],12,blue,GLASS);
    lathe(jug,[[.062,.149],[.0616,.153]],12,blue,GLASS);
    lathe(jug,[[.043,.236],[.047,.238],[.047,.242],[.038,.241],[.037,.237]],12,blue,GLASS);
    lathe(cup,[[0,0],[.035,0],[.04,.08],[.037,.081],[.032,.006],[0,.006]],10,T(0x6e6c66),IRON);
    lathe(cup,[[.039,.075],[.042,.077],[.042,.081],[.036,.082],[.036,.078]],10,T(0xa5a197),IRON);
    lathe(cup,[[.033,.021],[0,.021]],10,T(0x3e2415),GLASS);
    aside(542,()=>{
      const handle=(o,points,radii,c,m)=>farSweep(points.map(([h,z])=>add(o,[0,h,z])),radii,6,c,m);
      handle(jug,[[.208,.034],[.213,.083],[.196,.103],[.158,.112],[.118,.104],[.079,.068]],
        [.011,.009,.01,.009,.008,.011],glaze,GLASS);
      handle(cup,[[.069,.037],[.067,.053],[.06,.061],[.039,.062],[.027,.055],[.021,.035]],
        [.005,.004,.004,.004,.004,.005],T(0x77746e),IRON);
      for(const s of [-1,1]){
        box(tx+s*.26,FL+.659,tz2,.024,.103,.326,wood);
        box(tx,FL+.659,tz2+s*.17,.489,.103,.023,wood);
      }
    });
    farBox(tx-.32,tx+.32,tz2-.23,tz2+.23,FL-1,FL+.8);
    // A folded newspaper left on the bench, and one glove.
    box(x1-.3,FL+.463,cz-.6,.22,.012,.3,T(0xb9b09a),PLASTER);
    box(x1-.28,FL+.473,cz-.58,.2,.008,.26,T(0xa49c88),PLASTER);
    // A calling card tipped across the folded paper.
    aside(1901,()=>{
      const p=[x1-.29,FL+.478,cz-.55],u=dir(.34),v=dir(.34+PI/2);
      block(p,mul(u,.133),[0,.003,0],mul(v,.083),agedGold,BRASS);
      makersMark(at(p,Y,.002),u,v,.121);
    });
    const glove=[x1-.316,FL+.471,cz+.4],leather=T(0x553831);
    lump(glove,[.052,.014,.068],leather,CLOTH,6,3,.1);
    aside(1904,()=>{
      const p=(x,z,h=0)=>add(glove,[x,h,z]);
      for(const [x,l] of [[-.034,.097],[-.012,.119],[.012,.116],[.034,.093]])
        tube(p(x,.032),p(x*1.26,l,-.004),.013,.009,leather,CLOTH,5,true);
      tube(p(-.031,-.019),p(-.073,.034,-.002),.016,.01,leather,CLOTH,5,true);
      box(...p(0,-.073),.101,.026,.069,leather,CLOTH);
      box(...p(0,-.058,.014),.095,.008,.019,mul(leather,.64),CLOTH);
      tube(p(-.029,-.058,.017),p(-.029,-.058,.022),.009,.008,agedGold,BRASS,7,true);
      for(const i of [-1,0,1])farSweep([p(i*.013,-.033,.008),p(i*.014,-.005,.014),p(i*.018,.034,.008)],
        [.001,.002,.001],4,mul(leather,1.52),CLOTH);
    });
    // An umbrella stand by the front door with one umbrella furled in it.
    const ux=X0+5.9,uz=ZF+.3;
    lathe([ux,FL,uz],[[0,.019],[.1,0],[.1,.5],[.09,.52]],10,T(0x3a3836),IRON);
    tube([ux+.02,FL+.007,uz],[ux+.06,FL+.95,uz+.02],.035,.012,T(0x161618),CLOTH,6,true);
    tube([ux+.06,FL+.948,uz+.02],[ux+.07,FL+1.024,uz+.02],.008,.008,T(0x3a2c20),WOOD,5,true);
    farPillar(ux,uz,.12,FL-1,FL+1);
    // A worn runner on the floor between the doors.
    box(X0+6.7,FL+.005,cz,.85,.011,3.3,T(0x3a1f1a),CLOTH);
    const run=(dx,dz)=>[X0+6.7+dx,FL+.011,cz+dz];
    face(run(-.42,1.64),run(-.42,-1.64),run(.42,-1.64),run(.42,1.64),Y,T(0x662130),BROCADE);
    // The hanging lamp: a brass font, a glass chimney lit from within, an opal shade.
    const lx=X0+6.7,ly=FL+2.45;
    tube([lx,FL+3.02,cz],[lx,ly+.36,cz],.006,.006,brass,BRASS,4);
    lathe([lx,ly+.36,cz],[[.06,0],[.069,.018],[.034,.035],[.019,.067],[0,.068]],10,brass,BRASS);
    lathe([lx,ly+.218,cz],[[.36,0],[.364,.008],[.36,.015],[.35,.016]],16,brass,BRASS);
    lathe([lx,ly+.32,cz],[[.06,.06],[.36,-.1],[.33,-.08],[0,0]].reverse(),16,T(0xd8d2c2,.95),PLASTER);
    lathe([lx,ly-.12,cz],[[0,0],[.02,0],[.09,.04],[.1,.1],[.07,.16],[.03,.18],[.032,.191],[.041,.195]],12,brass,BRASS);
    lathe([lx,ly+.06,cz],[[.035,0],[.045,.06],[.035,.14],[.03,.26]],10,T(0xffd59a,1.7),LAMP);
    farLight([lx,ly+.1,cz],[2.7,1.6,.72],7.5);
  }

  // The office, dark beyond the ticket hatch: a desk, a stool, a rack of pigeonholes, a
  // safe, and the telegraph instrument on the desk.
  function office(){
    const wood=T(0x41332a);
    const dx=X0+1.2,dz=ZF+.55;
    box(dx,FL+.76,dz,1.3,.04,.65,vary(wood,.8,1),WOOD);
    for(const [a,b] of [[-.6,-.28],[.6,-.28],[.6,.28],[-.6,.28]])box(dx+a,FL+.38,dz+b,.05,.76,.05,vary(wood,.8,1),WOOD);
    box(dx+.4,FL+.55,dz,.434,.38,.58,vary(wood,.8,1),WOOD);
    box(dx-.3,FL+.84,dz+.05,.28,.12,.18,T(0x3a3026),WOOD);
    const gauge=[dx-.3,FL+.9,dz+.05];
    lathe(gauge,[[.066,-.003],[.073,.006],[.07,.014],[.056,.012],[.054,.003]],10,agedGold,BRASS);
    disc(at(gauge,Y,.008),Y,.06,T(0xc7b995),PLASTER,10);
    lathe(gauge,[[.004,0],[.006,.012],[0,.014]],6,agedGold,BRASS);
    box(dx+.25,FL+.79,dz-.05,.3,.03,.22,T(0x2f2a24),CLOTH);
    const stool=[dx+.3,FL,dz+.75];
    lathe(stool,[[.17,0],[.163,.034],[.067,.089],[.043,.142],[.041,.483],
      [.063,.509],[.061,.535],[.159,.562],[.17,.592],[0,.592]],10,vary(wood,.8,1),WOOD);
    lathe(stool,[[.164,.589],[.167,.616],[.135,.63],[0,.635]],10,T(0x552923),CLOTH);
    // From the low sash, the two coils and thumb key stand out in
    // silhouette against the bright pages of the open ledger.
    aside(farSeed('rail/telegraph key'),()=>{
      const p=(u,h,d)=>[dx+u,FL+.78+h,dz+d],ebony=T(0x1a1815);
      beam(p(-.306,.13,.055),p(-.268,.13,.017),.005,.005,ebony,IRON);
      for(const s of [-1,1]){
        lathe(p(-.3+s*.104,.115,.029),[[.026,0],[.029,.033],[.016,.046],[.015,.065],[0,.065]],6,agedGold,BRASS);
        lathe(p(-.16+s*.049,0,-.138),[[.043,0],[.044,.021],[.034,.023],[.034,.093],[.042,.097],[.042,.109],[0,.109]],8,ebony,IRON);
        const a=p(.25,.034,-.05),b=p(.25+.136*s,.025,-.05),top=v=>at(v,Z,.098),bottom=v=>at(v,Z,-.098);
        face(bottom(a),bottom(b),top(b),top(a),Y,T(0xb6a27b),CLOTH,.136,.196);
      }
      box(...p(-.016,.014,.116),.1,.028,.247,wood);
      post(...p(-.016,.058,.117),.038,.073,.047,agedGold,BRASS);
      beam(p(-.016,.086,.019),p(-.016,.081,.224),.011,.028,agedGold,BRASS);
      lathe(p(-.016,.08,.224),[[.019,0],[.033,.024],[.029,.033],[0,.036]],8,ebony,IRON);
    });
    const rx=X0+.4,rz=ZB-.6;
    box(rx,FL+1.4,rz,.379,1.6,.9,vary(wood,.75,.9),WOOD);
    for(let i=0;i<5;i++)for(let j=0;j<4;j++)box(rx+.19,FL+.75+i*.3,rz-.33+j*.22,.02,.269,.189,T(0x1a1612),WOOD);
    aside(farSeed('rail/pigeonholes'),()=>{
      box(rx,FL+.588,rz,.436,.062,.971,wood);
      for(const s of [-1,1]){
        post(rx-.21,FL+1.106,rz+s*.411,.204,2.22,.092,wood);
        beam([X0+.092,FL+.28,rz+s*.41],[rx+.162,FL+.571,rz+s*.41],.049,.057,wood);
      }
    });
    box(PW-.5,FL+.45,ZB-.5,.6,.9,.6,T(0x2a2c2b),IRON);
    aside(farSeed('rail/safe'),()=>{
      const p=(h,d,u=0)=>[PW-.8-d,FL+h,ZB-.5+u],iron=T(0x373531);
      box(...p(.45,.013),.04,.798,.51,iron,IRON);
      tube(p(.6,.032),p(.6,.066),.079,.061,agedGold,BRASS,10,true);
      tube(p(.6,.065),p(.6,.091),.033,.023,iron,IRON,8,true);
      tube(p(.364,.032),p(.364,.11),.061,.042,iron,IRON,8);
      tube(p(.364,.106,-.151),p(.364,.106,.151),.016,.016,agedGold,BRASS,7,true);
      for(const h of [.21,.701])tube(p(h-.073,.039,-.246),p(h+.073,.039,-.246),.026,.026,iron,IRON,6,true);
    });
  }

  // The lamp room, its door open: shelves of hand lamps, a drum of oil, cans, a pair of
  // steps against the wall. One flame survives beneath the boarded window.
  function lampRoom(){
    const wood=T(0x3d3127),iron=T(0x262422);
    for(const y of [FL+.9,FL+1.5,FL+2.1]){
      box(X1-.32,y,(ZF+ZB)/2,.42,.035,3.5,vary(wood,.8,1),WOOD);
      for(let z=ZF+.4;z<ZB-.4;z+=rnd(.3,.5))if(rnd()<.7){
        const lx=X1-.3,ly=y+.017;
        lathe([lx,ly,z],[[.06,0],[.065,.08],[.05,.14],[.05,.22],[.03,.27]],8,vary(iron,.8,1.3),IRON);
        tube([lx,ly+.27,z],[lx,ly+.307,z],.03,.025,iron,IRON,5);
        lathe([lx,ly+.304,z],[[.024,0],[.035,.004],[0,.016]],6,iron);
        aside(seed,()=>{
          // A few were set down sideways. Keep the handle
          // square to the lens and high enough to clear its chimney.
          const spin=farHash(floor(z*313),floor(y*87))-.5;
          const n=dir(PI+spin*(abs(spin)>.404?2.91:.88)),u=cross(Y,n);
          const front=d=>at([lx,ly+.16,z],n,d),ear=(v,h)=>at([lx,ly+h,z],u,v);
          tube(front(.026),front(.072),.058,.045,agedGold,BRASS,8,true);
          disc(front(.073),n,.037,T(0x762430),GLASS,8);
          const hoop=Array.from({length:7},(_,i)=>ear(.074*cos(i*PI/6),.237+.106*sin(i*PI/6)));
          pipe(hoop,.006,n,iron,IRON,4);
          for(const sd of [-1,1])tube(ear(sd*.074,.238),ear(sd*.041,.205),.006,.006,iron,IRON,4);
        });
      }
    }
    for(const z of [ZF+.25,ZB-.25])box(X1-.12,FL+1.5,z,.06,3,.06,vary(wood,.8,1),WOOD);
    tube([PX+.6,FL,ZB-.5],[PX+.6,FL+.86,ZB-.5],.29,.29,T(0x2b2f2c),IRON,12,true);
    for(let i=0;i<4;i++)lathe([PX+.35+i*.22,FL,ZB-1.1],[[.08,0],[.08,.2],[.04,.25],[.015,.3]],8,vary(T(0x4a4237),.7,1.2),IRON);
    const steps=vary(wood,.8,1),rail=(t,s)=>[PX+mix(.44,.11,t),FL+1.6*t,ZF+.72+s*.19];
    beam(rail(0,-1),rail(1,-1),.05,.048,steps,WOOD);
    aside(582,()=>{
      beam(rail(0,1),rail(1,1),.05,.048,steps,WOOD);
      for(let i=1;i<6;i++)beam(rail(i/6,-1),rail(i/6,1),.032,.095,steps,WOOD);
    });
    farBox(PX+.1,PX+.95,ZB-1.25,ZB-.1,FL-1,FL+1);
    farBox(X1-.55,X1-.1,ZF+.1,ZB-.1,FL-1,FL+2.4);
    aside(farSeed('rail/wick'),()=>{
      const x=PX+.6,z=ZB-.5,b=FL+.86,p=(u,h,d)=>[x+u,b+h,z+d];
      for(const y of [.056,.274,.598,.792])
        lathe([x,FL+y,z],[[.29,0],[.301,.011],[.299,.037],[.29,.046]],12,iron);
      for(let i=0;i<4;i++){
        const a=PX+.35+i*.22;
        lathe([a,FL+.29,ZB-1.1],[[.016,0],[.022,.009],[.022,.024],[0,.024]],6,agedGold,BRASS);
        arc([a,FL+.2,ZB-1.1],X,Y,.068,0,PI,.008,iron,IRON,6);
        box(a,FL+.144,ZB-1.18,.068,.057,.009,T(0xb5ab91),CLOTH);
      }
      for(const h of [.9,1.5,2.1])for(const d of [ZF+.37,ZB-.37])
        beam([X1-.105,FL+h-.305,d],[X1-.509,FL+h-.017,d],.038,.042,iron,IRON);
      lathe(p(0,0,0),[[.114,0],[.125,.027],[.059,.074],[.089,.116]],9,agedGold,BRASS);
      lathe(p(0,.107,0),[[.065,0],[.088,.092],[.038,.181],[.041,.223]],10,T(0xffb254,1.34),LAMP);
      lathe(p(0,.317,0),[[.091,0],[.076,.052],[.036,.083],[0,.089]],9,iron);
      for(const s of [-1,1])tube(p(s*.095,.037,0),p(s*.064,.354,0),.009,.008,iron,IRON,4);
      arc(p(0,.35,0),X,Y,.066,0,PI,.007,agedGold,BRASS);
      farLight(p(0,.195,0),[1.55,.756,.216],4.37);
    });
  }

  // Outside the building: fire buckets on the east end, the letter box, the water butt
  // under the downpipe and the coal bunker at the back.
  function outside(){
    const red=T(0x6e1a14),dark=T(0x2a2622);
    box(X1+.084,FL+1.25,ZF+1.625,.11,.06,1.911,vary(red,.8,1),WOOD);
    for(let i=0;i<4;i++){
      const z=ZF+.95+i*.45,x=X1+.24;
      box(X1+.12,FL+1.287,z,.097,.093,.04,dark,IRON);
      lathe([x,FL+.98,z],[[0,0],[.07,0],[.13,.32],[.125,.34]],10,vary(red,.8,1.15),IRON);
      tube([x-.127,FL+1.3,z],[x+.13,FL+1.3,z],.008,.008,dark,IRON,4);
      aside(1873+i,()=>{
        lathe([x,FL+1.286,z],[[.13,0],[.14,.013],[.135,.037]],10,dark,IRON);
        lathe([x,FL+.997,z],[[.072,0],[.08,.004],[.083,.015],[.075,.019]],10,agedGold,BRASS);
        const bail=Array.from({length:9},(_,i)=>[x,FL+1.296+.128*sin(i*PI/8),z+.128*cos(i*PI/8)]);
        farMoulding(bail,.009,agedGold,BRASS,4);
        tube([X1+.093,FL+1.311,z],[X1+.116,FL+1.434,z],.017,.016,dark,IRON,5);
        tube([X1+.114,FL+1.434,z],[x+.029,FL+1.422,z],.016,.014,dark,IRON,5);
      });
      if(i!==2)disc([x,FL+1.27,z],Y,.11,T(0xa7bdcd,.8),ICE,10);
    }
    aside(farSeed('rail/hose'),()=>{
      const z=ZB-.785,y=FL+1.333,x=X1+.139;
      tube([X1+.011,y,z],[x+.057,y,z],.049,.046,agedGold,BRASS,8,true);
      // A continuous coil round the peg. Separate rings used to
      // open up at the bends, particularly over the top of the roll.
      const coil=Array.from({length:40},(_,i)=>{
        const a=PI+TAU*i/13;
        return [mix(x-.11,x+.032,i/39),y-.196+.234*sin(a),z+.234*cos(a)];
      });
      coil.push([x+.05,y-.327,z-.235]);
      farMoulding(coil,.028,T(0x77644b),CLOTH,5);
      tube([x+.05,y-.327,z-.235],[x+.05,y-.442,z-.235],.051,.026,agedGold,BRASS,8,true);
    });
    farBox(X1,X1+.4,ZF+.7,ZF+2.6,P-1,P+1.5);
    const bx=X0+.55,bz=ZF-.5;
    box(bx,P+.6,bz,.08,1.2,.08,dark,IRON);
    box(bx,P+1.3,bz,.26,.36,.2,T(0x5a1712),IRON);
    box(bx,P+1.4,bz-.105,.14,.02,.01,T(0x111111),IRON);
    farPillar(bx,bz,.16);
    const wx=X0+.55,wz=ZB+.5,wy=farGround(wx,wz)-.02;
    lathe([wx,wy,wz],[[.32,0],[.36,.4],[.34,.82],[.33,.86]],12,T(0x3a2e24),WOOD);
    // The water butt narrows again toward the rim.
    for(const [h,r] of [[.12,.334],[.45,.357],[.78,.341]])
      lathe([wx,wy+h,wz],[[r-.004,0],[r+.008,.004],[r+.008,.037],[r-.004,.04]],12,dark,IRON);
    disc([wx,wy+.78,wz],Y,.34,T(0xaec3d2,.8),ICE,12);
    farPillar(wx,wz,.38);
    const cx=X1-1.4,cz=ZB+.8,cy=farGround(cx,cz)-.02;
    for(let y=.1;y<.9;y+=.2)for(const [a,b,w,d] of [[0,-.45,1.6,.04],[0,.45,1.6,.04],[-.8,0,.04,.86]])box(cx+a,cy+y,cz+b,w,.18,d,vary(T(0x3f352b),.75,1.05),WOOD);
    aside(farSeed('rail/bunker'),()=>{
      const timber=T(0x513f32);
      for(const s of [-1,1])for(const e of [-1,1]){
        const x=cx+s*.764,z=cz+e*.411;
        post(x,cy+.358,z,.083,.911,.084,timber);
        box(x,cy+.798,z,.102,.038,.108,dark,IRON);
      }
      // The open end is lower, with a sloping bed of coal behind it.
      box(cx+.8,cy+.081,cz,.064,.214,.915,timber);
      block([cx,cy+.194,cz],[1.559,-.296,0],[0,.313,0],[0,0,.864],T(0x161514),CHAR);
    });
    for(let i=0;i<30;i++){
      const dx=rnd(-.683,.666),h=cy+.351-dx*.19+rnd(-.016,.019);
      lump([cx+dx,h,cz+rnd(-.315,.315)],[rnd(.06,.12),rnd(.04,.08),rnd(.06,.12)],T(0x0f0f10),CHAR,5,3,.25);
    }
    farBox(cx-.85,cx+.85,cz-.5,cz+.5,cy-1,cy+1);
  }

  // ---- Platform furniture: lamps, benches, the blank nameboard, the barrow, the churns.
  function furniture(){
    platformLamp(44.6,-277.3,true);
    platformLamp(81.4,-277.3,true);
    platformLamp(91.2,-277.3,false);
    bench(53.6,-275.9,1.9,false);
    bench(74.2,-275.9,1.9,true);
    // The nameboard: two posts and a long board, its face white and empty.
    // Keep the curved braces clear of the eye on the path between
    // the posts, with the finials just above the snow.
    const nx=47.1,nz=-276.2,height=2.42,ny=P+height-.45;
    for(const dx of [-1.25,1.25]){
      post(nx+dx,P+height/2,nz,.12,height,.12,vary(T(0x2a2724),.8,1),WOOD);
      farPillar(nx+dx,nz,.12);
    }
    box(nx,ny,nz,2.85,.62,.13,T(0x1e1d1c),WOOD);
    box(nx,ny,nz-.07,2.7,.48,.01,T(0xc6bfab),PLASTER);
    box(nx,ny,nz+.07,2.7,.48,.01,T(0x8a8474),PLASTER);
    aside(1883,()=>{
      // The ironwork, brass fixings and flaking border survive the name.
      const metal=T(0x242120);
      for(const s of [-1,1]){
        const x=nx+s*1.25;
        lathe([x,ny+.41,nz],[[.054,.006],[.09,0],[.098,.07],[.048,.115],[.071,.19],[0,.34]],8,metal);
        arc([x-s*.44,ny-.74,nz],[s,0,0],Y,.44,0,PI/2,.021,metal,IRON,8);
        for(const h of [-.19,.19])tube([x,ny+h,nz-.088],[x,ny+h,nz+.088],.019,.019,agedGold,BRASS,7,true);
        const z=nz+s*.077;
        for(const h of [-.204,.204])for(const [a,b] of [[-1.307,-.731],[-.71,.87],[.93,1.307]])
          box(nx+(a+b)/2,ny+h,z,b-a,.013,.004,mul(claret,.8),CLOTH);
        for(const dx of [-1.3,1.3])box(nx+dx,ny,z,.013,.395,.004,claret,CLOTH);
      }
      box(nx,ny+.33,nz,2.96,.05,.21,metal,IRON);
      snowcap((t,s)=>[nx-1.459+t,ny+.355,nz+s],2.918,.189,.067,{pitch:.24,bare:.331});
    });
    // The luggage barrow by the building, a trunk on it.
    const bx=55.2,bz=-279.3,iron=T(0x23211f),wood=T(0x4d3d2e);
    for(const sd of [-1,1]){
      const w=[bx+.3,P+.3,bz+sd*.46];
      for(let k=0;k<10;k++){const a=k/10*TAU;tube(w,add(w,[cos(a)*.27,sin(a)*.27,0]),.012,.01,iron,IRON,3)}
      arc(w,X,Y,.29,0,TAU,.025,iron,IRON,14);
    }
    tube([bx+.3,P+.3,bz-.51],[bx+.3,P+.3,bz+.51],.02,.02,iron,IRON,5);
    // The axle now sits outside the slatted bed in a pair of forked shoes.
    aside(farSeed('rail/barrow'),()=>{
      for(const s of [-1,1]){
        const z=bz+s*.337;
        box(bx-.311,P+.375,z,1.486,.061,.058,wood);
        box(bx+.3,P+.329,z,.181,.116,.069,iron,IRON);
        tube([bx+.3,P+.3,bz+s*.433],[bx+.3,P+.3,bz+s*.505],.062,.041,iron,IRON,8,true);
        tube([bx+.3,P+.3,bz+s*.503],[bx+.3,P+.3,bz+s*.537],.029,.022,agedGold,BRASS,6,true);
      }
    });
    for(let k=0;k<6;k++)box(bx-.3,P+.42,bz-.35+k*.14,1.5,.03,.12,vary(wood,.7,1.1),WOOD);
    for(const sd of [-1,1]){
      const foot=[bx-1.029,P,bz+sd*.337],joint=at(foot,Y,.389);
      const handle=[bx-1.7,P+.85,bz+sd*.28],along=norm(sub(joint,handle));
      tube(joint,handle,.029,.023,vary(wood,.8,1),WOOD,6);
      tube(joint,foot,.022,.022,iron,IRON,4);
      aside(farSeed('rail/handles'),()=>{
        box(...joint,.121,.108,.079,iron,IRON);
        tube(at(joint,Z,sd*.024),at(joint,Z,sd*.055),.021,.018,agedGold,BRASS,6,true);
        beam(at(foot,Y,.126),at(joint,X,.226),.037,.027,iron,IRON);
        tube(at(handle,along,.174),handle,.032,.034,T(0x602e22),CLOTH,6,true);
        for(const d of [.011,.161])tube(at(handle,along,d),at(handle,along,d+.013),.036,.036,agedGold,BRASS,6,true);
      });
    }
    const tr=[bx-.25,P+.68,bz];
    box(tr[0],tr[1],tr[2],.9,.48,.55,T(0x533425),WOOD);
    for(const dx of [-.3,.3])box(tr[0]+dx,tr[1],tr[2],.05,.5,.57,T(0x241a12),CLOTH);
    for(const [ax,az] of [[-.45,-.275],[.45,-.275],[.45,.275],[-.45,.275]])box(tr[0]+ax,tr[1]+.22,tr[2]+az,.05,.05,.05,T(0x6a5732),BRASS);
    aside(1887,()=>{
      // Leather grips, clasp and a loose luggage label tied to a strap.
      for(const s of [-1,1]){
        const x=tr[0]+s*.46;
        for(const dz of [-.102,.102])box(x,tr[1],bz+dz,.038,.065,.038,agedGold,BRASS);
        wire([[x,tr[1],bz-.1],[x+s*.045,tr[1]-.035,bz-.07],[x+s*.045,tr[1]-.035,bz+.07],[x,tr[1],bz+.1]],.014,wood,CLOTH,6);
        box(tr[0],tr[1]+.105,bz+s*.277,.89,.013,.012,iron,IRON);
      }
      for(const s of [-1,1]){
        box(tr[0],tr[1]+.084,bz+s*.289,.105,.116,.018,agedGold,BRASS);
        disc([tr[0],tr[1]+.076,bz+s*.299],mul(Z,s),.014,iron,IRON,8);
      }
      const tag=add(tr,[.155,.242,.059]);
      block(tag,mul(dir(.33),.145),[0,.004,0],mul(dir(.33+PI/2),.074),T(0xc1ab83),PLASTER);
      disc(add(tag,[.048,.0025,.016]),Y,.009,iron,IRON,8);
      wire([add(tr,[.304,.252,.02]),add(tag,[.084,.012,.004]),add(tag,[.048,.004,.016])],.003,T(0x958064),CLOTH,3);
    });
    farBox(bx-1.75,bx+.65,bz-.5,bz+.5,P-1,P+1.2);
    // Milk churns, one fallen over and frozen to the flags.
    const churn=(x,z,fallen,turn=0)=>{
      const c=vary(T(0x6c6e6c),.75,1.1),o=[x,P+(fallen?.205:0),z];
      const d=fallen?dir(turn):Y,side=fallen?cross(d,Y):X;
      const p=(h,r=0)=>at(at(o,d,h),side,r);
      if(fallen){
        tube(o,p(.5),.22,.22,c,IRON,10,true);
        tube(p(.497),p(.62),.22,.12,c,IRON,10);
        aside(seed,()=>tube(p(.62),p(.76),.12,.1,c,IRON,10));
      }else{
        lathe(o,[[.2,0],[.22,.04],[.22,.5],[.12,.62],[.1,.76]],12,c,IRON);
        skip(2);
      }
      aside(farSeed('rail/churn'),()=>{
        const tin=mul(c,.62);
        tube(p(.75),p(.788),.127,.13,tin,IRON,10,true);
        tube(p(.787),p(.813),.124,.101,c,IRON,10,true);
        // Match the facets so the barrel never breaks through its hoops.
        for(const h of [.04,.467])tube(p(h),p(h+.034),.226,.225,tin,IRON,fallen?10:12,true);
        for(const s of [-1,1])beam(p(.811,s*.059),p(.853,s*.059),.017,.018,tin,IRON);
        tube(p(.853,-.079),p(.853,.079),.012,.012,tin,IRON,5,true);
        for(const s of [-1,1]){
          const lug=(a,h,r)=>at(at(p(h),fallen?Y:X,a),fallen?side:Z,s*r);
          farSweep([lug(-.081,.449,.189),lug(-.082,.443,.234),lug(-.047,.391,.257),
            lug(.047,.391,.257),lug(.082,.443,.234),lug(.081,.449,.189)],
            [.014,.012,.011,.011,.012,.014],4,tin,IRON);
        }
      });
    };
    churn(76.2,-276.3);churn(76.75,-276.45);churn(76.4,-276.85);churn(77.1,-277.4,true,-.6);
    farBox(75.9,77.9,-277.8,-275.9,P-1,P+1);
  }

  // Water that ran out over the ground and froze as it spread: a lumpy skin about (x, z), r
  // across and long times that down the line, in tongues that thin out and dip into the earth.
  function spill(x,z,r,long){
    const off=rnd(0,90),clear=T(0x5f7684,.6);
    const reach=a=>r*(.45+.95*farNoise(cos(a)*2.1+off,sin(a)*2.1+off)+.35*farNoise(a*2.6+off,3)*(1-cos(a*3)**2));
    snowSheet(20,4,(i,j)=>{
      const a=i%20/20*TAU,f=[.05,.32,.62,.86,1][j]*reach(a),u=x+cos(a)*f*long+(long-1)*.4*r,v=max(PE+.02,z+sin(a)*f);
      return [u,farGround(u,v)+(j===4?-.014:.016+[.05,.045,.034,.018][j]*(.4+1.2*farNoise(u*7+off,v*7))),v];
    },()=>1,{ice:clear});
  }

  // ---- The water crane and the water tower.
  function waterCrane(){
    const [x,z]=CRANE,y=farGround(x,z),iron=T(0x24221f),ice=T(0xb4c8d6,.8);
    lathe([x,y,z],[[.35,0],[.35,.25],[.25,.3],[.2,.5],[.16,.6],[.11,.616]],12,iron);
    // Swung along the line, the arm and its draw chain have to
    // clear walkers on the rising ramp beneath the frozen bag.
    const a=[x,y+3.324,z],b=add(a,[-2.4,.15,0]),mouth=add(b,[-.08,-1.134,.05]);
    tube([x,y+.6,z],a,.13,.11,iron,IRON,10);
    lathe(at(a,Y,-.05),[[.098,-.012],[.13,0],[.2,.1],[.18,.2],[0,.28]],12,iron);
    skip(2);
    pipe([a,add(b,[.24,-.015,0]),...[.25,.5,.75,1].map(t=>add(b,[.22-.22*sin(t*PI/2),-.225+.22*cos(t*PI/2),0])),add(b,[0,-.28,0])],.093,Z,iron);
    // The leather bag below it has frozen stiff in its folds, and the water in its mouth.
    skip(4);
    for(let i=0;i<6;i++){
      const r=rnd(.057,.083),a=i*PI/3+rnd(-.2,.2);
      icicle(at(at(mouth,Y,.019),dir(a),r),rnd(.067,.239),rnd(.01,.03));
    }
    aside(farSeed('rail/bag'),()=>{
      const from=add(b,[0,-.24,0]),lip=at(mouth,Y,.046);
      const hide=T(0x4a382a),K=10,off=rnd(0,9),turns=11;
      // Creased between folds that sag to one side or the other, and hanging a little flat,
      // wider along the line.
      const ring=(i,k)=>{
        const t=i/turns,a=(k%K)/K*TAU,o=lerp(from,lip,t),end=i===0||i===turns;
        const fold=end?.96:1+(i%2?.09:-.07)*(.2+1.5*farNoise(cos(a)*.9+i*1.9+off,sin(a)*.9+7));
        const r=mix(.122,.108,t)*fold,sag=end?0:.045*(farNoise(cos(a)+off+i*2.3,sin(a))-.5);
        return add(o,[r*1.1*cos(a),sag,r*.9*sin(a)]);
      };
      for(let i=0;i<turns;i++)for(let k=0;k<K;k++){
        const p=[ring(i,k),ring(i,k+1),ring(i+1,k+1),ring(i+1,k)],a=(k+.5)/K*TAU,out=[cos(a),i%2?-.35:.35,sin(a)];
        const c=j=>mul(hide,j%2?1.2:.6);
        toned(p,norm(out),[c(i),c(i),c(i+1),c(i+1)],CLOTH,[[k*.07,i*.14],[k*.07+.07,i*.14],[k*.07+.07,i*.14+.14],[k*.07,i*.14+.14]]);
      }
      // The bag flares out over a brass coupling. The lower band
      // follows the oval of the last fold right round the ice plug.
      lathe(from,[[.128,-.059],[.146,-.021]],K,iron);
      lathe(from,[[.146,-.021],[.145,.01]],K,agedGold,BRASS);
      lathe(from,[[.145,.01],[.083,.056]],K,iron);
      const rim=(k,h,r=1)=>at(lerp(lip,ring(turns,k),r),Y,-h);
      for(let k=0;k<K;k++){
        const a=(k+.5)/K*TAU;
        const band=(y,r,v,s,tilt)=>face(rim(k,y,r),rim(k+1,y,r),rim(k+1,v,s),rim(k,v,s),
          norm(dir(a,tilt)),iron,IRON,.067,v-y);
        band(0,1,.009,1.07,.78);
        band(.009,1.07,.037,1.07,0);
        band(.037,1.07,.046,1,-.78);
        for(const v of [mouth,rim(k,.046),rim(k+1,.046)])V(v,[0,-1,0],v[0],v[2],ice,ICE);
      }
      // The chain that used to draw the mouth over a tender, looped back to the column.
      const eye=rim(0,.02,1.026);
      span(eye,[x-.141,y+2.129,z],.22,.009,iron,9);
      lathe([x,y+2.099,z],[[.107,0],[.15,.01],[.15,.05],[.107,.06]],10,iron);
      snowcap((t,s)=>[x-.3-t,a[1]+.112+t*.062-s*s*4.5,z+s],1.95,.15,.034,{pitch:.33,bare:.2});
    });
    // The counterweight and the valve wheel.
    tube(add(a,[.113,.078,0]),add(a,[.9,-.1,0]),.04,.04,iron,IRON,5);
    skip(2);aside(farSeed('rail/weight'),()=>lathe(add(a,[.95,-.34,0]),[[0,-.03],[.12,0],[.15,.03],[.15,.24],[.12,.27],[.045,.29],[0,.34]],10,iron));
    tube([x+.103,y+1.1,z],[x+.566,y+1.1,z],.03,.03,iron,IRON,5);
    arc([x+.55,y+1.1,z],Y,Z,.18,0,TAU,.015,iron,IRON,10);
    aside(farSeed('rail/crane'),()=>{
      const brass=T(0xb6864b),hub=[x+.55,y+1.1,z];
      for(let i=0;i<5;i++){
        const a=i*TAU/5;
        tube(hub,add(hub,[0,.18*cos(a),.18*sin(a)]),.013,.009,iron,IRON,4);
      }
      tube(at(hub,X,-.039),at(hub,X,.046),.052,.032,brass,BRASS,6,true);
      for(const h of [.631,1.079,3.105])lathe([x,y+h,z],[[.105,0],[.154,.024],[.154,.062],[.105,.079]],10,brass,BRASS);
      // The short king post and truss rod.
      const cap=at(a,Y,.789);
      tube(at(a,Y,.085),cap,.063,.046,iron,IRON,7,true);
      for(const end of [add(b,[.056,-.054,0]),add(a,[.847,-.086,0])])tube(cap,end,.018,.016,iron,IRON,5);
      lathe(cap,[[.042,-.024],[.077,0],[.077,.06],[.046,.09],[0,.164]],8,brass,BRASS);
      skip(4); // The two bands now share the bag's rings.
      // A dressed stone to stand on, bedded in the ramp.
      const seat=y+.05;
      box(x,seat-.2,z,.98,.4,.98,T(0x5c5850),ROCK);
    });
    // What last ran out of it froze where it fell: a stump under the mouth, and a thin skin
    // that spread over the ramp and away down it, no thicker anywhere than a hand.
    skip(8*22);
    aside(farSeed('rail/spill'),()=>{
      const cx=mouth[0]+.03,cz=mouth[2];
      spill(cx+.16,cz,.62,1.7);
      const foot=farGround(cx,cz)+.03;
      let last=[cx,foot,cz],w=.2;
      for(const [h,r] of [[.05,.13],[.12,.1],[.17,.055],[.2,0]]){
        const p=[cx+rnd(-.012,.012),foot+h,cz+rnd(-.012,.012)];
        tube(last,p,w,r,ice,ICE,8);last=p;w=r;
      }
    });
    farPillar(x,z,.36);
  }
  // The blank stone face toward the track carries the foundry's
  // wheel-and-wing casting. Bolt heads are confined to the outer rim,
  // away from the sash openings and the split side of the tank.
  function cisternCasting(){
    const [x,z]=TOWER,y=B0-.3+2.423;
    const bronze=T(0x937453),iron=T(0x40372f),stone=T(0x787165),green=T(0x465953);
    const p=(a,h,d=0)=>[x+a,y+h,z-2.099-d];
    const n=mul(Z,-1);
    tube(p(0,0,-.042),p(0,0,.065),.774,.697,stone,ROCK,16,true);
    tube(p(0,0,.064),p(0,0,.094),.622,.598,iron,IRON,16,true);
    disc(p(0,0,.096),n,.527,green,IRON,16);
    arc(p(0,0,.108),X,Y,.524,0,TAU,.031,bronze,BRASS,16);
    arc(p(0,0,.111),X,Y,.446,0,TAU,.019,iron,IRON,16);
    for(let i=0;i<12;i++){
      const a=i*TAU/12,q=(r,d)=>p(r*cos(a),r*sin(a),d);
      tube(q(.11,.114),q(.446,.114),.031,.021,bronze,BRASS,5);
      tube(q(.571,.083),q(.571,.115),.019,.024,bronze,BRASS,5,true);
    }
    tube(p(0,0,.084),p(0,0,.163),.163,.154,iron,IRON,10,true);
    tube(p(0,0,.159),p(0,0,.206),.103,.066,bronze,BRASS,8,true);
    for(const s of [-1,1]){
      for(let i=0;i<4;i++){
        const a=s*(.607-.024*i),h=.205-i*.133;
        const b=s*(1.431-.158*i),v=h+.311-.069*i;
        const A=p(a,h,.072),B=p(b,v,.05);
        beam(A,B,.108,.082,green,IRON);
        beam(at(A,Y,.039),at(B,Y,.039),.017,.091,bronze,BRASS);
        if(i===0)tube(p(b,v,-.02),p(b,v,.115),.049,.027,iron,IRON,6,true);
      }
      // Small sloped casements over the slits. Keep the lower edge
      // above the architrave, clear of the ladder on the western face.
      const point=(h,a,d)=>[x+(2.1+d)*s,y-2.423+h,z+a];
      block(point(3.017,0,.131),[0,0,.832],[0,.072,0],[.441*s,-.131,0],stone,ROCK);
      for(const a of [-.314,.314]){
        beam(point(2.714,a,.053),point(2.961,a,.222),.039,.046,bronze,IRON);
        tube(point(2.72,a,-.036),point(2.72,a,.063),.049,.037,iron,IRON,6,true);
      }
    }
    // Frost glazing the bottom edge of the gallery, above the split.
    const z0=z-2.35-.576,y0=B0-.3+4.4+2.5-.142;
    for(let j=0;j<4;j++){
      const a=x-2.34+j*1.17;
      box(a+.591,y0+.054,z0+.018,1.086,.019,.081,T(0x969fa6),PLASTER);
      for(let i=0;i<4;i++){
        const u=a+rnd(.084,.619);
        icicle([u,y0+.041,z0-.027],rnd(.079,.382),rnd(.014,.028));
      }
    }
  }

  // A hurricane lamp on the shelf beside the pump. Set the flame below
  // the slits and tuck its one small light behind the wall.
  function pumpLight(){
    const [x,z]=TOWER,base=B0-.3;
    const iron=T(0x38332a),gold=T(0xa17247),glass=T(0xffb45e,1.16);
    const c=[x-1.413,base+.925,z+.687];
    lathe(c,[[.106,0],[.112,.036],[.098,.069],[.066,.084],[.064,.114]],8,iron);
    lathe(c,[[.095,.062],[.104,.071],[.067,.088],[.062,.092]],8,gold,BRASS);
    // Taper the chimney into the hood. The bail folds forward,
    // keeping it clear of the eye right up to the shelf.
    lathe(c,[[.063,.107],[.085,.159],[.056,.259],[.05,.272]],8,glass,LAMP);
    lathe(c,[[.05,.253],[.093,.246],[.099,.268],[.051,.301],[.053,.328],[0,.332]],8,iron);
    lathe(c,[[.091,.251],[.104,.258],[.104,.264],[.095,.27]],8,gold,BRASS);
    for(const s of [-1,1]){
      const p=(r,h)=>add(c,[0,h,r*s]);
      tube(p(.083,.071),p(.113,.134),.01,.01,iron,IRON,5);
      tube(p(.113,.134),p(.118,.268),.01,.01,iron,IRON,5);
      tube(p(.118,.268),p(.044,.317),.01,.01,iron,IRON,5);
    }
    pipe(Array.from({length:10},(_,i)=>add(c,[.118*sin(i*PI/9),.265,.118*cos(i*PI/9)])),.006,Y,gold,BRASS,5);
    skip(14); // The old bail was seven lengths.
    farLight(add(c,[.143,.241,0]),[1.94,1.047,.42],5.9);
    // Spare washers stacked at one end. A little can and bent handle
    // sit at the other, inside the shelf's edges.
    for(const [d,count] of [[-.349,4],[-.435,2]]){
      const o=add(c,[d===-.349?.097:-.047,0,d]);
      for(let j=0;j<count;j++){
        const h=.02*j;
        lathe(o,[[.057,h],[.058,h+.019],[.031,h+.021],[.029,h]],7,j===2?gold:iron,IRON);
      }
    }
    const oil=add(c,[.036,0,.411]);
    lathe(oil,[[.091,0],[.089,.148],[.046,.191],[.026,.206],[0,.207]],7,gold,BRASS);
    tube(at(oil,Y,.198),add(oil,[.106,.319,0]),.015,.008,iron,IRON,5,true);
    arc(add(oil,[-.074,.087,0]),Y,mul(X,-1),.063,0,PI,.009,iron,IRON,7);
  }

  function waterTower(){
    const [cx,cz]=TOWER,base=B0-.3,stone=T(0x5d5951),iron=T(0x2b2622),ice=T(0xb0c5d4,.85);
    const half=2.1,wall=.45,height=4.1,SIDES=[[0,-1],[0,1],[-1,0],[1,0]];
    // Light has no way out through solid stone: whatever stands outside the walls and faces
    // the lamp within is darkened, but for the reveals of the door and the slits.
    const lamplight=batch,walled=build=>{
      batch={vertex:(p,n,u,v,c,m)=>{
        const dx=p[0]-cx,dz=p[2]-cz,h=p[1]-base,east=abs(dx)>abs(dz),t=abs(east?dz:dx);
        const open=east?t<.3&&h>1.4&&h<3:dz>0&&t<1&&h<2.4;
        const shut=max(abs(dx),abs(dz))>half-wall/2&&!open&&dot(n,[-1.4-dx,1.2-h,.7-dz])>0;
        lamplight.vertex(p,n,u,v,shut?mul(c,.1):c,m);
      }};
      build();batch=lamplight;
    };
    // Coursed stone walls, a door on the yard side and slit windows east and west.
    for(let y=0;y<height;){
      const h=rnd(.3,.42);
      for(const [nx,nz] of SIDES){
        const along=nz?X:Z;
        for(let t=-half;t<half;){
          const w=min(half-t,rnd(.45,.95)),mid=t+w/2;
          // Trim the actual stone edges, including the first and last
          // courses of an opening. Midpoint tests left jagged jambs and
          // could put a whole ashlar across the slit or the doorway.
          aside(seed,()=>{
            const limit=nx?half-wall:half,a=max(t,-limit),b=min(t+w,limit);
            const top=min(y+h,height),col=vary(stone,.55,1.15);
            const stoneBlock=(l,r,lo,hi)=>{
              if(r-l<.019||hi-lo<.019)return;
              const c=[cx+nx*(half-wall/2)+along[0]*(l+r)/2,base+(lo+hi)/2,cz+nz*(half-wall/2)+along[2]*(l+r)/2];
              walled(()=>block(c,mul(along,r-l-.013),[0,hi-lo-.012,0],[abs(nx)*wall,0,abs(nz)*wall],col,ROCK));
            };
            const gap=nx?.18:.62,low=nx?1.6:0,high=nx?2.8:2.15;
            if(nz===-1||y>=high||top<=low||a>=gap||b<=-gap)stoneBlock(a,b,y,top);
            else{
              stoneBlock(a,-gap,y,top);stoneBlock(gap,b,y,top);
              if(y<low)stoneBlock(max(-gap,a),min(gap,b),y,low);
              if(top>high)stoneBlock(max(-gap,a),min(gap,b),high,top);
            }
          });
          // Preserve the stone colour and UV draws from the original wall.
          if(!(nz===1&&abs(mid)<.62&&y<2.15)&&!(nx!==0&&abs(mid)<.18&&y>1.6&&y<2.8))skip(3);
          t+=w;
        }
      }
      y+=h;
    }
    // Quoins at the corners, the lintel over the door.
    for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]])for(let y=0;y<height-.2;y+=.6)
      walled(()=>box(cx+sx*(half-.2),base+y+.28,cz+sz*(half-.2),.44,.28,.44,vary(T(0x6f6a61),.8,1.1),SLATE));
    box(cx,base+2.295,cz+half-.2,1.5,.33,.526,vary(T(0x6f6a61),.8,1),SLATE);
    // The door, hanging off its top hinge, open against the wall.
    block([cx-.68,base+1.02,cz+half+.48],[0,0,.92],[0,1.95,0],[.05,0,0],T(0x3a2f26),WOOD);
    // Inside: the pump with its flywheel, pipes up through the roof, a shelf.
    farRoom([cx-half+wall,base,cz-half+wall],[cx+half-wall,base+height,cz+half-wall]);
    box(cx+.15,base+.3,cz-.5,1.6,.12,.7,T(0x2c2a27),IRON);
    tube([cx-.3,base+.6,cz-.5],[cx+.6,base+.6,cz-.5],.22,.22,iron,IRON,12,true);
    // Put the flywheel outboard of the plinth. Its bottom segment
    // previously ran through both the bedplate and the west footing.
    const fw=[cx-.79,base+.8,cz-.5];
    arc(fw,Z,Y,.55,0,TAU,.035,iron,IRON,16);
    for(let k=0;k<6;k++){const a=k/6*TAU;tube(fw,add(fw,[0,sin(a)*.55,cos(a)*.55]),.02,.02,iron,IRON,4)}
    tube([cx-.875,fw[1],cz-.5],[cx-.25,fw[1],cz-.5],.04,.04,iron,IRON,6);
    tube([cx+.6,base+.6,cz-.5],[cx+.6,base+height+.6,cz-.5],.08,.08,iron,IRON,8);
    tube([cx+.9,base,cz+.4],[cx+.9,base+height+.6,cz+.4],.07,.07,iron,IRON,8);
    box(cx-1.42,base+.9,cz+.7,.483,.05,1.2,vary(T(0x403428),.8,1),WOOD);
    farBox(cx-1.15,cx+.95,cz-.95,cz-.05,base-1,base+1.3);
    const h2=half-wall/2;
    farWall(cx-h2,cz-h2,cx+h2,cz-h2,wall,base-1,base+height);
    farWall(cx-h2,cz-h2,cx-h2,cz+h2,wall,base-1,base+height);
    farWall(cx+h2,cz-h2,cx+h2,cz+h2,wall,base-1,base+height);
    farWall(cx-h2,cz+h2,cx-.62-wall/2,cz+h2,wall,base-1,base+height);
    farWall(cx+.62+wall/2,cz+h2,cx+h2,cz+h2,wall,base-1,base+height);
    farPillar(cx+.9,cz+.4,.08,base-1,base+height);
    farWall(cx-.68,cz+half+.02,cx-.68,cz+half+.94,.05,base-1,base+2);
    // Bearers across the walls, then the tank of riveted plates, split by the frost.
    const ty=base+height+.3,th=2.5,tw=2.35;
    aside(farSeed('rail/wheel'),cisternCasting);
    aside(farSeed('rail/pump lamp'),pumpLight);
    aside(farSeed('rail/pump'),()=>{
      const brass=T(0xa47a48),paint=T(0x423d35);
      tube(at(fw,X,-.079),at(fw,X,.089),.103,.098,paint,IRON,8,true);
      tube(at(fw,X,-.094),at(fw,X,-.067),.061,.065,brass,BRASS,7,true);
      // A split journal, a cast foot on the pump bed and paired
      // collars where the delivery pipes pass through the tank floor.
      box(cx-.461,base+.562,cz-.5,.134,.438,.183,paint,IRON);
      tube(at(fw,X,.226),at(fw,X,.426),.105,.105,paint,IRON,9,true);
      for(const s of [-1,1])tube(at(fw,X,.313+.087*s),at(fw,X,.313+.109*s),.109,.106,brass,BRASS,9);
      for(const [u,z] of [[.6,-.5],[.9,.4]]){
        const p=h=>[cx+u,base+h,cz+z];
        for(const h of [1.061,2.808,4.32]){
          tube(p(h),p(h+.065),.121,.121,paint,IRON,8,true);
          tube(p(h+.025),p(h+.046),.127,.127,brass,BRASS,8,true);
        }
      }
      tube([cx+.6,base+1.093,cz-.5],[cx+.9,base+1.093,cz+.4],.044,.044,iron,IRON,7);
      tube([cx+.9,base-.04,cz+.4],[cx+.9,base+.106,cz+.4],.151,.119,paint,IRON,8,true);
      // The open door has an inner face and a narrow latch rail too.
      for(let i=1;i<5;i++)box(cx-.654,base+1.019,cz+half+.022+i*.183,.006,1.938,.011,T(0x231a16),WOOD);
      tube([cx-.743,base+1.003,cz+half+.847],[cx-.576,base+1.003,cz+half+.847],.032,.032,brass,BRASS,7,true);
    });
    aside(farSeed('rail/tank fittings'),()=>walled(()=>{
      const dark=T(0x34312b),coping=T(0x736f64),brass=T(0x96764d);
      for(const [nx,nz] of SIDES){
        const p=(t,h,d)=>[cx+nx*d+(nz?t:0),base+h,cz+nz*d+(nx?t:0)];
        const along=nz?X:Z,normal=[nx,0,nz];
        // A recessed mortar core seals the daylight between courses.
        const core=(a,b,lo,hi)=>block(p((a+b)/2,(lo+hi)/2,h2),mul(along,b-a),mul(Y,hi-lo),
          mul(normal,wall-.066),dark,ROCK);
        const limit=nx?half-wall+.033:half-.033;
        if(nz===-1)core(-limit,limit,0,height);
        else{
          const gap=nx?.18:.62;
          core(-limit,-gap,0,height);core(gap,limit,0,height);
          core(-gap,gap,nx?2.8:2.15,height);
          if(nx){
            core(-gap,gap,0,1.6);
            for(const s of [-1,1])post(...p(s*.204,2.2,half+.023),.084,1.22,.084,coping,ROCK);
            for(const h of [1.516,2.884])
              block(p(0,h,half),mul(along,.68),mul(Y,.166),mul(normal,.223),coping,ROCK);
            for(const t of [-.074,.074])tube(p(t,1.58,half-.122),p(t,2.83,half-.122),.014,.014,iron,IRON,4);
          }
        }
        block(p(0,4.018,half+.044),mul(along,nx?4.123:4.453),mul(Y,.165),mul(normal,.165),coping,ROCK);
        // Canted corbels under the bearers, then angle iron stiffeners
        // between the riveted plates of the cistern above them.
        for(const s of [-1,1]){
          beam(p(s*1.5,3.52,half-.06),p(s*1.5,4.329,tw-.04),.139,.104,dark,IRON,along);
          block(p(s*1.5,3.603,half+.017),mul(Y,.251),mul(along,.221),mul(normal,.084),iron,IRON);
          block(p(0,4.4+th/2+s*th/6,tw+.043),mul(along,nx?2*tw+.022:2*tw+.151),mul(Y,.058),mul(normal,.064),iron,IRON);
        }
        for(const d of [-tw,-tw/2,0,tw/2,tw])block(p(d,4.4+th/2,tw+.043),mul(Y,th),mul(along,.077),mul(normal,.068),iron,IRON);
      }
      // Door hanging from a pair of forged straps. Support the pump,
      // shelf and pulley independently so the open room reads from either side.
      for(const h of [.464,1.729]){
        tube([cx-.68,base+h-.123,cz+half+.021],[cx-.68,base+h+.123,cz+half+.021],.047,.047,iron,IRON,6,true);
        box(cx-.644,base+h,cz+half+.406,.043,.067,.766,iron,IRON);
        for(const a of [.174,.671])tube([cx-.637,base+h,cz+half+a],[cx-.606,base+h,cz+half+a],.023,.017,brass,BRASS,5,true);
      }
      for(const s of [-1,1]){
        beam([cx-1.675,base+.57,cz+.7+s*.45],[cx-1.21,base+.879,cz+.7+s*.45],.058,.072,dark,IRON);
        box(cx+.15+s*.626,base+.094,cz-.5,.28,.33,.634,coping,ROCK);
        box(cx+.15+s*.364,base+.386,cz-.5,.106,.094,.174,brass,BRASS);
      }
      for(const h of [base+1.21,base+3.86,ty+.161,ty+th-.115]){
        const x=mix(cx-half-.25,cx-tw-.2,(h-base)/(ty+th+.6-base));
        for(const s of [-1,1])tube([x,h,cz-1+s*.25],[cx-(h<ty?half:tw),h,cz-1+s*.25],.027,.027,iron,IRON,5);
      }
      const gauge=cx-tw-.06;
      for(let j=0;j<12;j++)box(gauge-.043,ty+.262+j*.179,cz+.907,.014,.02,j%3===0?.21:.114,T(0xb8ae87),WOOD);
      for(const h of [ty+.544,ty+th-.544])box(gauge+.02,h,cz+.9,.104,.069,.28,iron,IRON);
      beam([gauge+.1,ty+th-.195,cz+.9],[gauge-.1,ty+th+.106,cz+.9],.058,.064,iron,IRON);
      // Narrow inspection gallery returning around the corner to the ladder.
      const deck=ty+th-.142,z=cz-tw-.576;
      box(cx+.041,deck,z+.268,4.794,.098,.577,dark,WOOD);
      box(cx-tw-.294,deck,z+.761,.568,.098,1.509,dark,WOOD);
      for(let j=0;j<5;j++){
        const x=cx+(j-2)*1.174;
        beam([x,deck-.552,cz-tw+.013],[x,deck-.041,z+.054],.067,.076,iron,IRON);
        post(x,deck+.427,z,.055,.998,.055,iron,IRON);
        lathe([x,deck+.913,z],[[.041,0],[.063,.021],[.05,.064],[0,.098]],6,iron);
      }
      for(const dz of [0,.765,1.489])post(cx-tw-.546,deck+.418,z+dz,.055,.971,.055,iron,IRON);
      for(const h of [deck+.46,deck+.857]){
        tube([cx-tw-.55,h,z],[cx+tw,h,z],.029,.029,iron,IRON,6);
        tube([cx-tw-.55,h,z],[cx-tw-.55,h,z+1.49],.029,.029,iron,IRON,6);
      }
    }));
    for(const dz of [-1.5,-.5,.5,1.5])box(cx,base+height+.15,cz+dz,4.9,.3,.3,vary(T(0x2e261f),.8,1),WOOD);
    for(const [nx,nz] of SIDES){
      const along=nz?X:Z;
      // The angle iron hides the tops of the rivets. Only the plates
      // standing proud of their neighbours cover the backs as well.
      const back=nx>0?JOINT.u0:nx<0?JOINT.u1:nz>0?JOINT.w0:JOINT.w1;
      for(let i=0;i<4;i++)for(let j=0;j<3;j++){
        const seated=JOINT.v1|(i%2?back:0);
        const t=-tw+(i+.5)*tw/2,y=ty+(j+.5)*th/3,c=[cx+nx*tw+along[0]*t,y,cz+nz*tw+along[2]*t];
        block(add(c,[nx*.01*(i%2),0,nz*.01*(i%2)]),mul(along,tw/2-.01),[0,th/3-.01,0],[abs(nx)*.03,0,abs(nz)*.03],vary(T(0x3a2c24),.75,1.2),IRON);
        for(let r=0;r<6;r++){
          const q=add(c,add(mul(along,-tw/4+(r+.5)*tw/12),[nx*.03,th/6-.04,nz*.03]));
          box(q[0],q[1],q[2],.03,.03,.03,T(0x2f2520),IRON,seated);
        }
        if(nx===1&&i===1&&j===0){
          // The split, with ice bulging out of it and hanging down the stone.
          for(let k=0;k<7;k++)lump(add(c,[.035+rnd(0,.041),rnd(-.4,.3),rnd(-.4,.4)]),[rnd(.084,.136),rnd(.12,.3),rnd(.06,.15)],vary(ice,.8,1.1),ICE,7,4,.15);
          for(let k=0;k<12;k++){
            const p=add(c,[.08,-.4,rnd(-.5,.5)]),l=rnd(.8,3.8);
            tube(p,add(p,[rnd(.1,.35),-l,rnd(-.1,.1)]),rnd(.04,.12),.01,vary(ice,.8,1.1),ICE,6);
          }
        }
      }
      for(const y of [ty+.02,ty+th-.02])box(cx+nx*(tw+.04),y,cz+nz*(tw+.04),nz?2*tw+.14:.06,.06,nx?2*tw+.02:.06,iron,IRON);
    }
    box(cx,ty+.01,cz,2*tw,.02,2*tw,T(0x2b2622),IRON);
    // The water inside frozen solid, heaved up a little proud of the rim.
    box(cx,ty+th-.1,cz,2*tw-.06,.05,2*tw-.06,ice,ICE);
    for(let i=0;i<6;i++)lump([cx+rnd(-1.8,1.8),ty+th-.05,cz+rnd(-1.8,1.8)],[rnd(.3,.8),rnd(.05,.18),rnd(.3,.8)],vary(ice,.9,1.1),ICE,8,3,.2);
    for(let i=0;i<40;i++){
      const [nx,nz]=SIDES[floor(rnd(0,4))],t=rnd(-tw,tw);
      icicle([cx+nx*(tw+.03)+(nz?t:0),ty,cz+nz*(tw+.03)+(nx?t:0)],rnd(.08,.9)*(rnd()<.15?2.2:1),rnd(.01,.035));
    }
    // The float gauge on the west face: a pulley, a board, its pointer.
    const gx=cx-tw-.06;
    box(gx-.02,ty+th*.5,cz+.9,.04,2.2,.25,T(0x5a5246),WOOD);
    tube([gx-.14,ty+th+.1,cz+.9],[gx-.06,ty+th+.1,cz+.9],.12,.12,iron,IRON,10,true);
    tube([gx-.1,ty+th+.1,cz+.9],[gx-.06,ty+th*.3,cz+.9],.006,.006,iron,IRON,3);
    box(gx-.055,ty+th*.3,cz+.9,.034,.034,.3,T(0x8a1f15),IRON);
    // The ladder up the west face and over the rim.
    for(const dz of [-.25,.25]){
      tube([cx-half-.25,base,cz-1+dz],[cx-tw-.2,ty+th+.6,cz-1+dz],.025,.025,iron,IRON,5);
      tube([cx-tw-.2,ty+th+.6,cz-1+dz],[cx-tw+.15,ty+th+.6,cz-1+dz],.025,.025,iron,IRON,5);
      aside(seed,()=>{
        const end=[cx-tw+.15,ty+th+.6,cz-1+dz];
        tube(end,at(end,Y,-.622),.025,.025,iron,IRON,5);
        box(cx-tw+.077,ty+th-.024,cz-1+dz,.227,.073,.074,iron,IRON);
      });
    }
    for(let k=0;k<22;k++){
      const f=(k+.5)/22,y=mix(base,ty+th+.6,f),x=mix(cx-half-.25,cx-tw-.2,f);
      if(k!==9)tube([x,y,cz-1.25],[x,y,cz-.75],.014,.014,iron,IRON,4);
    }
    farPillar(cx-half-.3,cz-1,.3,base-1,base+2);
    // The overflow pipe down the east side, cased in ice to the ground.
    const ox=cx+tw+.15,oz=cz-1.2;
    tube([cx+tw,ty+th-.3,oz],[ox,ty+th-.3,oz],.06,.06,iron,IRON,6);
    tube([ox,ty+th-.3,oz],[ox,base+.2,oz],.06,.06,iron,IRON,6);
    for(let y=base+.2;y<ty+th-.4;y+=rnd(.25,.45))lump([ox+rnd(-.05,.05),y,oz+rnd(-.05,.05)],[rnd(.12,.22),rnd(.2,.35),rnd(.12,.22)],vary(ice,.85,1.1),ICE,7,4,.18);
    skip(9*23); // Nine flat lumps of ice that used to lie here.
    aside(farSeed('rail/overflow'),()=>spill(ox+.75,oz-.1,1.15,1.35));
    farPillar(ox,oz,.35);
  }

  // ---- The signals.
  // The home signal: a tall timber post with a ladder, the arm on a pivot near the top, its
  // spectacle of red and green glass before a lamp that is lit.
  // Stand the ladder off the post on iron straps instead of leaving
  // two rails planted in the verge with no upper fixing.
  function ladderStraps(x,y,z,h,offset,half,iron){
    for(const level of [1.15,h-.27]){
      box(x+offset,y+level,z,.042,.049,half*2+.041,iron,IRON);
      for(const s of [-1,1])beam([x+.071,y+level,z+s*.077],
        [x+offset,y+level,z+s*half],.043,.032,iron,IRON);
    }
  }
  function homeSignal(){
    const [x,z]=SIGNAL,y=farGround(x,z),white=T(0xc8c1b0),iron=T(0x24221f),dark=T(0x1e1d1c);
    block([x,y+3.8,z],[0,7.6,0],[.22,0,0],[0,0,.22],vary(white,.8,.95),WOOD);
    block([x,y+.3,z],[0,1.2,0],[.3,0,0],[0,0,.3],T(0x1d1a17),WOOD);
    lathe([x,y+7.6,z],[[.15,0],[.15,.05],[.03,.35],[.05,.4],[0,.5]],4,dark,IRON);
    // The ladder up the back of the post to the lamp stage.
    for(const dz of [-.18,.18])tube([x+.3,y,z+dz],[x+.3,y+5.4,z+dz],.02,.02,iron,IRON,4);
    for(let k=0;k<17;k++)tube([x+.3,y+.3+k*.3,z-.18],[x+.3,y+.3+k*.3,z+.18],.012,.012,iron,IRON,4);
    box(x+.25,y+5.4,z,.6,.04,.6,iron,IRON);
    for(const dz of [-.3,.3])tube([x+.55,y+5.4,z+dz],[x+.55,y+6.2,z+dz],.012,.012,iron,IRON,4);
    tube([x+.55,y+6.2,z-.3],[x+.55,y+6.2,z+.3],.012,.012,iron,IRON,4);
    // The lamp: a case on a bracket behind the spectacle, its lens toward the west.
    const pivot=[x-.16,y+6.55,z+.11],lamp=add(pivot,[.1,-.05,.35]);
    state.pivot=pivot;
    box(lamp[0]+.14,lamp[1],lamp[2],.26,.34,.24,dark,IRON);
    lathe([lamp[0]+.14,lamp[1]+.17,lamp[2]],[[.15,0],[.04,.14],[.05,.2]],4,dark,IRON);
    tube([x,lamp[1]-.2,z+.1],[lamp[0]+.14,lamp[1]-.17,lamp[2]],.02,.02,iron,IRON,4);
    disc([lamp[0]+.271,lamp[1],lamp[2]],[1,0,0],.04,T(0xffe0b0,1.2),LAMP,8);
    aside(farSeed('rail/signal-bearing'),()=>{
      ladderStraps(x,y,z,5.4,.3,.18,iron);
      for(const side of [-1,1])beam([x+.073,y+4.94,z+side*.087],
        [x+.49,y+5.388,z+side*.255],.046,.041,iron,IRON);
      box(x-.097,pivot[1],z+.061,.066,.273,.248,dark,IRON);
      box(x+.083,lamp[1]-.177,lamp[2],.296,.025,.264,dark,IRON);
      tube([x,lamp[1]-.467,z+.067],at(lamp,Y,-.176),.021,.019,iron,IRON,5);
      // Rod and balance lever are pinned to the fixed bracket.
      for(const h of [1.39,6.397])tube([x-.161,y+h,z+.094],[x+.026,y+h,z+.094],.034,.032,iron,IRON,6,true);
      box(x-.086,y+6.415,z+.097,.077,.119,.096,dark,IRON);
    });
    // The arm and its spectacle turn together about the pivot. They are an actor of the far
    // side, so the signal can move without anything being built again.
    const arm=actors.farRailSignalArm=new Actor();
    arm.region=1;arm.castShadow=false;
    into(arm,()=>{
      const red=T(0x7a1a14),stripe=T(0xd2cbbb),back=T(0xcfc8b8);
      // The blade: red with a white band on the face toward the trains, white behind.
      block(add(pivot,[0,0,-.75]),[0,0,1.3],[0,.24,0],[.037,0,0],red,WOOD);
      block(add(pivot,[-.02,0,-1.05]),[0,0,.14],[0,.245,0],[.004,0,0],stripe,WOOD);
      block(add(pivot,[.02,0,-.75]),[0,0,1.3],[0,.24,0],[.004,0,0],back,WOOD);
      block(add(pivot,[.024,0,-1.05]),[0,0,.14],[0,.245,0],[.004,0,0],dark,WOOD);
      // The spectacle casting with its two glasses, and the hub.
      block(add(pivot,[0,-.08,.2]),[0,0,.5],[0,.12,0],[.03,0,0],dark,IRON);
      block(add(pivot,[0,-.24,.3]),[0,.2,.1],[0,0,.08],[.03,0,0],dark,IRON);
      for(const [h,r,color] of [[-.05,.35,0x5a1512],[-.275,.222,0x123a24]]){
        const seat=add(pivot,[0,h,r]),lip=at(seat,X,-.022);
        aside(seed,()=>tube(seat,lip,.095,.093,dark,IRON,10));
        disc(at(lip,X,-.002),[-1,0,0],.09,T(color),GLASS,12);
        arc(lip,Z,Y,.095,0,TAU,.012,dark,IRON,10);
      }
      tube(add(pivot,[-.05,0,0]),add(pivot,[.12,0,0]),.04,.04,iron,IRON,8,true);
      // This jaw and both bolts must swing with the arm. A fixed join
      // leaves a gap as soon as the spectacle moves to the green lens.
      aside(farSeed('rail/signal-jaw'),()=>{
        box(...at(pivot,Z,-.069),.051,.151,.26,iron,IRON);
        for(const dz of [0,-.16]){
          const axis=at(pivot,Z,dz),r=dz?.025:.058;
          tube(at(axis,X,-.023),at(axis,X,-.056),r,r*.78,agedGold,BRASS,6,true);
        }
      });
    });
    // The lit aspect before the lens, red or green, one drawn at a time.
    const aspect=(name,col)=>{
      const a=actors[name]=new Actor();
      a.region=1;a.castShadow=false;
      into(a,()=>disc(add(pivot,[-.026,-.05,.35]),[-1,0,0],.07,col,LAMP,12));
      return a;
    };
    state.red=aspect('farRailSignalRed',T(0xff3a24,1.4));
    state.green=aspect('farRailSignalGreen',T(0x4dff9a,1.1));
    state.arm=arm;
    state.light=farLight(add(pivot,[-.3,-.05,.35]),[1.5,.16,.07],4.5);
    // The rod down the post from the balance lever, which the signal wire pulls.
    tube([x-.13,y+6.4,z+.1],[x-.13,y+1.4,z+.1],.01,.01,iron,IRON,4);
    beam([x-.14,y+1.4,z+.05],[x-.14,y+1.25,z+.7],.04,.03,iron,IRON);
    box(x-.14,y+1.22,z+.72,.08,.12,.12,iron,IRON);
    farPillar(x,z,.25);
    // The hook far-director.js looks for: aspect 0 as built (danger), 1 the other (clear).
    far.signal={lamp:state.light,at:[x,y,z],set:aspect=>signal(aspect)};
    signal(0);
  }
  // The distant signal: a shorter post, a fishtailed arm fixed at caution, its lamp out.
  function distantSignal(){
    const [x,z]=DISTANT,y=farGround(x,z),white=T(0xbcb5a5),dark=T(0x1e1d1c),iron=T(0x24221f);
    block([x,y+2.8,z],[0,5.6,0],[.2,0,0],[0,0,.2],vary(white,.75,.9),WOOD);
    lathe([x,y+5.6,z],[[.13,0],[.13,.05],[.03,.3],[0,.4]],4,dark,IRON);
    const p=[x-.15,y+4.9,z+.1],amber=T(0x8a6a17);
    block(add(p,[0,.02,-.6]),[0,0,1.0],[0,.22,0],[.037,0,0],amber,WOOD);
    // Two solid points, with the edge and the return inside the notch.
    for(const sd of [-1,1]){
      const a=add(p,[-.0185,.02+sd*.11,-1.1]),b=add(p,[-.0185,.02,-1.1]),c=add(p,[-.0185,.02+sd*.11,-1.3]);
      const other=q=>at(q,X,.037);
      for(const nx of [-1,1])for(const q of nx*sd>0?[a,b,c]:[a,c,b])
        V(nx>0?other(q):q,[nx,0,0],q[2],q[1],amber,WOOD);
      face(a,c,other(c),other(a),mul(Y,sd),amber,WOOD,.2,.037);
      face(b,c,other(c),other(b),norm([0,-sd*.2,-.11]),amber,WOOD,.228,.037);
    }
    block(add(p,[-.02,.02,-.7]),[0,0,.08],[0,.22,0],[.004,0,0],dark,WOOD);
    box(p[0]+.12,p[1]-.4,p[2]+.3,.24,.3,.22,dark,IRON);
    aside(farSeed('rail/distant'),()=>{
      ladderStraps(x,y,z,4.4,.28,.16,iron);
      box(...add(p,[0,.02,-.057]),.053,.157,.251,iron,IRON);
      tube(at(p,X,-.063),at(p,X,.201),.059,.059,iron,IRON,7,true);
      const foot=[x-.028,p[1]-.552,p[2]+.3];
      box(...foot,.263,.037,.258,dark,IRON);
      for(const h of [0,-.288])beam([x,foot[1]+h,z+.08],foot,.042,.04,iron,IRON);
      lathe(at(foot,Y,.302),[[.167,0],[.049,.106],[.046,.159],[0,.168]],4,dark,IRON);
      const lens=add(p,[-.027,-.4,.3]);
      tube(at(lens,X,.029),lens,.091,.078,iron,IRON,10);
      disc(lens,[-1,0,0],.076,T(0x111214),GLASS,10);
      arc(lens,Y,Z,.077,0,TAU,.01,iron,IRON,10);
    });
    for(let k=0;k<13;k++)tube([x+.28,y+.3+k*.32,z-.16],[x+.28,y+.3+k*.32,z+.16],.012,.012,iron,IRON,4);
    for(const dz of [-.16,.16])tube([x+.28,y,z+dz],[x+.28,y+4.4,z+dz],.02,.02,iron,IRON,4);
    farPillar(x,z,.22);
  }
  // The ground frame by the home signal: a timber box of three levers, and the signal wire
  // back to the post on its pulley stakes.
  function leverFrame(){
    const x=SIGNAL[0]+7.5,z=SIGNAL[1]-.4,y=farGround(x,z),wood=T(0x3b3128),iron=T(0x24221f);
    box(x,y+.18,z,1.3,.36,.55,vary(wood,.8,1),WOOD);
    box(x,y+.37,z,1.25,.03,.12,iron,IRON);
    const cols=[T(0x6e1a14),T(0x6e1a14),T(0x1b1b1b)];
    for(let k=0;k<3;k++){
      const lx=x-.4+k*.4,tilt=k===2?.343:-.35;
      const along=[sin(tilt),cos(tilt),0],grip=t=>at([lx,y+.38,z],along,t);
      tube(grip(0),grip(.992),.025,.02,cols[k],IRON,5);
      tube(grip(.953),grip(1.108),.032,.028,T(0x8a8478),IRON,6,true);
    }
    farBox(x-.7,x+.7,z-.3,z+.3,y-1,y+1);
    const pts=[[x-.633,y+.25,z]];
    for(let k=1;k<=3;k++){
      const px=mix(x-.7,SIGNAL[0]+.2,k/3),pz=z+.05,py=farGround(px,pz)+.35;
      box(px,py-.2,pz,.06,.45,.06,vary(wood,.8,1),WOOD);
      tube([px,py,pz+.023],[px,py,pz+.09],.06,.06,iron,IRON,8,true);
      pts.push([px,py+.06,pz+.065]);
    }
    pts.push([SIGNAL[0]-.14,farGround(...SIGNAL)+1.25,SIGNAL[1]+.7]);
    wire(pts,.004,T(0x3a3632),IRON,3);
  }

  // ---- The telegraph line along the south side of the railway, and the boundary fence.
  // A trailing wire follows the contour of the bank. Keep only the
  // bends that lift it over a ridge or carry it down into a hollow.
  function trailingWire(a,b,col){
    const count=Math.ceil(abs(b[0]-a[0])/(s*.6)),path=[a],points=[a];
    for(let i=1;i<count;i++){
      const [x,,z]=lerp(a,b,i/count);
      path.push([x,farGround(x,z)+.013,z]);
    }
    path.push(b);
    const fit=(i,j)=>{
      let worst=.009,split;
      for(let k=i+1;k<j;k++){
        const gap=abs(path[k][1]-mix(path[i][1],path[j][1],(k-i)/(j-i)));
        if(gap>worst){worst=gap;split=k}
      }
      if(split){fit(i,split);fit(split,j)}
      else points.push(path[j]);
    };
    fit(0,count);
    aside(seed,()=>wire(points,.006,col,IRON,3));
    skip(4); // Previously two straight lengths.
  }

  function telegraph(){
    const poles=[];
    const wood=T(0x3a322b),iron=T(0x26231f),glassy=T(0xc4c8bf,.95),wireCol=T(0x37332e);
    for(const x of POLES){
      const z=poleZ(x),y=farGround(x,z)-.1,broken=x===-83;
      const lean=[rnd(-.04,.04)+(x===-125?.16:0),rnd(-.03,.03)],h=rnd(7.1,7.7);
      const up=norm([sin(lean[0]),1,sin(lean[1])]),top=at([x,y,z],up,h),ups=[];
      if(broken){
        // Snapped a man's height up; the top lies along the cess with its arms.
        const snap=at([x,y,z],up,1.8);
        tube([x,y,z],snap,.14,.13,vary(wood,.8,1),WOOD,8,true);
        for(let k=0;k<5;k++){
          const a=k/5*TAU;
          tube(at(snap,up,-.016),add(snap,[cos(a)*.06,rnd(.1,.35),sin(a)*.06]),.04,.005,wood,WOOD,4);
        }
        const fall=[x+5.5,farGround(x+5.5,z+.6)+.094,z+.6],base=[x+.3,farGround(x+.3,z+.6)+.112,z+.6];
        tube(base,fall,.13,.1,vary(wood,.8,1),WOOD,8,true);
        const axis=norm(sub(fall,base));
        for(const [o,w] of [[-.6,1.8],[-1.3,1.4]]){
          const arm=add(lerp(fall,base,-o/5.2),[0,.119,-.2]);
          box(...arm,.1,.08,w,vary(wood,.7,1),WOOD);
          // The pins now face along the fallen pole. Its two nearest
          // insulators sheared off when the arms twisted on their bolts.
          aside(farSeed('rail/fallen arm/'+o),()=>{
            const strap=add(arm,[0,.044,.2]);
            box(...strap,.107,.016,.165,iron,IRON);
            stud(at(strap,Y,.007),Y,.026,.016,iron);
            for(let k=0;k<4;k++){
              const p=at(arm,Z,-w/2+.12+k*(w-.24)/3),q=d=>at(p,axis,d);
              tube(q(.043),q(k===2?.089:.136),.011,.01,iron,IRON,4,true);
              if(k===2)continue;
              const cracked=k===(w<1.5?0:3);
              tube(q(.119),q(cracked?.15:.213),.046,cracked?.036:.032,
                vary(glassy,.62,.9),PLASTER,6,true);
            }
          });
        }
        farWall(fall[0]-5.2,fall[2],fall[0],fall[2],.28,fall[1]-1,fall[1]+.3);
        farPillar(x,z,.18,y-1,y+1.9);
        for(let k=0;k<8;k++)ups.push(null);
      } else {
        tube([x,y,z],top,.14,.1,vary(wood,.8,1.1),WOOD,8);
        lathe(top,[[.11,0],[.06,.08],[0,.12]],6,T(0x2a2622),IRON);
        // Two crossarms let into the pole and strapped to it, with flat iron braces under them
        // and four white insulators each on their pins.
        for(const [dy,w] of [[-.35,1.9],[-.95,1.5]]){
          const c=at(at(top,up,dy),X,.06);
          box(c[0],c[1],c[2],.085,.11,w,vary(wood,.7,1),WOOD);
          // Seat each brace against the pole's actual lean, especially
          // on the listing pole just west of the break.
          const foot=at(at(top,up,dy-.46),X,.094);
          for(const sd of [-1,1])beam(at(foot,Z,sd*.02),add(c,[.052,-.03,sd*.46]),.034,.01,iron,IRON,X);
          aside(farSeed('rail/arm'+x+dy),()=>{
            box(c[0]+.05,c[1],c[2],.014,.17,.1,iron,IRON);
            stud([c[0]+.056,c[1],c[2]],X,.024,.026,iron);
          });
          for(let k=0;k<4;k++){
            const p=add(c,[0,.05,-w/2+.12+k*(w-.24)/3]),cracked=rnd()<.08;
            tube(p,add(p,[0,.097,0]),.01,.01,iron,IRON,4);
            const cup=cracked?[[.006,.01],[.042,0],[.03,.05],[0,.058]]:[[.006,.012],[.046,0],[.034,.05],[.036,.095],[0,.125]];
            lathe(add(p,[0,.08,0]),cup,6,vary(glassy,.8,1.2),PLASTER);
            ups.push(cracked?null:add(p,[0,.18,0]));
          }
        }
        // Climbing irons up both sides, a lineman's reach above the ground, and a blank plate.
        aside(farSeed('rail/pole'+x),()=>{
          for(let k=0;k<9;k++){
            const sd=k%2?1:-1,o=at([x,y,z],up,2.5+k*.42),r=.14-.04*(2.5+k*.42)/h;
            tube(at(o,Z,sd*(r-.02)),at(o,Z,sd*(r+.13)),.011,.011,iron,IRON,3);
          }
          const o=at([x,y,z],up,1.72);
          box(o[0],o[1],o[2]+.128,.15,.2,.02,T(0x9a968a),PAINT);
          for(const v of [.42,h-1.2])tube(at([x,y,z],up,v),at([x,y,z],up,v+.045),.147-.04*v/h,.147-.04*v/h,iron,IRON,8,true);
        });
        farPillar(x,z,.18);
      }
      poles.push({x,z,ups,top});
    }
    for(let i=1;i<poles.length;i++){
      const a=poles[i-1],b=poles[i];
      for(let k=0;k<8;k++){
        const pa=a.ups[k],pb=b.ups[k];
        if(pa&&pb){
          if(rnd()<.06)continue;
          span(pa,pb,rnd(.45,.75)+(i===4?.4:0),.006,wireCol,10);skip(4);
        } else if(pa||pb){
          // A wire down: from the standing pole it droops to the ground and lies there.
          const from=pa||pb,to=pa?b:a,mz=mix(from[2],to.z,.55)+rnd(-.5,.5),mx=mix(from[0],to.x,.55);
          const mid=[mx,farGround(mx,mz)+.03,mz],ex=mix(from[0],to.x,.9),ez=mz+rnd(-.6,.6);
          const end=[ex,farGround(ex,ez)+.03,ez];
          span(from,mid,.4,.006,wireCol,10);
          trailingWire(mid,end,wireCol);
        }
      }
    }
    // Stays at the two end poles.
    for(const [p,dir] of [[poles[0],-1],[poles[poles.length-1],1]]){
      const gx=p.x+dir*3.4,g=[gx,farGround(gx,p.z),p.z];
      wire([at(p.top,[0,-1,0],1.2),g],.01,wireCol,IRON,3);
      box(g[0],g[1]+.1,g[2],.12,.2,.12,T(0x2a2622),IRON);
    }
  }
  function fences(){
    const wood=T(0x3c352e),wireCol=T(0x3a3530);
    for(const [side,a,b] of [[-1,-170,114],[-1,142,171],[1,-169,28],[1,142,170]]){
      const tops=[];
      for(let x=a;x<=b;x+=rnd(2.6,3.4)){
        const z=lineZ(x)+side*9.5,y=farGround(x,z);
        if(rnd()<.05){tops.push(null);continue}
        const lean=rnd()<.1?rnd(-.25,.25):rnd(-.04,.04),top=[x+sin(lean)*1.1,y+1.1,z+sin(lean*.7)*.3];
        tube([x,y-.1,z],top,.055,.045,vary(wood,.7,1.15),WOOD,5);
        tops.push({base:[x,y-.1,z],top});
      }
      for(const h of [-.05,-.4,-.75])for(let i=1;i<tops.length;i++){
        const p=tops[i-1],q=tops[i];
        if(!p||!q||rnd()<.04)continue;
        span(lerp(p.top,p.base,-h/1.2),lerp(q.top,q.base,-h/1.2),.05,.004,wireCol,3);
      }
    }
  }

  // ---- The handcar left on the main line beyond the platform.
  function handcar(){
    const x=86.2,lz=lineZ(x),y=bed(x)+RAIL_TOP,wood=T(0x4a3b2d),iron=T(0x222120);
    for(const dx of [-.55,.55])for(const sd of [-1,1]){
      const c=[x+dx,y+.29,lz+sd*RAIL_Z];
      skip(28); // The draws of the plain hoop it had.
      tyre(c,.29,sd,T(0x393431),16);
      for(let k=0;k<6;k++){const a=k/6*TAU;tube(c,add(c,[cos(a)*.25,sin(a)*.25,0]),.015,.015,iron,IRON,4)}
      disc(add(c,[0,0,-sd*.02]),[0,0,-sd],.05,iron,IRON,8);
    }
    for(const dx of [-.55,.55])tube([x+dx,y+.29,lz-.85],[x+dx,y+.29,lz+.85],.03,.03,iron,IRON,6);
    for(const sd of [-1,1])box(x,y+.52,lz+sd*.6,1.8,.12,.1,vary(wood,.8,1),WOOD);
    // Leave a slot through one deck board for the connecting rod.
    for(let k=0;k<9;k++){
      const u=x-.8+k*.2,c=vary(wood,.7,1.1);
      if(k===5){
        for(const s of [-1,1])aside(seed,()=>block([u,y+.6,lz+s*.397],[0,0,.612],[0,.04,0],[.18,0,0],c,WOOD));
        skip(2);
      }else block([u,y+.6,lz],[0,0,1.406],[0,.04,0],[.18,0,0],c,WOOD);
    }
    // The pump: an A-frame with the walking beam rocked over to one end.
    for(const sd of [-1,1]){
      beam([x-.4,y+.62,lz+sd*.25],[x,y+1.55,lz+sd*.08],.07,.07,vary(wood,.8,1),WOOD);
      beam([x+.4,y+.62,lz+sd*.25],[x,y+1.55,lz+sd*.08],.07,.07,vary(wood,.8,1),WOOD);
    }
    const c=[x,y+1.6,lz],e=[cos(.22)*1.1,sin(.22)*1.1,0];
    tube(sub(c,e),add(c,e),.04,.04,iron,IRON,6);
    for(const sd of [-1,1]){const end=add(c,mul(e,sd));tube(add(end,[0,0,-.4]),add(end,[0,0,.4]),.025,.025,iron,IRON,5)}
    tube([x,y+1.6,lz-.12],[x,y+1.6,lz+.12],.05,.05,iron,IRON,6);
    const pin=[x+.244,y+.482,lz+.049],joint=at(c,e,.3);
    tube(joint,pin,.02,.02,iron,IRON,4);
    arc([x+.2,y+.4,lz],X,Y,.16,0,TAU,.02,iron,IRON,12);
    // Join the wheels to the chassis. The wheels, crank and walking
    // beam used to be independent shapes floating beneath the bed.
    aside(farSeed('rail/axle'),()=>{
      for(const s of [-1,1]){
        const shaft=lz+s*.6;
        box(x+.2,y+.435,shaft,.106,.143,.144,iron,IRON);
        for(const a of [-.55,.55]){
          box(x+a,y+.384,shaft,.189,.195,.122,iron,IRON);
          tube([x+a,y+.29,shaft],[x+a,y+.29,lz+s*.832],.072,.052,iron,IRON,7,true);
          tube([x+a,y+.29,lz+s*.823],[x+a,y+.29,lz+s*.867],.048,.034,agedGold,BRASS,6,true);
        }
        tube([x,y+1.6,lz+s*.094],[x,y+1.6,lz+s*.138],.072,.052,agedGold,BRASS,7,true);
        for(const direction of [-1,1]){
          const end=add(c,mul(e,direction));
          tube(at(end,Z,s*.181),at(end,Z,s*.407),.036,.041,wood,WOOD,6,true);
        }
      }
      const crank=[x+.2,y+.4,lz];
      for(let j=0;j<4;j++)tube(crank,at(crank,[cos(j*PI/2),sin(j*PI/2),0],.16),.014,.013,iron,IRON,4);
      tube(at(crank,Z,-.56),at(crank,Z,.56),.036,.036,iron,IRON,6);
      tube(at(crank,Z,-.059),at(crank,Z,.059),.084,.084,iron,IRON,7,true);
      tube(at(crank,Z,-.043),at(crank,Z,-.066),.091,.062,agedGold,BRASS,6,true);
      tube(at(pin,Z,-.067),at(pin,Z,.023),.025,.022,agedGold,BRASS,6,true);
      tube(at(joint,Z,-.052),at(joint,Z,.052),.056,.056,iron,IRON,7,true);
      for(const dx of [-.4,.4])for(const s of [-1,1])
        box(x+dx,y+.624,lz+s*.25,.128,.024,.129,iron,IRON);
    });
    // Four turns of rope. The loose end has slipped off the coil.
    const coil=[];
    for(let k=0;k<=40;k++){
      const a=k*TAU/10,r=k<10?.122+.0034*k:.156-.0006*(k-10);
      coil.push([x-.569+r*cos(a),y+.6365+max(0,k-10)*.00326,lz+.398+r*sin(a)]);
    }
    farMoulding(coil,.018,T(0x725c42),CLOTH,4);
    beam([x-.186,y+.64,lz-.554],[x+.628,y+.64,lz-.421],.04,.03,vary(wood,.8,1),WOOD);
    box(x+.733,y+.627,lz-.404,.25,.015,.22,iron,IRON);
    aside(farSeed('rail/shovel'),()=>{
      const rope=[coil[40],[x-.42,y+.714,lz+.475],[x-.382,y+.687,lz+.531],[x-.332,y+.64,lz+.564],
        [x-.208,y+.637,lz+.565],[x-.104,y+.637,lz+.489]];
      farSweep(rope,[.018,.018,.018,.018,.018,.005],4,T(0x725c42),CLOTH);
      // Bent cheeks to the shovel blade, a steel socket and D handle.
      for(const s of [-1,1]){
        beam([x+.617,y+.637,lz-.404+s*.099],[x+.85,y+.649,lz-.404+s*.106],.021,.008,iron,IRON);
        beam([x-.145,y+.64,lz-.547],[x-.268,y+.641,lz-.565+s*.058],.026,.024,iron,IRON);
      }
      tube([x-.268,y+.641,lz-.63],[x-.268,y+.641,lz-.5],.022,.022,T(0x795232),WOOD,6,true);
      tube([x+.521,y+.64,lz-.439],[x+.737,y+.64,lz-.404],.026,.022,iron,IRON,6,true);
    });
    farBox(x-.95,x+.95,lz-.95,lz+.95,y-1,y+1.6);
  }

  // ---- Lineside things: mileposts and gradient posts, all blank, and a platelayers' hut
  // built of old sleepers west of the halt.
  function lineside(){
    const white=T(0xb8b1a0),dark=T(0x23211f);
    for(const x of [-150,-50,110,150]){
      const z=lineZ(x)+3.6,y=farGround(x,z);
      box(x,y+.45,z,.1,.9,.1,vary(dark,.9,1),WOOD);
      // Two cast plates set at an angle, one to be read from each way along the line, with
      // whatever they said long gone to rust.
      const plate=vary(white,.8,1);skip(2);
      aside(farSeed('rail/mile'+x),()=>{
        const front=[x,y+.96,z-.1],rust=T(0x4a2a1c);
        for(const s of [-1,1]){
          const u=norm([s*.62,0,.78]),n=norm([s*.78,0,-.62]),c=at(front,u,.165);
          flaked(()=>block(at(c,n,.004),mul(u,.32),[0,.36,0],mul(n,.018),plate,PAINT));
          for(const h of [-.18,.18])block(add(at(c,n,.014),[0,h,0]),mul(u,.335),[0,.024,0],mul(n,.024),rust,IRON);
          block(at(at(at(c,n,.012),u,rnd(-.04,.04)),Y,-.1),[0,rnd(.1,.16),0],mul(u,rnd(.02,.05)),mul(n,.007),rust,IRON);
        }
        box(x,y+.955,z-.02,.09,.3,.1,dark,IRON);
        lump([x,y+1.155,z+.02],[.15,.035,.16],SNOWY,CLOTH,7,3,.1);
      });
      farPillar(x,z,.1);
    }
    for(const x of [-100,20,156]){
      const z=lineZ(x)+3.4,y=farGround(x,z);
      box(x,y+.5,z,.12,1,.12,vary(dark,.9,1),WOOD);
      flaked(()=>beam([x,y+1.05,z],[x-.55,y+1.05+(x<0?.05:-.03),z],.14,.03,vary(white,.8,1),PAINT));
      flaked(()=>beam([x,y+1.05,z],[x+.55,y+1.05+(x<0?.08:.02),z],.14,.03,vary(white,.8,1),PAINT));
      aside(farSeed('rail/gradient'+x),()=>{
        box(x,y+1.04,z,.15,.24,.1,dark,IRON);
        lump([x,y+1.165,z],[.1,.05,.08],SNOWY,CLOTH,7,3,.1);
      });
      farPillar(x,z,.1);
    }
    // The hut: walls of stacked sleepers, a felt roof, a brick stack, the door shut.
    const hx=-38,hz=lineZ(hx)+6.2,hy=farGround(hx,hz),w=3,d=2.4,h=2.1;
    const tone=()=>vary(T(0x463b31),.6,1.25);
    for(let y=0;y<h;y+=.25){
      block([hx,hy+y+.12,hz-d/2],[w+.25,0,0],[0,.24,0],[0,0,.25],tone(),WOOD);
      if(y<.2||y>2)block([hx,hy+y+.12,hz+d/2],[w+.25,0,0],[0,.24,0],[0,0,.25],tone(),WOOD);
      else for(const sd of [-1,1])block([hx+sd*1.0125,hy+y+.12,hz+d/2],[1.225,0,0],[0,.24,0],[0,0,.25],tone(),WOOD);
      for(const sd of [-1,1])block([hx+sd*w/2,hy+y+.12,hz],[0,0,d-.25],[0,.24,0],[.25,0,0],tone(),WOOD);
    }
    block([hx,hy+h+.12,hz],[w+.5,0,0],[0,.1,0],[0,0,d+.6],T(0x1d1c1d),CLOTH);
    aside(farSeed('rail/hut snow'),()=>{
      for(const [o,wide,deep] of [[-1.12,.7,.1],[-.35,.75,.07],[.45,.7,.085],[1.2,.55,.11]])
        snowcap((t,s)=>[hx-w/2-.25+t,hy+h+.17,hz+o+s],w+.5,wide,deep,{pitch:.38,bare:.27});
      for(let i=0;i<9;i++)icicle([hx+rnd(-1.6,1.6),hy+h+.09,hz+(d/2+.31)],rnd(.08,.42),rnd(.008,.018));
      drift([hx-1.7,hz+d/2+.12],[hx-.6,hz+d/2+.12],[0,1],.8,.26);
      drift([hx+w/2+.13,hz-1.5],[hx+w/2+.13,hz+1.5],[1,0],1.2,.4);
    });
    post(hx,hy+1.23,hz+d/2+.066,.8,2,.05,vary(T(0x3d342a),.8,1),WOOD);
    aside(farSeed('rail/hut'),()=>{
      const z=hz+d/2,trim=T(0x594638),iron=T(0x24211e);
      box(hx,hy-.17,hz,3.21,.36,2.57,T(0x4f4842),ROCK);
      for(const e of [-1,1])post(hx+e*.442,hy+1.14,z+.14,.098,1.98,.128,trim);
      box(hx,hy+2.089,z+.154,1.09,.143,.136,trim);
      for(const k of [-1,0,1])post(hx+.189*k,hy+1.137,z+.092,.012,1.771,.008,iron);
      for(const y of [.48,1.813])box(hx-.184,hy+y,z+.105,.435,.054,.024,iron,IRON);
      tube([hx+.304,hy+1.061,z+.083],[hx+.304,hy+1.061,z+.15],.021,.048,agedGold,BRASS,7,true);
      // Tarred lining behind the sleeper joints, cap boards and a
      // flashed brick stack. Keep the door recessed in its jambs.
      box(hx,hy+1.096,hz,3.173,2.16,2.527,T(0x211914),WOOD);
      for(const side of [-1,1]){
        box(hx,hy+2.171,hz+side*1.472,3.479,.137,.064,trim);
        box(hx+side*1.715,hy+2.171,hz,.064,.137,2.886,trim);
        for(const end of [-1,1]){
          post(hx+side*1.491,hy+1.116,hz+end*1.222,.147,2.186,.249,trim);
          for(const h of [.34,1.844])tube([hx+side*1.48,hy+h,hz+end*1.31],[hx+side*1.48,hy+h,hz+end*1.371],.027,.025,iron,IRON,5,true);
        }
      }
      box(hx+.9,hy+2.469,hz-.6,.406,1.08,.406,T(0x342621),ROCK);
      box(hx+.9,hy+2.281,hz-.6,.551,.071,.551,iron,IRON);
      box(hx+.9,hy+2.979,hz-.6,.488,.07,.488,T(0x5d4637),ROCK);
      box(hx,hy+.089,z+.225,1.01,.269,.399,T(0x5b5349),ROCK);
      beam([hx-.352,hy+.498,z+.101],[hx+.353,hy+1.774,z+.101],.019,.074,trim,WOOD,Z);
    });
    for(let y=hy+h-.2;y<hy+h+.9;y+=.075)box(hx+.9,y,hz-.6,.42,.07,.42,vary(T(0x5c3225),.7,1.2),ROCK);
    lathe([hx+.9,hy+h+.9,hz-.6],[[.08,0],[.07,.25],[.084,.27],[.084,.3],[.051,.3],[.046,.144],[0,.14]],8,T(0x5e3628),ROCK);
    // A crosscut saw hung on the sleepers facing the track. The
    // teeth follow the crown of the blade between its two handles.
    aside(farSeed('rail/crosscut'),()=>{
      const steel=T(0x706b65),iron=T(0x3f3833),n=[0,0,-1];
      const p=(u,h,r=.067)=>[hx+u,hy+1.37+h-.113*u,hz-d/2-.125-r];
      const edge=u=>-.108-.071*(1-u*u);
      for(let i=0;i<24;i++){
        const a=i*.08-.96,b=a+.08;
        face(p(a,0),p(b,0),p(b,edge(b)),p(a,edge(a)),n,steel,IRON,.08,.18,a,0);
        for(const t of [p(a,edge(a)),p(b,edge(b)),p(a+.023,edge(a+.023)-.031)])
          V(t,n,t[0],t[1],mul(steel,1.24),IRON);
      }
      for(const u of [-.957,.957]){
        tube(p(u,.044,-.007),p(u,.044,.106),.018,.016,iron,IRON,6,true);
        tube(p(u,-.237),p(u,.133),.036,.031,T(0x70462e),WOOD,7,true);
        tube(p(u,-.113),p(u,.016),.043,.036,iron,IRON,7,true);
      }
    });
    farBox(hx-w/2-.15,hx+w/2+.15,hz-d/2-.15,hz+d/2+.15,hy-1,hy+3);
    // A grindstone on its frame beside the hut, and a stack of new sleepers never laid.
    tube([hx-2.4,hy+.7,hz+.5],[hx-2.4,hy+.7,hz+.66],.35,.35,T(0x6d675c),ROCK,14,true);
    for(const sd of [-1,1]){
      const z=hz+.58+sd*.3;
      beam([hx-2.4,farGround(hx-2.4,z)-.044,z],[hx-2.4,hy+.72,hz+.58+sd*.1],.06,.06,vary(T(0x3b3128),.8,1),WOOD);
    }
    aside(farSeed('rail/grindstone'),()=>{
      const c=[hx-2.4,hy+.7,hz+.58],iron=T(0x372c24),timber=T(0x483324);
      tube(at(c,Z,-.187),at(c,Z,.187),.047,.047,iron,IRON,8,true);
      beam(at(c,Z,.187),add(c,[.167,.115,.187]),.034,.039,iron,IRON,Z);
      tube(add(c,[.167,.115,.175]),add(c,[.167,.115,.364]),.024,.037,timber,WOOD,6,true);
      for(const s of [-1,1]){
        const z=c[2]+.24*s;
        box(c[0],farGround(c[0],z),z,.612,.115,.147,timber);
        for(const e of [-1,1])beam([c[0]+e*.222,farGround(c[0],z)+.044,z],add(c,[0,-.211,s*.162]),.048,.044,timber);
      }
      // A small trough between the legs. The last of the sharpening
      // water has frozen around the bottom of the wheel.
      const p=(x,h,z)=>[c[0]+x,hy+h,c[2]+z];
      box(...p(0,.295,0),.573,.038,.419,timber);
      for(const s of [-1,1]){
        box(...p(0,.362,s*.122),.549,.139,.037,timber);
        box(...p(s*.247,.368,0),.026,.128,.217,iron,IRON);
      }
      face(p(-.24,.393,-.11),p(.24,.393,-.11),p(.24,.393,.11),p(-.24,.393,.11),Y,T(0x8697a5),ICE);
      // The stack used to have a narrow air gap between every layer.
      for(const s of [-1,1])box(hx+3.6+s*.91,hy-.059,hz-.253,.125,.136,1.37,timber);
    });
    farPillar(hx-2.4,hz+.58,.4);
    for(let k=0;k<4;k++)for(let j=0;j<5-k;j++)
      block([hx+3.6,hy+.07+k*.13,hz-.8+j*.27+k*.13],[2.6,0,0],[0,.13,0],[0,0,.25],vary(T(0x3c2e22),.8,1.1),WOOD);
    aside(farSeed('rail/stack snow'),()=>{
      for(let j=0;j<2;j++)snowcap((t,s)=>[hx+2.32+t,hy+.525,hz-.8+j*.27+.39+s],2.56,.25,.05,{pitch:.36,bare:.2});
      for(const k of [0,1,2])snowcap((t,s)=>[hx+2.32+t,hy+.135+k*.13,hz-.8+(4-k)*.27+k*.13+s],2.56,.24,.035,{pitch:.42,bare:.36});
    });
    farBox(hx+2.25,hx+4.95,hz-1,hz+.7,hy-1,hy+.7);
  }

  // What the platelayers left along the line: hurdles set up against the drifts, the signal
  // wire on its stakes out to the distant, rails laid by for a repair that was never made.
  function alongTheLine(){
    const oak=T(0x4a4037),iron=T(0x24221f);
    const hurdles=(x0,count,side,off)=>{
      const step=2.36,ends=[];
      for(let i=0;i<count;i++){
        const a=x0+i*step+rnd(-.05,.05),b=a+2.2,down=rnd()<.13,lean=down?1.36:rnd(.16,.34);
        const foot=(x,d=0)=>{const z=lineZ(x)+side*(off+d);return [x,farGround(x,z),z]};
        const up=[0,cos(lean),side*sin(lean)],tilt=rnd(-.05,.05);
        const pt=(t,h)=>at(add(lerp(foot(a),foot(b),t),[0,down?.07:-.05,0]),up,h+(t-.5)*tilt*2);
        for(const t of [.05,.5,.95])beam(pt(t,0),pt(t,1.36),.075,.05,vary(oak,.6,.95),WOOD,Z);
        for(let j=0;j<6;j++){
          if(rnd()<.07)continue;
          const h=.2+j*.21;
          const p=at(pt(-.01,h),Z,-side*.036),q=at(pt(1.01,h+rnd(-.02,.02)),Z,-side*.036);
          const mid=lerp(p,q,.5),face2=norm(cross(sub(q,p),up));
          block(mid,sub(q,p),mul(up,.115),mul(face2,.02),vary(oak,.7,1.3),WOOD);
          if(j===5&&!down)snowcap((t,s)=>add(lerp(p,q,t/2.24),add(mul(up,.056),[0,0,s])),2.24,.05,.03,{pitch:.56,bare:.36});
        }
        if(!down)for(const t of [.28,.72])beam(pt(t,1.1),foot(mix(a,b,t),.85),.06,.05,vary(oak,.6,.9),WOOD,X);
        ends.push([a,b]);
      }
      const from=ends[0][0],to=ends[count-1][1],line=(x,d)=>[x,lineZ(x)+side*(off+d)];
      farWall(...line(from,.15),...line(to,.15),.3,B0-4,farGround(...line((from+to)/2,0))+1.3);
      drift(line(from-.6,.1),line(to+.6,.1),[0,side],2.7,.62);
      drift(line(from-.3,-.06),line(to+.3,-.06),[0,-side],1.1,.26);
    };
    hurdles(-136,7,1,6.6);
    hurdles(-82,6,1,6.4);
    hurdles(-17,7,1,6.6);
    // The wire runs over little pulleys on stakes, slack between them now.
    let last=null;
    for(let x=SIGNAL[0]-3;x>DISTANT[0]+.5;x-=8.7){
      const z=lineZ(x)-2.62,y=farGround(x,z),lean=rnd(-.07,.07),top=[x+lean*.5,y+.42,z];
      beam([x,y-.1,z],top,.075,.06,vary(oak,.6,1),WOOD);
      tube(at(top,Z,.04),at(top,Z,.075),.055,.055,iron,IRON,8,true);
      snowcap((t,s)=>add(top,[s,.004,t-.045]),.09,.085,.03,{pitch:.045,bare:0});
      const q=add(top,[0,.056,.057]);
      if(last)span(last,q,rnd(.05,.16),.005,T(0x4a4038),4);
      last=q;
    }
    const foot=[DISTANT[0]+.12,farGround(...DISTANT)+.5,DISTANT[1]+.2];
    span(last,foot,.06,.005,T(0x4a4038),3);
    // Three rails on stubs, and the chairs meant for them thrown down in a heap.
    const spare=(x,off)=>{
      const z=u=>lineZ(u)+off,base=max(...[0,2.6,5.2].map(d=>farGround(x+d,z(x+d))))+.1;
      for(const d of [.5,2.7,4.9]){
        const y=farGround(x+d,z(x+d))-.12;
        box(x+d,(y+base)/2,z(x+d),.2,base-y,1.05,vary(oak,.6,.95),WOOD);
      }
      for(const [k,d,l] of [[-.3,0,5.4],[-.04,.35,5.2],[.27,-.15,5.5]])
        railLength([x+d,base-.07,z(x+d)+k],[x+d+l,base-.07,z(x+d+l)+k+rnd(-.05,.05)],T(0x60402e),T(0x6b4a37),true);
      for(let i=0;i<9;i++){
        const u=x+6.4+rnd(-.5,.5),v=z(u)+rnd(-.45,.45);
        chair(u,v,rnd()<.5?-1:1,.1,vary(T(0x4d3427),.8,1.2),0,farGround(u,v)-.06+(i>5?.1:0));
      }
      drift([x-.4,z(x)-.3],[x+5.6,z(x+5.6)-.3],[0,1],1.1,.2);
      farBox(x-.2,x+5.8,z(x+2.7)-.55,z(x+2.7)+.55,base-1.5,base+.1);
    };
    spare(-99,4.1);
    // Sleepers taken out and thrown aside on level ground, three below and two across them.
    for(const [x,off] of [[11,5.9],[-54,-4.4]])for(let i=0,laid=[];i<5;i++){
      const u=x+rnd(-.5,.5),v=lineZ(u)+off+(i%3-1)*.34+rnd(-.05,.05),yaw=rnd(-.16,.16)+(i>2?.5:0),l=rnd(1.5,2.6);
      const e=mul([cos(yaw),0,sin(yaw)],l/2),a=sub([u,0,v],e),b=add([u,0,v],e);
      a[1]=farGround(a[0],a[2])+.055;b[1]=farGround(b[0],b[2])+.055;
      if(i>2){
        // It rests on two of the places where it meets the ground or another, one to either
        // side of its middle: the two that hold it up highest there.
        const d=sub(b,a),rests=[[0,a[1]],[1,b[1]]];
        for(const [c,e] of laid){
          const g=sub(e,c),w=sub(c,a),k=d[0]*g[2]-d[2]*g[0],t=(w[0]*g[2]-w[2]*g[0])/k,f=(w[0]*d[2]-w[2]*d[0])/k;
          if(t>0&&t<1&&f>0&&f<1)rests.push([t,c[1]+f*g[1]+.127]);
        }
        let most=-1e4;
        for(const [t,y] of rests)for(const [q,h] of rests)if(t<.5&&q>=.5){
          const rise=(h-y)/(q-t),mid=y+rise*(.5-t);
          if(mid>most){most=mid;a[1]=y-rise*t;b[1]=y+rise*(1-t)}
        }
      }
      laid.push([a,b]);
      beam(a,b,.13,.25,vary(T(0x43382e),.6,1.15),WOOD);
      const p=lerp(a,b,.05),q=lerp(b,a,.05);
      farWall(p[0],p[2],q[0],q[2],.25,min(a[1],b[1])-.07,max(a[1],b[1])+.07);
      if(i<4)snowcap((t,s)=>add(lerp(a,b,t/l),[0,.065,s]),l,.2,.035,{pitch:.4,bare:.38});
    }
  }

  // The through line still descends gently at the points: use the laid
  // track's actual rise and sleeper ends, including their skew and wear.
  function turnout(kits,iron,rail,head){
    const spans=[];
    for(const {kit,sleepers} of kits)for(const {rows:r} of kit.places){
      if(r[3]+6*r[0]<SA||r[3]-6*r[0]>SB||abs(r[11]+284)>.1)continue;
      spans.push({r,sleepers});
    }
    const height=x=>{
      const {r}=spans.find(({r})=>abs(x-r[3])<=6*r[0]+.0001);
      return r[7]+(x-r[3])*r[4]/r[0];
    };
    const first=SA+1.52;
    // Split the diverging rail at the crossing nose. Leave clearance
    // for the wheel flange on both sides of the through rail.
    let lo=SA,hi=SB;
    for(let k=0;k<16;k++){
      const x=(lo+hi)/2;
      if(sidingZ(x)+RAIL_Z>-284-RAIL_Z)lo=x;
      else hi=x;
    }
    const crossing=(lo+hi)/2;
    for(const side of [-1,1]){
      const sections=side<0?[[first,SB,16]]:[[first,crossing-.266,6],[crossing+.266,SB,10]];
      for(const [start,end,n] of sections)for(let k=0;k<n;k++){
        const point=(j,h)=>{
          const x=mix(start,end,j/n);
          return [x,height(x)+h,sidingZ(x)+side*RAIL_Z];
        };
        railLength(point(k,0),point(k+1,0),rail,head,k===0||k===n-1);
      }
    }
    for(const {r,sleepers} of spans)for(const sl of sleepers){
      const x=r[3]+r[0]*sl.x;
      if(x<SA||x>=SB||sl.broken)continue;
      const yaw=Math.tan(sl.yaw),z=-284+sl.off,top=sl.dy+.06-(sl.sunk?.06:0);
      const atZ=depth=>{
        const u=sl.x+yaw*(depth-z);
        return [r[3]+r[0]*u-r[1]*(.065-top),r[7]+r[4]*u-r[5]*(.065-top),depth];
      };
      const join=z-.5*sl.len*cos(sl.yaw)+.002,end=sidingZ(x)-1.355;
      if(join-end>.053){
        const a=atZ(join),b=atZ(end);
        block(lerp(a,b,.5),sub(a,b),[.25*r[0],.25*r[4],-.25*sin(sl.yaw)],mul(Y,.13),sl.tone);
      }
      for(const side of [-1,1]){
        const p=atZ(sidingZ(x)+side*RAIL_Z),u=p[0],v=sidingZ(u)+side*RAIL_Z;
        if(u<first||u>=SB||abs(v+284-RAIL_Z)<.22||abs(v+284+RAIL_Z)<.22)continue;
        const a=p[1]+.062,b=height(u)+.078;
        box(u,(a+b)/2,v,.167,b-a,.322,iron,IRON);
      }
    }
    pointsBallast(spans,height);
    // A stretcher, a cast crossing bed and a check rail opposite the nose.
    box(first,height(first)+.119,sidingZ(first),.063,.04,1.68,iron,IRON);
    box(crossing,height(crossing)+.073,-284-RAIL_Z,.91,.049,.36,iron,IRON);
    const z=-284+RAIL_Z-.116;
    box(crossing,height(crossing)+.137,z,1.89,.132,.063,iron,IRON);
    for(const side of [-1,1])beam([crossing+.944*side,height(crossing)+.137,z],
      [crossing+1.231*side,height(crossing)+.137,z-.093],.132,.063,iron,IRON);
    // Keep the check rail seated even where the sleepers have sagged.
    for(const dx of [-.75,0,.75])box(crossing+dx,height(crossing)+.056,z+.067,.15,.064,.185,iron,IRON);
    const p=[first,height(first)+.119,-285.55];
    beam(p,[first,p[1],sidingZ(first)-.812],.031,.037,iron,IRON);
    beam(p,[SA-.51,farGround(SA-.5,-286.3)+.172,-286.3],.033,.038,iron,IRON);
    tube(at(p,Y,-.104),at(p,Y,.052),.062,.048,head,IRON,6,true);
  }

  // The ballast under the diverging road: the same stones between the lengthened timbers and
  // over their ends, from where the main line's give out as far as the siding's begin, and
  // past the last of them the same skin as the track's. Where the timbers lie is in spans.
  function pointsBallast(spans,height){
    const cx=(SA+SB)/2,cz=-286,cy=height(cx),north=-285.88,timbers=[];
    for(const {r,sleepers} of spans)for(const sl of sleepers){
      const x=z=>r[3]+r[0]*(sl.x+Math.tan(sl.yaw)*(z+284-sl.off));
      if(!sl.broken&&x(north)>SA&&x(north)<SB)timbers.push(x);
    }
    timbers.push(()=>SB+.12);
    const skin=()=>{
      const n=9,pt=(i,j)=>{
        const x=mix(SA+2,SB,i/n),[z,y]=[[-285.8,-.03],[-285.9,.008],[sidingZ(x)-1.85,.008],[sidingZ(x)-2.12,-.17]][j];
        return [x-cx,height(x)-cy+y,z-cz];
      };
      for(let i=0;i<n;i++)for(let j=0;j<3;j++){
        const a=pt(i,j),b=pt(i,j+1),c=pt(i+1,j+1),d=pt(i+1,j);
        face(a,b,c,d,norm([0,1,1-j]),mul(BALLAST,.85+.3*farHash(i*3,j*5+1)),ROCK,b[2]-a[2],d[0]-a[0],a[2],a[0]);
      }
    };
    const build=(wide,size)=>aside(farSeed('rail/points'),()=>{
      const strew=(x0,x1,z0,z1,pitch,lift)=>{
        const nz=Math.round((z1-z0)/pitch/wide);
        for(let j=0;j<nz;j++){
          const z=mix(z0,z1,(j+.5+rnd(-.3,.3))/nz),a=x0(z),b=x1(z),nx=max(1,Math.round((b-a)/pitch/wide));
          for(let i=0;i<nx;i++){
            const x=mix(a,b,(i+.5+rnd(-.3,.3))/nx),r=pitch*rnd(.6,.85),out=max(0,sidingZ(x)-1.86-z)*.64;
            chip([x-cx,height(x)-cy+lift+rnd(-.012,.016)-out,z-cz],r*size,r*min(size,1.42),smooth(.46,.66,farFbm(x*.62,z*.9,3)));
          }
        }
      };
      for(let k=1;k<timbers.length;k++){
        const a=timbers[k-1],b=timbers[k],l=a(north),r=min(b(north),SB),end=sidingZ((l+r)/2)-1.36;
        strew(z=>a(z)+.12,z=>b(z)-.12,end,north,.12,.02);
        strew(()=>l,()=>r,end-.5,min(end,north),.133,.024);
        strew(()=>l,()=>r,end-1,min(end-.5,north),.166,.018);
      }
      if(wide>2)skin();
    });
    farPlace(farKit([[()=>build(1.17,1.08),6],[()=>build(1.7,1.55),9],[()=>build(5.1,2.5),34],[skin]],{shadow:false}),cx,cz,{y:cy});
  }

  // ---- The siding: points off the main line, a straight to the buffer stop, and a goods
  // van that has stood there a long time with its door half open.
  function siding(kits,ballast){
    const iron=T(0x24211e),rail=T(0x4e3326),head=T(0x5c4436);
    lay(kits,ballast,SB,SC-.2,()=>SZ);
    aside(farSeed('rail/turnout'),()=>turnout(kits,iron,rail,head));
    skip(2*16*3*2+Math.round((SB-SA)/.6)*4+4); // Old turnout's UV and colour draws.
    // The point lever.
    const lx=SA-.5,lz=-286.3,ly=farGround(lx,lz);
    box(lx,ly+.15,lz,.5,.3,.3,iron,IRON);
    tube([lx,ly+.3,lz],[lx+.35,ly+1.15,lz],.03,.025,T(0x6e1a14),IRON,5);
    tube([lx-.15,ly+.3,lz-.12],[lx-.15,ly+.3,lz+.12],.1,.1,iron,IRON,8,true);
    aside(farSeed('rail/switch lock'),()=>{
      const u=norm([.35,.85,0]),p=d=>at([lx,ly+.3,lz],u,d);
      tube(p(.762),p(.969),.037,.033,T(0x9d9282),IRON,7,true);
      tube(p(.166),p(.202),.04,.04,agedGold,BRASS,7,true);
      beam([lx-.161,ly+.3,lz],p(.101),.093,.063,head,IRON);
      for(const s of [-1,1]){
        tube([lx-.15,ly+.3,lz+s*.113],[lx-.15,ly+.3,lz+s*.14],.046,.031,agedGold,BRASS,6,true);
        box(lx+.039,ly+.334,lz+s*.063,.299,.084,.023,iron,IRON);
      }
    });
    farBox(lx-.3,lx+.3,lz-.2,lz+.2,ly-1,ly+1.2);
    // The buffer stop: rails bent up into a frame, a timber beam with two buffers.
    const bx=SC,by=bed(SC),bufferY=by+RAIL_TOP+.98;
    for(const sd of [-1,1]){
      beam([bx-1.8,by+.2,SZ+sd*RAIL_Z],[bx,bufferY+.05,SZ+sd*RAIL_Z],.12,.07,rail,IRON);
      tube([bx,by,SZ+sd*RAIL_Z],[bx,bufferY+.1,SZ+sd*RAIL_Z],.06,.06,rail,IRON,6);
      tube([bx-.05,bufferY,SZ+sd*.85],[bx-.45,bufferY,SZ+sd*.85],.13,.13,T(0x2a2622),IRON,10,true);
      aside(seed,()=>tube([bx-.432,bufferY,SZ+sd*.85],[bx-.47,bufferY,SZ+sd*.85],.19,.2,iron,IRON,10,true));
    }
    box(bx+.05,bufferY,SZ,.3,.35,2.4,vary(T(0x5a1914),.8,1),WOOD);
    aside(farSeed('rail/buffer'),()=>{
      for(const s of [-1,1]){
        const z=SZ+s*.85;
        tube([bx-.091,bufferY,z],[bx-.146,bufferY,z],.169,.156,T(0x4f4039),IRON,10,true);
        box(bx-.106,bufferY,z,.023,.299,.438,iron,IRON);
        for(const t of [-1,1])for(const h of [-.111,.111])
          stud([bx-.115,bufferY+h,z+t*.177],[-1,0,0],.021,.016,T(0x735a3d));
        box(bx,by+.127,SZ+s*RAIL_Z,.262,.26,.206,iron,IRON);
      }
      snowcap((t,d)=>[bx+.05+d,bufferY+.175,SZ-1.171+t],2.342,.25,.061,{pitch:.214,bare:.237});
    });
    farBox(bx-.6,bx+.3,SZ-1.3,SZ+1.3,by-1,by+1.4);
    // The goods van: a timber body on an iron underframe, the inside dark.
    const vx=89,vy=bed(vx)+RAIL_TOP,vb=T(0x7d5c49),roofC=T(0x2f2e30);
    for(const dx of [-1.6,1.6])for(const sd of [-1,1]){
      const c=[vx+dx,vy+.46,SZ+sd*RAIL_Z];
      // Open spoked wheels, with the tread on the rail head. Connect
      // the axle box to the solebar with a pair of leaf springs.
      skip(32); // As on the handcar.
      tyre(c,.46,sd,T(0x393431));
      for(let k=0;k<8;k++){const a=k/8*TAU;tube(c,add(c,[cos(a)*.422,sin(a)*.422,0]),.024,.021,iron,IRON,3)}
      const bearing=at(c,Z,sd*.204);
      box(...bearing,.213,.197,.169,iron,IRON);
      aside(farSeed('rail/spring'),()=>{
        tube(at(c,Z,-sd*.061),at(c,Z,sd*.127),.093,.077,iron,IRON,8,true);
        tube(at(bearing,Z,sd*.068),at(bearing,Z,sd*.112),.078,.064,T(0x755539),IRON,7,true);
        for(const sign of [-1,1]){
          for(const h of [.086,.129]){
            const end=h<.1?.392:.561;
            plumbBeam(at(bearing,Y,h),add(bearing,[sign*end,h+end*.304,0]),.041,.083,T(0x423531),IRON);
          }
          box(...add(bearing,[sign*.554,.359,0]),.089,.188,.131,iron,IRON);
        }
      });
    }
    for(const dx of [-1.6,1.6])tube([vx+dx,vy+.46,SZ-1],[vx+dx,vy+.46,SZ+1],.05,.05,iron,IRON,6);
    for(const sd of [-1,1])box(vx,vy+.95,SZ+sd*.948,5.24,.25,.16,iron,IRON);
    for(const sd of [-1,1])for(const dz of [-.85,.85]){
      tube([vx+sd*2.7,vy+.98,SZ+dz],[vx+sd*3.05,vy+.98,SZ+dz],.06,.06,iron,IRON,6);
      aside(seed,()=>tube([vx+sd*3.038,vy+.98,SZ+dz],[vx+sd*3.083,vy+.98,SZ+dz],.157,.17,iron,IRON,10,true));
    }
    const by2=vy+2.15,p=(x,y,z)=>[vx+x,by2+y,SZ+z];
    // Tongue and groove. Leave the dark lining visible in the joints,
    // with no pinpricks of sky, and stop it at the open door. The
    // sill and cant rail cover the ends of the upright boards.
    const lining=(a,b,n)=>{
      const h=[0,1.1,0];
      face(sub(a,h),add(a,h),add(b,h),sub(b,h),n,T(0x251d19),WOOD,2.2,hypot(...sub(b,a)));
    };
    for(const sd of [-1,1]){
      const n=mul(Z,sd);
      if(sd<0)lining(p(-2.6,0,-1.23),p(2.6,0,-1.23),n);
      else{
        lining(p(-2.6,0,1.23),p(0,0,1.23),n);
        lining(p(.8,0,1.23),p(2.6,0,1.23),n);
      }
      lining(p(sd*2.6,0,-1.23),p(sd*2.6,0,1.23),mul(X,sd));
      for(let k=0;k<26;k++){
        if(sd>0&&k>=13&&k<17)continue;
        bedded(p(-2.5+k*.2,0,sd*1.25),[0,2.17,0],mul(n,.04),[.19,0,0],vary(vb,.75,1.1),WOOD,false);
      }
      for(const y of [-1.05,0,1.05]){
        const cut=sd>0&&y===0;
        box(vx-(cut?1.325:0),by2+y,SZ+sd*1.28,cut?2.65:5.3,.1,.04,iron,IRON);
      }
      for(const dx of [-2.6,-1.3,1.3,2.6])post(vx+dx,by2,SZ+sd*1.296,.08,2.18,.054,iron,IRON);
    }
    for(const sd of [-1,1])for(let k=0;k<12;k++)
      bedded(p(sd*2.62,0,-1.15+k*.21),[0,2.17,0],[sd*.04,0,0],[0,0,.2],vary(vb,.75,1.1),WOOD,false);
    post(vx+.96,by2,SZ+1.36,1.0,2.0,.05,vary(vb,.8,1),WOOD);
    tube([vx-.2,by2+1.059,SZ+1.35],[vx+1.67,by2+1.059,SZ+1.35],.02,.02,iron,IRON,6,true);
    box(vx,by2,SZ-.368,4.973,2.18,.02,T(0x100f10),CLOTH);
    aside(farSeed('rail/freight'),()=>{
      // Part of the load is just visible beyond the door, to each
      // side of the gap. Keep a clear view through to the dark lining.
      box(...p(-.281,-.642,-.026),.736,.778,.542,T(0x47372b));
      post(...p(.057,-.639,.237),.095,.766,.063,T(0x594432));
      for(const h of [-.952,-.326]){
        box(...p(-.276,h,.278),.764,.098,.04,T(0x594432));
        stud(p(.055,h,.296),Z,.012,.009,iron);
      }
      // A tie and a corner of tarpaulin from the overhead beam.
      box(...p(0,1.083,.109),5.22,.124,.264,T(0x372821));
      const ties=[p(.03,1.043,.22),p(.043,.946,.23),p(.096,.745,.229),p(.078,.286,.192),
        p(.067,-.104,.202),p(.046,-.245,.252),p(.046,-.336,.305),p(.044,-1.036,.306)];
      farMoulding(ties,.011,T(0x826346),CLOTH,5);
      const cloth=T(0x303532),edge=[[1.067,.431,.041],[.732,.367,.156],[.17,.329,.177],[-.28,.341,.166],[-.86,.376,.194]];
      let prev;
      for(const [h,x,z] of edge){
        const a=[0,.048,.087,.165,.231,.306,.381].map((w,i)=>p(x+w,h+(h<-.5?.018*sin(i*3.8):0),z+(i%2?.061:-.021)));
        if(prev)for(let i=1;i<a.length;i++){
          const normal=norm(cross(sub(a[i],prev[i-1]),sub(prev[i],a[i-1])));
          face(prev[i-1],a[i-1],a[i],prev[i],normal,mul(cloth,i%2?1:.72),CLOTH,prev[i][1]-a[i][1],.072);
        }
        prev=a;
      }
      // The open hasp hangs from the sliding door. Its empty staple
      // remains on the jamb, below the cut waist strap.
      box(...p(-.058,-.198,1.314),.143,.081,.037,iron,IRON);
      tube(p(-.027,-.198,1.321),p(-.027,-.198,1.396),.017,.016,head,IRON,6,true);
      const pivot=p(.591,-.197,1.427),end=p(.648,-.376,1.427);
      tube(p(.591,-.197,1.373),p(.591,-.197,1.449),.031,.022,head,IRON,7,true);
      beam(pivot,end,.017,.042,T(0x65513c),IRON,Z);
      const ring=Array.from({length:11},(_,i)=>add(end,[.035*sin(i*TAU/10),.035*cos(i*TAU/10)-.025,0]));
      pipe(ring,.011,Z,head,IRON,5);
    });
    // Leave the opening clear. The van door hangs from two rollers on
    // the outboard rail, with the cut waist strap still visible behind it.
    aside(farSeed('rail/van'),()=>{
      box(...p(1.725,0,1.28),1.85,.1,.04,iron,IRON);
      post(...p(-.022,0,1.296),.055,2.18,.054,iron,IRON);
      for(const dx of [-.164,1.638])box(...p(dx,1.076,1.321),.048,.066,.112,iron,IRON);
      for(const dx of [.567,1.353]){
        tube(p(dx,1.066,1.339),p(dx,1.066,1.389),.053,.053,iron,IRON,8,true);
        post(...p(dx,.952,1.39),.055,.31,.027,iron,IRON);
      }
      for(let i=1;i<5;i++)post(...p(.46+i*.2,0,1.386),.009,1.988,.004,T(0x201b18),WOOD);
      for(const h of [-.863,.863])box(...p(.96,h,1.394),1.018,.053,.023,iron,IRON);
      for(const h of [-.096,.096])tube(p(.582,h,1.381),p(.582,h,1.475),.014,.014,agedGold,BRASS,6);
      tube(p(.582,-.099,1.474),p(.582,.099,1.474),.019,.019,agedGold,BRASS,6,true);
      for(const e of [-1,1]){
        // Buffer beam, iron corner straps and a continuous cant rail
        // under the roof. The pipe ends used to hang off the body.
        box(...p(0,-1.079,e*1.244),5.196,.068,.069,vb,WOOD);
        box(...p(e*2.641,-1.208,0),.176,.256,2.545,T(0x4d2d22),WOOD);
        block(p(0,1.128,e*1.256),[5.278,0,0],[0,.133,0],[0,-.0473,e*.112],vb,WOOD);
        box(...p(0,1.08,e*1.475),5.51,.056,.041,iron,IRON);
        box(...p(e*2.652,1.056,0),.044,.081,2.613,iron,IRON);
        post(...p(e*2.655,0,0),.045,2.178,.113,iron,IRON);
        for(const z of [-1.207,1.207]){
          post(...p(e*2.65,0,z),.039,2.195,.091,iron,IRON);
          beam(p(e*2.665,-1.092,z),p(e*2.665,1.038,z*.042),.036,.075,iron,IRON,X);
        }
        beam(p(e*1.34,-1.022,1.314),p(e*2.576,.985,1.314),.065,.036,iron,IRON,Z);
        for(const u of [1.3,2.6])for(const h of [-1.041,.002,1.041]){
          if(e>0&&u===1.3)continue;
          tube(p(e*u,h,1.319),p(e*u,h,1.345),.026,.022,T(0x735a3d),IRON,6,true);
        }
      }
    });
    aside(farSeed('rail/van fittings'),()=>{
      // The draw hook and its hanging shackle, between the buffers.
      for(const e of [-1,1]){
        const a=p(e*2.727,-1.19,0),out=mul(X,e);
        box(...a,.038,.181,.264,iron,IRON);
        for(const dz of [-.095,.095])stud(at(at(a,Z,dz),out,.018),out,.021,.016,T(0x886348));
        const hook=[[0,0],[.177,0],[.229,-.045],[.222,-.109],[.161,-.122],[.135,-.068]]
          .map(([x,y])=>at(at(a,out,x),Y,y));
        pipe(hook,.027,Z,iron,IRON,6);
        disc(hook[5],norm(sub(hook[5],hook[4])),.027,iron,IRON,6);
        arc(add(a,[e*.186,-.185,0]),Y,Z,.113,0,TAU,.018,T(0x5a4334),IRON,10);
      }
      // The guard's unlit tail lamp, hung on the west end. A ruby
      // bull's eye sits in a white enamel case under a sooted chimney.
      const q=(d,y,z=0)=>p(-2.64-d,y-.193,z+.965),cream=T(0xbcb39d);
      box(...q(.017,0),.047,.244,.089,iron,IRON);
      box(...q(.115,0),.167,.222,.198,cream,PAINT);
      for(const y of [-.105,.109])box(...q(.116,y),.191,.025,.214,iron,IRON);
      lathe(q(.116,.115),[[.089,0],[.049,.044],[.048,.09],[.059,.103],[0,.11]],8,iron);
      tube(q(.191,0),q(.231,0),.092,.086,iron,IRON,10);
      tube(q(.229,0),q(.247,0),.087,.072,agedGold,BRASS,10);
      tube(q(.245,0),q(.267,0),.072,.046,T(0x7c171b),GLASS,10);
      disc(q(.267,0),mul(X,-1),.046,T(0x992a21),GLASS,10);
    });
    box(vx,by2-1.066,SZ,5.226,.074,2.47,T(0x2a241e),WOOD);
    // Its roof, arched, in tarred canvas.
    const r=3.4,yc=by2+1.1-r*cos(.45);
    for(let k=0;k<9;k++){
      const a=-.45+k*.1,b=a+.1;
      const za=SZ+sin(a)*r,zb=SZ+sin(b)*r,ya=yc+cos(a)*r,yb=yc+cos(b)*r;
      face([vx-2.75,ya,za],[vx+2.75,ya,za],[vx+2.75,yb,zb],[vx-2.75,yb,zb],norm([0,cos((a+b)/2),sin((a+b)/2)]),vary(roofC,.85,1.05),CLOTH,5.5,.34);
      for(const sd of [-1,1]){
        V([vx+sd*2.62,by2+1.1,SZ],[sd,0,0],0,0,vb,WOOD);
        for(const i of sd>0?[0,1]:[1,0])V([vx+sd*2.62,i?yb:ya,i?zb:za],[sd,0,0],1-i,i,vb,WOOD);
      }
    }
    aside(farSeed('rail/van snow'),()=>{
      const top=(x,a)=>[vx+x,yc+cos(a)*(r+.004),SZ+sin(a)*(r+.004)];
      for(const [a,w,h] of [[-.05,.62,.075],[.26,.4,.05],[-.36,.34,.045]])
        snowcap((t,s)=>top(t-2.7,a+s/r),5.4,w,h,{pitch:.4,bare:.36});
      for(const e of [-1,1])snowcap((t,s)=>[vx+e*2.68+s,by2-1.08,SZ-1.2+t],2.4,.1,.03,{pitch:.4,bare:.42});
      for(let i=0;i<14;i++)icicle([vx+rnd(-2.6,2.6),yc+r*cos(.45)-.02,SZ-r*sin(.45)*(i%2?1:-1)],rnd(.06,.4),rnd(.008,.02));
    });
    farBox(vx-3.1,vx+3.1,SZ-1.35,SZ+1.4,vy-1,vy+3.4);
  }

  // ---- The hook other phases may use: 0 is danger, 1 clear, between leaves the arm part way.
  function signal(amount){
    if(!state.arm)return;
    const t=clamp(amount);
    state.arm.model=aboutX(state.pivot,-.75*t);
    state.red.drawInMain=state.red.drawInMirror=t<.5;
    state.green.drawInMain=state.green.drawInMirror=t>=.5;
    state.light.color=t<.5?[1.5,.16,.07]:[.2,1.1,.5];
    state.light.gain=abs(t-.5)<.35?.2:1;
  }

  // ---- Everything, in order.
  function build(){
    const kits=[0,1,2,3].map(trackKit),ballast=ballastKit();
    lay(kits,ballast,XW-3.3,TA-1.5);
    lay(kits,ballast,TB+1.5,XE+3.3);
    tunnel(XE,1);
    tunnel(XW,-1);
    trestle();
    platform();
    aside(farSeed('rail/paving'),platformPaving);
    building();
    furniture();
    waterCrane();
    waterTower();
    homeSignal();
    distantSignal();
    leverFrame();
    handcar();
    siding(kits,ballast);
    telegraph();
    fences();
    lineside();
    aside(farSeed('rail/lineside'),alongTheLine);
    aside(farSeed('rail/cuttings'),cuttings);
    aside(farSeed('rail/verge'),railVerge);
    aside(farSeed('rail/colliery'),colliery);
    aside(farSeed('rail/luggage'),leftLuggage);
  }

  farArea('rail',{shape,build});
  return {signal,lineZ,bed,wireZ};
})();
