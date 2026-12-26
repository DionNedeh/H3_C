'use strict';
// Single stream of wall-bound quads. Each carries its own birth time, size,
// orientation and blink phase, in order of first appearance.
function wallEyes(gl,program){
  const marks=new Stream(),use=program(eyeVS,eyeFS);
  const walls=[
    [[0,0,-5.546],X,Z],
    [[-3.255,0,0],[0,0,-1],X],
    [[3.255,0,0],Z,[-1,0,0]],
    [[0,0,-.335],[-1,0,0],[0,0,-1]]
  ];
  let list=[];
  const addEye=(wall,u,y,w,birth,tilt=0)=>list.push({wall,u,y,w,birth,tilt});
  addEye(0,.19,3.12,1.31,1,-.045);
  addEye(0,-.73,2.24,.82,3.7,.11);
  addEye(0,1.95,2.5,1,5.4,-.12);
  addEye(0,.95,1.66,.61,6.7,.04);
  addEye(1,4.43,2.17,.86,7.8,-.18);
  addEye(2,-1,2.91,.55,8.2,.12);
  addEye(0,-2.3,3.45,1.06,9,0);
  // Fit the rest to the exposed planks. Leave openings, fittings, and
  // breathing room around the first few eyes.
  aside(31949,()=>{
    const fill=(wall,x0,x1,y0,y1)=>{
      for(let i=0;i<180;i++){
        const w=rnd(.23,min(i<35?.75:.45,x1-x0)),h=.71*w;
        if(w>x1-x0||h>y1-y0)continue;
        const u=rnd(x0+w/2,x1-w/2),y=rnd(y0+h/2,y1-h/2);
        if(list.some(a=>a.wall===wall&&abs(a.u-u)<.49*(a.w+w)&&abs(a.y-y)<.32*(a.w+w)))continue;
        addEye(wall,u,y,w,8.5+3.46*pow(rnd(),.26),rnd(-.23,.23));
      }
    };
    fill(0,-3.13,-1.36,3.08,3.88);
    fill(0,-1.19,-.14,1,3.81);fill(0,-.15,1.28,1,1.63);
    fill(0,.66,1.28,1.64,3.85);fill(0,1.44,2.49,1,3.85);fill(0,2.62,3.12,1,3.85);
    fill(1,.48,2,1,3.36);fill(1,2.35,3.52,3,3.84);
    fill(1,2.32,3.47,1,1.55);fill(1,3.56,4.88,1,2.42);fill(1,4.12,4.87,2.47,3.8);
    fill(2,-5.41,-4.31,1,3.81);fill(2,-4.24,-1.11,3.17,3.84);
    fill(2,-1.23,-.48,1,3.29);
    for(const s of [-1,1]){
      fill(3,1.1*s-.39,1.1*s+.39,1,3.31);
      fill(3,2.24*s-.76,2.24*s+.76,3.07,3.39);
    }
    // Inside face of the bolted door.
    walls.push([[0,0,-.135],[-1,0,0],[0,0,-1]]);
    addEye(4,0,2.17,.92,8.85,.025);fill(4,-.48,.48,.95,2.98);
    list.sort((a,b)=>a.birth-b.birth);
    // The seed gives the position, size and cue for each growth. Fit their
    // footprints into the exposed bays once, after scheduling. That keeps
    // the same progression even when a window or beam moves.
    // Each bay is [left, right, bottom, top, optional depth off the wall].
    const seat=(wall,bays,accept=()=>true)=>{
      const placed=[];
      for(const a of list){
        if(a.wall!==wall||!accept(a))continue;
        let best=Infinity,position;
        for(const [lo,hi,bottom,top,lift=0] of bays){
          if(best===0)break;
          if((clamp(a.u,lo,hi)-a.u)**2+(clamp(a.y,bottom,top)-a.y)**2>=best)continue;
          // First try the original position. For crowded bays search
          // outwards, favouring the larger marks and the earlier cues.
          const width=min(a.w,(hi-lo)/1.03,(top-bottom)/.754);
          for(let i=0;i<64;i++){
            const w=width*(1-.007*i),r=.031*(i%24);
            const u=clamp(a.u+r*cos(i*2.4),lo+.51*w,hi-.51*w);
            const y=clamp(a.y+r*sin(i*2.4),bottom+.414*w,top-.336*w);
            const score=(u-a.u)**2+(y-a.y)**2+4*(a.w-w)**2;
            if(score>=best||placed.some(p=>abs(p.u-u)<.517*(p.w+w)&&abs(p.y-y)<.325*(p.w+w)))continue;
            best=score;position={u,y,w,lift};
            if(!score)break;
          }
        }
        if(position)Object.assign(a,position);
        placed.push(a);
      }
    };
    // Back wall above the mirror crest and the barred door, then the
    // clock wall. The lower back boards and the door leaf already fit.
    seat(0,[[-3.139,-1.354,3.071,3.847],[-1.19,1.283,2.833,3.859]],a=>a.y>2.94&&a.u<1.3);
    seat(1,[[.47,.888,.97,3.34],[1.01,1.99,.97,3.34],[2.35,3.52,3,3.84],
      [2.33,3.47,.97,1.55],[3.56,3.79,.97,2.13],[4.031,4.892,.97,2.446],[4.095,4.88,2.28,3.82]]);
    // The right window is boarded over. Set those marks just proud of
    // the crossboards, between the battens. Stop others short of the loft.
    seat(2,[[-5.414,-5.121,.97,3.82],[-4.84,-4.27,1.409,2.732,.04],[-4.991,-4.27,.97,1.295],
      [-4.992,-4.27,2.84,3.82],[-4.26,-2.81,3.03,3.82],[-2.69,-2.075,3.05,3.82],
      [-2.066,-1.16,3.02,3.35],[-1.062,-.462,.97,3.35]]);
    seat(3,[[-1.298,-.717,.98,3.36],[.717,1.298,.98,3.36],
      [-3.043,-1.782,3.066,3.353],[1.782,3.043,3.066,3.353]]);
    for(const a of list){
      const [base,U,N]=walls[a.wall],p=at(at(at(base,U,a.u),Y,a.y),N,a.lift||0);
      for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])
        marks.vertex(p,U,i,j,[a.w,a.birth,a.tilt],a.birth===9?1:0);
    }
  });
  marks.upload(gl);
  // The marks and their indices are in birth order. Compare at the same
  // precision as the shader so only quads entirely clipped by age are skipped.
  const births=Float32Array.from(list,a=>a.birth);
  let active=0;
  return params=>{
    if(params.eyes<1||params.side!==0||params.reflected===1)return;
    const age=Math.fround(params.eyes);
    while(active<births.length&&births[active]<=age)active++;
    while(active&&births[active-1]>age)active--;
    use(params);gl.bindVertexArray(marks.vao);
    gl.drawElements(gl.TRIANGLES,active*6,marks.indexType,0);
  };
}
const eyeVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 center;
layout(location=1) in vec3 along;
layout(location=2) in vec2 corner;
layout(location=3) in vec4 data;
uniform mat4 vp;
uniform vec3 eye;
uniform float eyes,clock,guide;
uniform int reflected;
out vec2 q;
flat out vec2 gaze;
flat out vec4 state;
void main(){
  float age=eyes-data.y;
  vec3 n=cross(along,vec3(0,1,0));
  float seed=data.y*13.213;
  float born=smoothstep(0.,data.y<6.?.96:.48,age);
  float after=smoothstep(12.65,13.22,eyes);
  float fade=mix(1.,data.w>.5?guide:.16,after);
  float blink=smoothstep(.015,.16,abs(fract((clock+seed)*.169)-.5)*5.);
  if(age<1.6||after>.1)blink=1.;
  state=vec4(born*fade,seed,blink,after*data.w);
  vec3 d=normalize(eye-center);
  gaze=vec2(dot(d,along),d.y)*.122;
  q=corner*vec2(1.2,.92);
  float a=data.z;
  vec2 h=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
  vec3 p=center+(along*h.x+vec3(0,h.y,0))*.5*data.x*vec3(1.,.08+.92*born,1.)*(.52+.48*born);
  gl_Position=age<0.||dot(d,n)<0.|| (reflected==2&&center.z< -5.53)?vec4(2.,2.,2.,1.):vp*vec4(p,1.);
}`;
const eyeFS=`#version 300 es
precision highp float;
in vec2 q;
flat in vec2 gaze;
flat in vec4 state;
uniform float clock;
out vec4 color;
float band(float x,float w){return 1.-smoothstep(.0,w,abs(x));}
void main(){
  float seed=state.y,x=q.x,y=q.y;
  float ax=abs(x),h=max(0.,1.-ax*ax);
  float lid=.43*h*(.14+.86*state.z);
  float seam=abs(y)-lid;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  float vein=sin(23.*x+seed+3.*sin(x*11.))+sin(x*46.+seed);
  float rim=seam-.012*vein;
  float glow=exp(-6.*max(0.,seam)-12.*max(0.,ax-.9))*(1.-smoothstep(1.,1.19,ax));
  // Long drops below, small beads on the crown above.
  float k=x*6.+.2*sin(seed);
  float cell=floor(k+.5);
  float r=fract(sin(cell*8.371+seed)*4321.);
  float l=(.12+.29*r)*(y<0.?1.:.57)*h;
  float u=(k-cell)*.1667-.009*sin(14.*y+seed);
  float span=.006+.017*r+.062*band(seam,.14)+.016*band(seam-l,.03);
  float drop=max(abs(u)-span,max(seam-l,-seam)-.012);
  float ink=min(rim-.052,drop);
  float aa=clamp(fwidth(ink),.003,.043);
  float skin=(1.-smoothstep(-aa,aa,ink))*(1.-smoothstep(.93,1.02,ax));
  vec3 red=vec3(.45,.018,.031),blue=vec3(.085,.039,.23);
  vec3 c=mix(blue,red,.52+.46*sin(14.*x+seed+sin(rim*38.)+y*9.));
  c*=.31+.64*band(ink+.009,.016)+.39*band(rim,.026);
  c+=vec3(.7,.17,.073)*band(ink+.008,.006)*(.5+.45*vein*.5);
  // Bone-coloured sclera, capillaries, fluted two-tone iris and a
  // vitreous black pupil. The highlight stays fixed as the iris tracks.
  vec2 g=q-gaze;
  float a=atan(g.y,g.x),d=length(g);
  // Filter the finest iris fibres as the eye shrinks on screen. Use
  // local footprint rather than the discontinuous angle at the seam.
  float footprint=max(length(dFdx(g)),length(dFdy(g)));
  float fine=1.-smoothstep(.018,.048,footprint);
  float fiber=.5+.5*fine*sin(a*83.+sin(a*25.)*3.+d*24.);
  float flute=.5+.5*cos(a*25.+.42*sin(7.*a+seed));
  float pupil=.19+.021*sin(clock*1.9+seed)+.041*flute;
  float iris=d-.011*flute;
  vec3 white=vec3(.52,.34,.24)*(.32+.65*h)*smoothstep(.015,.19,-seam);
  white*=.68+.32*smoothstep(-.08,.12,-y);
  float vessels=sin(47.*y+sin(x*28.+seed)+x*8.);
  float stem=band(vessels,.14);
  float twig=band(vessels+.57*sin(34.*x+8.*y),.088);
  white.gb*=1.-fine*max(.79*stem,.58*twig)*smoothstep(.36,.68,d);
  vec3 lens=mix(vec3(.017,.32,.36),vec3(.31,.019,.19),smoothstep(.18,.35,iris));
  lens*=.3+fiber*.83+flute*.43;
  lens+=vec3(.56,.044,.018)*band(d-.36,.028);
  lens+=vec3(.28,.74,.71)*band(d-pupil,.017);
  lens*=smoothstep(pupil-.016,pupil+.003,d)*(1.-smoothstep(.36,.407,d));
  vec3 ball=mix(lens,white,smoothstep(.411,.43,d));
  // The upper lid shades the globe. A slim wet edge catches the light
  // under it, and the lower tear meniscus reflects the table lamp.
  ball*=.5+.5*smoothstep(.015,.24,lid-y);
  ball+=vec3(.13,.22,.23)*band(y-.61*lid+.09*x,.016)*smoothstep(.07,.31,lid)*fine;
  ball+=vec3(.54,.28,.14)*band(y+lid-.068,.012)*band(x-.18,.6)*fine;
  ball+=vec3(1.55,1.41,1.14)*band(length(g-vec2(-.104,.109)),.045);
  ball+=vec3(.52,.43,.4)*band(length(g-vec2(-.155,.062)),.016);
  c=mix(c,ball,1.-smoothstep(-.055,-.026,seam));
  c*=.64+.36*fract(seed*.291);
  c=mix(c,c.bgr*vec3(.64,1.35,1.65),state.w);
  // Tiny root fissures split the planks outward from the wet corners.
  float crack=band(abs(y+.023*vein)-.17*max(ax-.9,0.),.012)
    *smoothstep(.78,.94,ax)*(1.-smoothstep(.94,1.18,ax));
  skin=max(skin,crack*.8);
  float alpha=max(skin,.57*glow)*state.x;
  color=vec4((c*skin+red*glow*(.017+.049*smoothstep(.17,.4,d)))*(1.+.24*grain)*state.x,alpha);
}`;

// A tarnished metal counterpart of the liquid eye. Local XY, facing +Z.
// Turn a polished cabochon around the face axis. On a shallow setting,
// staggering rings around Y can leave a vertex normal pointing through
// the lens near its edge. Use concentric, aligned rings and a single
// triangle per facet at either pole.
function votiveLens(p,r,col,m,sides,bands){
  const point=(i,j)=>{
    const a=TAU*i/sides,b=PI*(j/bands-.5);
    const side=j===0||j===bands?0:cos(b);
    const x=cos(a)*side,y=sin(a)*side,z=sin(b);
    const q=add(p,[x*r[0],y*r[1],z*r[2]]);
    return [q,norm([x/r[0],y/r[1],z/r[2]]),x*.5+.5,y*.5+.5,col,m];
  };
  closedDepth++;
  let prev;
  for(let j=0;j<=bands;j++){
    const row=Array.from({length:sides},(_,i)=>point(i,j));
    if(j)for(let i=0;i<sides;i++){
      const k=(i+1)%sides;
      if(j>1){V(...prev[i]);V(...prev[k]);V(...row[k])}
      if(j<bands){V(...prev[i]);V(...row[k]);V(...row[i])}
    }
    prev=row;
  }
  closedDepth--;
}

function votive(p,w,gem,detail=true,facing=1){
  const brass=tint(0xb28450),point=(x,y,z=0)=>add(p,[x*w,y*w,z*w*facing]);
  for(const d of [-1,1]){
    const path=[];
    for(let i=-5;i<=5;i++)path.push(point(i*.1,d*.205*(1-i*i*.04)));
    wire(path,.016*w,brass,BRASS,5);
  }
  // Preserve the seed consumed by the three old ellipsoids so that
  // changing a setting cannot move the candles or the rest of a site.
  skip(41+41+25);
  // On the great eyes of the lintel and the Ring you can see the
  // scalloped brass setting holding the blue glass in its iron seat.
  const large=w>.5;
  votiveLens(p,[.167*w,.167*w,.043*w],tar,IRON,large?20:12,6);
  if(large){
    votiveLens(point(0,0,.024),[.127*w,.127*w,.02*w],brass,BRASS,20,6);
    const n=[0,0,facing];
    for(let i=0;i<10;i++){
      const a=i*TAU/10,c=cos(a),s=sin(a);
      carvedLeaf(point(.115*c,.115*s,.032),point(.16*c,.16*s,.01),
        mul([-s,c,0],.011*w),.013*w,n,brass);
    }
  }
  votiveLens(point(0,0,.029),[.113*w,.113*w,.028*w],gem,GLOW,large?20:12,6);
  votiveLens(point(0,0,.053),[.064*w,.07*w,.016*w],tar,IRON,large?16:10,6);
  if(detail)for(let i=-2;i<=2;i++){
    const h=.205*(1-i*i*.116);
    const tip=point(i*.17,-h-.09-(2-abs(i))*.052);
    tube(point(i*.17,-h),tip,w*.01,w*.005,brass,BRASS,4);
    lump(tip,[.018*w,.041*w,.018*w],brass,BRASS,5,3,0);
    tube(point(i*.17,h),point(i*.2,h+.06),w*.022,0,brass,BRASS,5);
  }
}
function cabinTokens(){
  batch=solid;
  // Reserve the same random draws as the old five-drop sign so the
  // porch candles and the offerings remain in their original places.
  aside(12710,doorMedallion);
  skip(40+107+5*15);
  // Tuck the longest pendant into the frame, above the silver.
  votive([.25,2.671,-5.482],.28,[.075,.009,.006]);
  // The same sign, tied to the notched stake on the trail.
  const [cx,cz]=cairnSpots[1];
  votive([cx+.08,ground(cx,cz)+.715,cz-.019],.37,[.12,.016,.009]);
  // Iron bosses, nail heads and clasps on the bar that falls to the floor.
  batch=actors.barredBar.stream;
  for(const dx of [-.53,-.41,.41,.53]){
    box(-2.3+dx,1.65,-5.43,.039,.15,.104,steel,IRON);
    for(const dy of [-.042,.042])lump([-2.3+dx,1.65+dy,-5.375],[.012,.012,.007],rust,BRASS,6,4,0);
  }
  votive([-2.3,1.65,-5.382],.295,[.29,.048,.012],false);
  batch=solid;
  // Strings, beads and old offerings caught in the porch braces.
  for(const d of [-1,1]){
    // The ones under the eaves still burn. Wax has run over the rail.
    for(const [i,h] of [.095,.19,.133,.072,.149].entries()){
      const x=d*(1.52+i*.104),z=1.84+rnd(-.025,.025);
      taper(x,1.705,z,h,i===1||i===2||i===4?[4,1.02,.23]:null);
      // Wax from the foot has crept to the edge of the rail and hangs there.
      const end=rnd(1.48,1.68),run=mul(tint(0xa8926c),.8),wide=.005+.0022*(i%3),y=mix(1.665,1.6,(1.68-end)*5);
      aside(seed,()=>{
        const path=[[x,1.7065,z+.03],[x+.004,1.7045,1.897],[x+.003,1.69,1.9125],[x+.001,1.664,1.9155],[x,y,1.9135]];
        for(let j=1;j<5;j++)tube(path[j-1],path[j],wide,j<4?wide:wide*.55,mul(run,1.15-.1*j),PLASTER,5);
        lump([x,y,1.9135],[wide*.8,wide*1.6,wide*.8],run,PLASTER,5,3,0);
      });
      skip(4);
    }
    aside(seed,()=>newelLantern(d*1.044,3.28));
    skip(14);
    taper(d*1.044,1.108,3.28,.128,[5.6,1.6,.38]);
    const strand=[];
    for(let j=0;j<=18;j++){
      const f=j/18,h=sin(f*PI);
      const p=[d*(1.12+2.34*f),3.05-.34*h,1.948+.048*h];
      strand.push(p);
      if(j%3===0&&j&&j<18){
        const tip=at(p,Y,-rnd(.046,.194));
        tube(p,tip,.003,.003,tar,IRON,4);
        lump(tip,[.017,.034,.017],tint(0xa16c39),BRASS,6,4,0);
        tube(tip,at(tip,Y,-.085),.011,.001,rust,IRON,5);
      }
    }
    wire(strand,.005,steel,IRON,4);
  }
  // Small pools of cooled wax and a trail of spent tapers under the mirror.
  for(const x of [-1.04,-.92,-.79,-.7,.91,1.06,1.18,1.47]){
    taper(x,.81,rnd(-5.43,-5.26),rnd(.055,.23));
  }
}
// A candle of old tallow: a spilled foot, a burned-down cup with a softened lip, and runs that
// have set down its sides. Light sinks into wax, so the cup glows and the foot stays dull. A
// flame, if it has one, is a colour. The draws are those of the plain cylinder it replaced.
function taper(x,y,z,h,flame,material=GLOW,r=.0335){
  aside(seed,()=>{
    // On the front the unpatterned plaster surface has just enough shine for wax.
    const m=batch===solid?PLASTER:CLOTH,tallow=m===PLASTER&&z>0?tint(0xa89678,flame?.5:.42):tint(0xc9ad84,.8);
    const low=rnd(0,TAU),swell=rnd(0,TAU),foot=rnd(1.18,1.36),k=m===CLOTH?8:11,lit=flame?1:.62;
    // Out in the dark the wax under a flame shows its light far more.
    const wax=flame&&m===PLASTER?1:0;
    const lip=a=>-.0085*pow(max(0,cos(a-low)),3);
    const rows=[[r*foot,-.002,.8],[r*foot*.97,.004,.9],[r*1.2,.0095,.92],[r*1.04,.019,.86],[r*.99,h*.45,.86+.2*lit+.1*wax],
      [r*.95,h-.02,.95+.55*lit+.5*wax],[r*.985,h-.007,.9+.85*lit+.55*wax],[r*.94,h,.95+1.1*lit+.4*wax],[r*.8,h-.0005,1+1.05*lit+.35*wax],
      [r*.58,h-.0065,.75+1.5*lit],[0,h-.0085,.55+1.9*lit]];
    turned([x,y,z],rows,k,tallow,m,(p,j,a)=>{
      const out=j<3?1+.14*sin(a*3+swell)+.08*sin(a*5+low):j<9?1+.03*sin(a*2+swell):1;
      return [x+(p[0]-x)*out,p[1]+(j>4&&j<9?lip(a)*(j-4)/4:0),z+(p[2]-z)*out];
    });
    // Runs: a thread of wax from the lip that fattens into a bead where it stopped.
    for(let j=0;j<(m===CLOTH?2:4);j++){
      const a=j?low+1.1+j*1.35+rnd(-.3,.3):low,l=h*(j?rnd(.2,.72):rnd(.62,.95)),d=dir(a);
      const side=(t,off)=>[x+d[0]*(r*off),y+h-.006+lip(a)-l*t,z+d[2]*(r*off)];
      const wide=rnd(.0042,.0062);
      tube(side(0,.9),side(.86,.965),wide,wide*.8,mul(tallow,.86+.5*lit),m,5);
      lump(side(.9,.985),[wide*1.12,wide*1.9,wide*1.12],mul(tallow,.8+.22*lit),m,5,3,0);
    }
    const tip=[x+.004,y+h+.0125,z+.002],root=[x,y+h-.01,z],knee=[x-.001,y+h+.003,z];
    tube(root,knee,.0022,.002,tar,IRON,4);tube(knee,tip,.002,.0014,tar,IRON,4,true);
    if(flame)candleFlame([x+.001,y+h+.0035,z+.001],rnd(.07,.084),.0145,flame,rnd(-1,1),8,material);
  });
  skip(flame?46:31);
}
// A still flame: round, widest a quarter of the way up and drawn out to a wandering tip. It is
// dim and a little blue at the wick, white hot above that, and reddens as it thins.
function candleFlame(p,h,r,col,lean=0,k=8,material=GLOW){
  const hot=[col[0],col[1]*1.55,col[2]*2.1],at2=(t,c)=>c.map(v=>v*t);
  const rows=[[0,0,at2(.16,[col[0]*.6,col[1],col[2]*2.6])],[.62,.07,at2(.3,hot)],[1,.23,at2(.95,hot)],[.9,.4,at2(1.2,hot)],
    [.58,.62,at2(1,hot)],[.26,.83,at2(.8,col)],[0,1,at2(.55,col)]];
  turned(p,rows.map(([a,b,c])=>[a*r,b*h,c]),k,col,material,q=>{
    const t=(q[1]-p[1])/h;
    return [q[0]+lean*r*.7*t*t,q[1],q[2]+r*.35*sin(t*4)*t];
  });
}
// A square candle lantern pinned to the cap of each newel: a dished tray, four corner bars
// under pointed arches, and a swept hood with a vent. Open to the weather on all sides.
function newelLantern(x,z){
  // The flame is a hand's breadth away and lights the metal hard, so it is painted nearly black.
  const iron=mul(steel,.34),o=[x,0,z],hood=mul(steel,.3),half=.064;
  moulded(o,half,half,[[-.012,1.085],[.013,1.085],[.017,1.091],[.012,1.101],[.004,1.104],[.004,1.109],[-.002,1.109],[-.004,1.102]],iron,IRON);
  for(const a of [-1,1])for(const b of [-1,1])
    beam([x+a*.061,1.1,z+b*.061],[x+a*.061,1.372,z+b*.061],.0085,.0085,iron,IRON);
  for(let i=0;i<4;i++){
    const u=dir(i*PI/2),v=dir(i*PI/2+PI/2),q=(w,y)=>at(at([x,y,z],v,.061),u,w);
    for(const s of [-1,1]){
      let from=q(.058*s,1.292);
      for(const [w,y] of [[.052,1.321],[.034,1.344],[0,1.362]]){const to=q(w*s,y);beam(from,to,.007,.007,iron,IRON);from=to}
    }
    // A bar across the foot keeps the candle in when the post is knocked.
    beam(q(-.058,1.14),q(.058,1.14),.006,.006,iron,IRON);
  }
  moulded(o,half,half,[[-.012,1.36],[.004,1.36],[.006,1.371],[.018,1.372],[.022,1.378],[.021,1.384,1.6],[-.004,1.402],[-.022,1.428],[-.036,1.456]],hood,IRON);
  turned([x,1.452,z],[[.021,0],[.021,.018],[.031,.02],[.032,.026],[.018,.036],[.007,.041],[.006,.046],[.0115,.053],[.0115,.06],[0,.072]].map(([r,y])=>[r,y,y>.04?mul(agedGold,.5):1]),9,iron,IRON);
}
