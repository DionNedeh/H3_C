'use strict';
// The mourner belongs to the silver, independently of the visitor who can
// appear in the doorway. Use the reflected view's depth buffer: the rails,
// beams and edges of the glass should hide her naturally as you step away.
// A standing person's face would be hidden by the tie beam from the
// playable side of the glass. Seat her in the opening with the skirt
// pooled around her knees, leaning forward to look down at the room.
const mournerAt=[.036,3.65,-1.413],mournerSeat=.916;
function loftMourner(){
  const saved=batch;
  for(const name of ['mourner','mournerHead']){
    actors[name]=Object.assign(new Actor(),{
      drawInMain:false,drawInMirror:false,drawInRoomMirror:true,castShadow:false
    });
  }
  const silk=tint(0x19131f),veil=tint(0x100f17),braid=tint(0x593541),slate=tint(0x34263a);
  actors.mourner.model=product(translation(mournerAt),rotation(1,PI));
  const body=actors.mourner.stream;
  batch={vertex(p,n,u,v,c,m){body.vertex(at(p,Y,-mournerSeat),n,u,v,c,m)}};

  // Smooth fitted bodice running into a pleated skirt. A separate shorter
  // capelet falls in points over the upper arms, with a braid at its hem.
  function drape(rows,c,folds){
    const n=36;
    const rings=rows.map(([y,w,d,f,drop=0])=>Array.from({length:n},(_,i)=>{
      const a=TAU*i/n,b=cos(folds*a+.31*y),r=f*(b+.31*cos(5*a));
      return [(w+r)*sin(a),y+drop*(.39*b-cos(a)),(d+r)*cos(a)];
    }));
    const normals=rings.map((ring,j)=>ring.map((p,i)=>norm(cross(
      sub(ring[(i+1)%n],ring[(i+n-1)%n]),
      sub(rings[min(j+1,rings.length-1)][i],rings[max(j-1,0)][i])))));
    const put=(i,j,hue)=>V(rings[j][i],normals[j][i],0,0,hue,WATCHER);
    for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,hue=j===2?braid:c;
      put(i,j-1,hue);put(k,j-1,hue);put(i,j,hue);
      put(i,j,hue);put(k,j-1,hue);put(k,j,hue);
    }
  }
  drape([[.917,.364,.371,.021],[.931,.351,.366,.021],[.944,.337,.359,.021],
    [.982,.308,.329,.017],[1.046,.253,.293,.012],[1.083,.189,.224,.008],
    [1.113,.146,.137,.003],[1.16,.154,.119,.002],[1.24,.182,.126,.004],
    [1.34,.219,.113,.002],[1.395,.147,.089,0],[1.443,.077,.071,0],[1.54,.063,.057,0]],silk,12);
  drape([[1.149,.247,.137,.01,.126],[1.16,.249,.14,.01,.126],
    [1.174,.249,.143,.01,.126],[1.284,.242,.151,.009,.035],
    [1.367,.239,.135,.007],[1.407,.179,.111,.004],
    [1.434,.097,.085,.003],[1.474,.115,.102,.004,-.035]],slate,9);
  for(const s of [-1,1]){
    // The elbows open to the sides, the hands meet above the knees.
    const elbow=[s*.257,1.064,.109],cuff=[s*.082,1.083,.297];
    tube([s*.183,1.335,0],elbow,.051,.048,silk,WATCHER,10);
    lump(elbow,[.048,.049,.052],silk,WATCHER,8,5,0);
    tube(elbow,cuff,.05,.036,silk,WATCHER,10);
    tube(lerp(elbow,cuff,.82),cuff,.043,.046,braid,WATCHER,10,true);
    const palm=[.041*s,1.073+s*.013,.32];
    lump(palm,[.056,.024,.024],slate,WATCHER,9,4,0);
    // Interlocking gloved fingers, a thumb and a clasp at each cuff.
    for(let i=0;i<4;i++){
      const knuckle=add(palm,[-.028*s,.002-.0018*i,.02-i*.011]);
      const fold=add(knuckle,[-s*(.038+.012*sin(i)),.009,.013]);
      tube(knuckle,fold,.0076,.0068,slate,WATCHER,6);
      tube(fold,add(fold,[-.012*s,-.013,.005]),.007,.0048,slate,WATCHER,6,true);
    }
    tube(palm,add(palm,[-.041*s,.019,.024]),.011,.009,slate,WATCHER,6,true);
    lump(add(cuff,[.026*s,0,.031]),[.011,.012,.009],tint(0x9f704b),WATCHER,6,4,0);
    // A pair of long, uneven locks beneath the bonnet.
    const curl=[[.076,1.641,-.031],[.102,1.502,.039],[.137,1.411,.082],
      [.128,1.332,.124],[.153,1.202,.114],[.13,1.11+s*.061,.131]];
    for(let j=1;j<curl.length;j++){
      const point=i=>[s*curl[i][0],curl[i][1],curl[i][2]];
      tube(point(j-1),point(j),.03,.03*(j===5?.05:1),veil,WATCHER,7);
    }
    // Jet beads and a single dark-red stone at the throat.
    const chain=[];
    for(let i=0;i<=8;i++){
      const t=i/8;
      chain.push([s*(1-t)*.149,1.4-.087*sin(PI*.5*t),.076+.08*t*(2-t)]);
    }
    wire(chain,.004,tint(0x996959),WATCHER,4);
  }
  lump([0,1.298,.157],[.022,.033,.01],tint(0x985347),WATCHER,8,5,0);
  lump([0,1.3,.164],[.016,.024,.009],[.41,.009,.002],WATCHER,8,4,0);

  batch=actors.mournerHead.stream;
  watcherForm(true,(p,n,c,front)=>V(p,n,p[0],p[1],c,front?WATCHER_FACE:WATCHER));
  // A pleated mourning veil. The two scalloped edges curl forward beside
  // the face while the back drops over the nape.
  const edge=(i,j)=>{
    const u=i/30,a=1.02+u*(TAU-2.04),f=sin(PI*u);
    const [y,w,d,z]=[[1.432,.129,.132,-.027],[1.568,.112,.124,-.017],
      [1.667,.099,.122,-.01],[1.741,.074,.093,-.008],[1.775,.038,.053,-.005]][j];
    const fold=.007*cos(TAU*10*u)*(1-j/5);
    return [sin(a)*(w+fold),y-(j===0?.17*f+.027*sin(9*a):0),z+cos(a)*(d+fold)];
  };
  for(let i=0;i<30;i++)for(let j=0;j<4;j++){
    const a=edge(i,j),b=edge(i+1,j),c=edge(i+1,j+1),d=edge(i,j+1);
    face(a,b,c,d,norm(cross(sub(b,a),sub(d,a))),i===0||i===29?braid:veil,WATCHER);
  }
  lump([0,1.718,-.017],[.099,.068,.118],veil,WATCHER,14,7,0);
  batch=saved;
  poseMourner(0);
}
function poseMourner(clock){
  const body=actors.mourner,head=actors.mournerHead;
  // Her gaze is down toward the glass. Once in a long while she cocks
  // her head. Game time is constant while paused and during stills.
  const tilt=.075+.218*smooth(.56,.96,sin(clock*.391));
  if(head.tilt===tilt)return;
  head.tilt=tilt;
  const turn=product(rotation(0,.411),rotation(2,tilt));
  head.model=product(body.model,product(translation(at(figureNeck,Y,-mournerSeat)),
    product(turn,translation(mul(figureNeck,-1)))));
}

// Triangular corner webs. Fix the outer guy lines into the wood, bend
// the loose spans under their weight and leave parts of the spiral torn.
function spiderSilk(){
  const saved=batch;
  batch=solid;
  function corner(o,right,down,w,h){
    const normal=norm(cross(right,down));
    const point=(u,v)=>at(at(o,right,u*w),down,v*h);
    const hub=point(.229,.28);
    const anchor=[[0,.99],[0,.61],[0,.38],[0,.16],[0,0],[.21,0],[.44,0],[.72,0],[1,0]]
      .map(([u,v])=>point(u,v));
    const thread=(a,b,r,sag=0)=>{
      const d=mul(norm(cross(normal,sub(b,a))),r);
      const mid=at(lerp(a,b,.5),Y,-sag);
      const silver=mul(tint(0xb7a79b),rnd(.42,.86));
      const strip=(p,q)=>face(sub(p,d),sub(q,d),add(q,d),add(p,d),
        normal,silver,CLOTH,hypot(...sub(p,q)),r*2);
      if(sag){strip(a,mid);strip(mid,b)}
      else strip(a,b);
      // Minute pearly knots only on the thicker support threads.
      if(r>.00071&&rnd()<.67)lump(mid,[.0023,.0033,.0023],tint(0xb9b4a5),BRASS,5,3,0);
    };
    const spoke=(i,t)=>at(lerp(hub,anchor[i],t),Y,-.009*sin(t*PI));
    for(let i=0;i<anchor.length;i++){
      let start=hub;
      for(const t of [.36,.69,1]){
        const p=spoke(i,t);thread(start,p,.00078);start=p;
      }
    }
    for(let j=1;j<=5;j++){
      const row=anchor.map((_,i)=>spoke(i,j*.16+rnd(-.032,.032)));
      for(let i=1;i<row.length;i++){
        if(j>=4&&rnd()<.31)continue;
        thread(row[i-1],row[i],.00055,.0018*j);
      }
    }
    // An angled dragline closes the long side of the fan.
    for(const f of [.24,.41,.65,.88]){
      const a=spoke(0,f),b=spoke(8,f);
      thread(a,b,.00067,.019*f);
    }
  }
  corner([1.769,3.381,-1.978],X,mul(Y,-1),.59,.65);
  corner([-1.769,3.381,-1.943],mul(X,-1),mul(Y,-1),.268,.464);
  // The inside corner of a porch post and the top of the balustrade.
  corner([-1.193,1.704,1.776],mul(X,-1),Y,.276,.318);
  batch=saved;
}

// Centre of the patch, long axis, normal pointing away from the wood,
// travel radii, scale and clock offset. No route crosses a board edge,
// an iron binding or the pages that can be inspected on the table.
const tableSpiderRun=[[-.034,1.56,-2.77],X,Y,.174,.021,.877,3.9];
const spiderRuns=[
  [[1.0355,2.117,1.838],Y,[-1,0,0],.183,.022,1.03,1.3],
  [[-1.7,2.238,-1.88],Y,Z,.285,.014,.95,5.1],
  [[1.7,1.758,-2.02],Y,[0,0,-1],.251,.013,.873,9.7],
  tableSpiderRun,
  [[1.35,2.562,-5.462],Y,Z,.323,.004,.51,7.2],
  [[.18,3.425,-2.03],X,[0,0,-1],.261,.008,.763,.23]
];
function spiderPose(run,clock,previous){
  const [center,axis,n,a,b,size,start]=run;
  // Each long circuit has four short, unequal dashes with rests between.
  // Advance the alternating sets of feet by distance, not wall time.
  const time=(clock+start)/(12.6+start*.73),f=time-floor(time);
  const turn=.193*smooth(.01,.149,f)+.307*smooth(.222,.394,f)
    +.312*smooth(.492,.713,f)+.188*smooth(.832,.987,f);
  // Both views see the same joints, and the pose holds between dashes.
  if(previous&&previous.turn===turn)return previous;
  const theta=turn*TAU,s=sin(theta),c=cos(theta),side=cross(axis,n);
  const p=at(at(center,axis,a*s),side,b*c);
  // Start turning the body a little before the tip of a narrow run.
  // Following the exact tangent on a stud makes a half-turn in one frame.
  const forward=norm(at(mul(axis,c),side,-max(.262,b/a)*s));
  const right=cross(forward,n);
  // An ellipse travels furthest at the centre of each run. Use an
  // integral of the speed's first harmonic for even footfalls.
  const steps=Math.round(4*(a+b*.5)/(.033*size));
  const phase=steps*(theta+.248*sin(2*theta));
  const pace=min(1,hypot(a*c,b*s)/.109);
  return {p,forward,right,size,phase,pace,turn};
}

// Local +Y is forward, +Z away from the wood. The texture coordinates
// carry the signed stride and lift weight of each joint instead of UVs.
function spiderMesh(){
  const shell=tint(0x241d27),leg=tint(0x372227),ochre=tint(0xa2653d);
  lump([0,-.011,.0106],[.0103,.014,.0096],shell,CLOTH,10,7,0);
  lump([0,.007,.009],[.008,.009,.006],shell,CLOTH,9,5,0);
  // Russet hourglass in the carapace and a row of glassy pinpoints.
  for(const s of [-1,1]){
    const mark=[[0,-.011,.0205],[-.004,-.011+s*.006,.0189],[.004,-.011+s*.006,.0189]];
    for(const p of mark)V(p,Z,0,0,[.58,.044,.014],GLOW);
    lump([s*.0028,.013,.012],[.0015,.0015,.0015],ochre,BRASS,5,3,0);
    tube([s*.0035,.011,.008],[s*.006,.021,.005],.0014,.0004,leg,CLOTH,4);
  }
  const base=batch;
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const sign=(i%2?-1:1)*s;
    const root=[s*.004,.011-i*.0036,.009];
    const knee=[s*[.018,.025,.023,.016][i],[.024,.015,-.008,-.019][i],.019];
    const hock=[s*[.028,.034,.034,.029][i],[.031,.013,-.012,-.027][i],.006];
    const toe=[s*[.032,.041,.04,.033][i],[.04,.016,-.015,-.035][i],.0005];
    batch={vertex(p,n,u,v,c,m){
      const reach=smooth(.007,.041,hypot(p[0],p[1]));
      base.vertex(p,n,reach*sign,reach,c,IRON);
    }};
    const joint=(a,b,r1,r2,hue)=>tube(a,b,r1,r2,hue,CLOTH,5);
    joint(root,knee,.0018,.00131,leg);
    lump(knee,[.00162,.00162,.00162],leg,CLOTH,5,3,0);
    joint(knee,lerp(knee,hock,.18),.00142,.00127,ochre);
    joint(lerp(knee,hock,.18),hock,.00127,.001,leg);
    lump(hock,[.00113,.00113,.00113],leg,CLOTH,4,3,0);
    joint(hock,toe,.001,.00036,shell);
  }
  batch=base;
}
const spiderVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 gait;
layout(location=3) in vec4 paint;
layout(location=4) in vec4 origin;
layout(location=5) in vec4 right;
layout(location=6) in vec4 forward;
uniform mat4 vp;
uniform vec3 eye;
out vec3 P,C;
flat out highp int home;
void main(){
  home=0; // The shared animal shader sees spiders on the cabin side only.
  vec3 v=pos;
  float stride=forward.w;
  mat3 basis=mat3(right.xyz,forward.xyz,cross(right.xyz,forward.xyz));
  if(paint.w==4.){
    v.y+=.0075*stride*gait.x*cos(right.w);
    v.z+=.004*stride*max(0.,gait.x*sin(right.w));
  }
  P=origin.xyz+basis*v*origin.w;
  vec3 n=basis*normal;
  float sheen=pow(max(0.,dot(n,normalize(normalize(eye-P)+vec3(-.47,.78,.41)))),18.);
  C=paint.rgb*(.54+.45*normal.z)+vec3(.23,.18,.16)*sheen;
  gl_Position=vp*vec4(P,1.);
}`;
// The flames on the hearth: tongues of hot gas, each a card standing toward the viewer with
// its shape drawn by climbing noise, added over the coals and logs built in interior.js.
// Each is [x, y, z of its root, height], [width, clock offset, strength]. The tallest climb
// in front of the kettle and up either side of it. The last is no flame but the glow that
// hangs in the air round the table lamp: its root is the middle and its offset is negative.
const hearthTongues=[
  [[2.485,.93,-3.535,.36],[.125,0,.85]],[[2.55,.95,-3.655,.33],[.13,3.1,.9]],[[2.555,.95,-3.395,.34],[.125,7.3,.85]],
  [[2.7,1.0,-3.65,.33],[.13,11.9,.75]],[[2.71,1.0,-3.42,.31],[.13,16.4,.75]],[[2.45,.93,-3.625,.2],[.09,21.7,.7]],
  [[2.42,.985,-3.735,.12],[.085,27.2,.75]],[[2.43,.98,-3.37,.13],[.085,31.8,.75]],[[2.77,1.075,-3.55,.3],[.14,38.3,.6]],
  [[tableLamp[0],1.925,tableLamp[2],.46],[.46,-1,1]]
];
const flameVS=`#version 300 es
precision highp float;
layout(location=0) in vec4 root;
layout(location=1) in vec3 form;
uniform mat4 vp;
uniform vec3 eye;
out vec3 P;
out vec2 q;
flat out vec2 own;
void main(){
  int i=gl_VertexID;
  q=vec2(i==0||i==3||i==5?-1.:1.,i<2||i==3?0.:1.);
  vec2 d=normalize(eye.xz-root.xz);
  // Lean the card back under a viewer who looks down into the fire.
  float tip=clamp((eye.y-root.y)/max(.4,distance(eye.xz,root.xz)),0.,1.)*.45;
  P=root.xyz+vec3(d.y,0.,-d.x)*q.x*form.x+q.y*root.w*vec3(-d.x*tip,1.,-d.y*tip);
  own=form.yz;
  if(own.x<0.){
    // The glow faces the viewer squarely, a little nearer than the flame inside it.
    vec3 v=normalize(eye-root.xyz),u=normalize(cross(vec3(0.,1.,0.),v));
    q.y=q.y*2.-1.;
    P=root.xyz+(u*q.x+cross(v,u)*q.y)*root.w;
  }
  gl_Position=vp*vec4(P,1.);
}`;
const flameFS=`#version 300 es
precision highp float;
in vec3 P;
in vec2 q;
flat in vec2 own;
uniform float hearth,lampDim;
`+noiseGLSL+air+`
out vec4 color;
void main(){
  if(portalOpen>.5)enter(P);
  if(own.x<0.){
    // Two rings of it, one close round the glass and one that carries into the room. Up
    // close the eye is inside the glow and sees less of it.
    float d=dot(q,q),far=smoothstep(.5,2.4,distance(eye,P));
    float g=(.58*exp(-d*52.)+mix(.05,.23,far)*exp(-d*6.5))*(1.-smoothstep(.7,1.,d));
    color=vec4(vec3(1.,.44,.12)*g*fire*(1.-lampDim),0.);return;
  }
  float h=q.y,t=clock*1.1+own.x;
  // Two slow curls climb and one quick flutter rides on them, all of it growing with height.
  // Near its tip a tongue may split in two, and thinner gas shows through as streaks.
  float curl=fb1(vec2(q.x*.42+own.x*3.7,h*.9-t*.95))-.5,flutter=fb1(vec2(q.x*1.1-own.x,h*2.1-t*1.9))-.5;
  float x=q.x+h*(2.3*curl+.14*sin(t*2.7+own.x*5.))+1.1*h*flutter;
  float reach=.6+.55*fb1(vec2(own.x*5.1,t*.55)),y=h/reach;
  float fork=.62*smoothstep(.35,1.,y)*smoothstep(.42,.62,fb1(vec2(own.x*7.7,t*.8)));
  // Drawn in at the root, widest a third of the way up.
  float width=.74*pow(max(0.,1.-y),.75)*mix(.42,1.,smoothstep(0.,.32,y))*(1.-.45*step(.001,fork)*smoothstep(.35,.7,y));
  float body=1.-smoothstep(.1,1.,abs(abs(x)-fork)/max(width,.001));
  body*=1.-smoothstep(.72,1.,y);
  float streak=fb1(vec2(x*2.2+own.x,h*1.1-t*1.4));
  // Thin where it leaves the coals and hollow low down, as a sheet of flame wrapped round
  // dark gas is, so that each tongue keeps an outline against the glow of the bed.
  body*=smoothstep(-.02,.3,h)*(.1+1.6*streak);
  body*=1.-.72*(1.-smoothstep(.05,.62,abs(x)/max(width,.001)))*(1.-smoothstep(.12,.6,y));
  if(body<.004)discard;
  // Deep red at the edges, orange through the body, yellow where it is thickest.
  vec3 c=mix(vec3(.7,.075,.008),vec3(1.9,.62,.1),smoothstep(.08,.55,body));
  c=mix(c,vec3(2.4,1.12,.24),smoothstep(.55,1.1,body)*(1.-.7*y));
  color=vec4(c*body*own.y*hearth,0.);
}`;
// The lamp's chimney, built in interior.js, as nothing but light: a warm haze by the flame, a
// gleam wherever the glass is seen edgewise or at its ground lip, and long upright
// reflections of the fire and of the grey windows, drawn down the wall of the tube.
const chimneyVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 st;
uniform mat4 vp;
out vec3 P,facing;
out float lip;
void main(){P=pos;facing=normal;lip=st.x;gl_Position=vp*vec4(pos,1.);}`;
const chimneyFS=`#version 300 es
precision highp float;
in vec3 P,facing;
in float lip;
uniform float hearth,lampDim;
`+noiseGLSL+air+`
out vec4 color;
void main(){
  if(portalOpen>.5)enter(P);
  vec3 v=normalize(eye-P),n=normalize(facing);
  if(dot(n,v)<0.)n=-n;
  float edge=1.-dot(n,v),off=(P.y-1.915)/.085,near=1./(1.+off*off);
  vec2 r=normalize(reflect(-v,n).xz);
  float ember=pow(max(0.,dot(r,normalize(vec2(2.4,-3.5)-P.xz))),26.);
  float pane=pow(max(0.,dot(r,normalize(vec2(-1.6,.3)-P.xz))),40.);
  vec3 c=vec3(1.,.5,.165)*fire*(1.-lampDim)*((.02+.1*near)/(.35+dot(n,v))+(.16+.75*near)*edge*edge*edge+lip*.16);
  c+=vec3(1.,.42,.14)*hearth*ember*(.1+.3*near)+vec3(.62,.74,.8)*pane*.11;
  color=vec4(c,0.);
}`;
function hearthFire(gl,program){
  const use=program(flameVS,flameFS),useGlass=program(chimneyVS,chimneyFS);
  lampGlass.upload(gl);
  const cards=tongues=>{
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(tongues.flat(2)),gl.STATIC_DRAW);
    for(const [i,size,start] of [[0,4,0],[1,3,16]]){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,start);
      gl.vertexAttribDivisor(i,1);
    }
    gl.bindVertexArray(null);
    return ()=>{gl.bindVertexArray(vao);gl.drawArraysInstanced(gl.TRIANGLES,0,6,tongues.length)};
  };
  const drawHearth=cards(hearthTongues),farFires=far.fires.map(f=>({
    ...f,draw:cards(f.tongues),lo:f.p.map(v=>v-.7),hi:f.p.map(v=>v+.7)
  }));
  // Added over the finished solid scene, with depth writing off; the light it gives is
  // already in the room's own.
  const [x,,z]=tableLamp;
  const begin=()=>{gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)};
  const end=()=>gl.disable(gl.BLEND);
  return {
    front(params,planes){
      // Even with the wick out, the chimney glass reflects the windows.
      const lamp=!(params.farBare>.5||farBoxOutside(planes,x-.46,1.56,z-.46,x+.46,2.39,z+.46));
      if(!lamp&&farBoxOutside(planes,2.25,.9,-3.95,2.94,1.5,-3.2))return;
      begin();use(params);drawHearth();
      if(lamp){useGlass(params);lampGlass.draw(gl)}
      end();
    },
    // The fires on the far side, for a viewer who is there and near enough to see one move.
    far(params,planes){
      for(const f of farFires){
        if(hypot(params.eye[0]-f.p[0],params.eye[2]-f.p[2])>f.reach||farOutside(planes,f.lo,f.hi))continue;
        begin();use(params);use.only({portalOpen:0});f.draw();end();
      }
    }
  };
}
function houseSpiders(gl,program){
  const use=program(spiderVS,batFS),mesh=new Stream(),saved=batch;
  batch=mesh;aside(9352,spiderMesh);batch=saved;
  mesh.upload(gl);
  const data=new Float32Array(spiderRuns.length*12),buf=gl.createBuffer();
  gl.bindVertexArray(mesh.vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  for(const i of [4,5,6]){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,(i-4)*16);
    gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(null);
  const patches=spiderRuns.map(run=>{
    const center=run[0],pad=run[3]+.069;
    return {run,lo:center.map(v=>v-pad),hi:center.map(v=>v+pad),pose:null};
  });
  return (params,planes)=>{
    let count=0;
    for(const patch of patches){
      if(params.farBare>.5&&patch.run===tableSpiderRun)continue;
      const [center,,normal]=patch.run;
      const dx=params.eye[0]-center[0],dy=params.eye[1]-center[1],dz=params.eye[2]-center[2];
      if(dx*normal[0]+dy*normal[1]+dz*normal[2]<0||dx*dx+dy*dy+dz*dz>64)continue;
      if(farOutside(planes,patch.lo,patch.hi))continue;
      patch.pose=spiderPose(patch.run,params.clock,patch.pose);
      const {p,right,forward,size,phase,pace}=patch.pose;
      const i=12*count++;
      data.set(p,i);data[i+3]=size;
      data.set(right,i+4);data[i+7]=phase;
      data.set(forward,i+8);data[i+11]=pace;
    }
    if(!count)return;
    use(params);gl.bindVertexArray(mesh.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,12*count);
    mesh.drawInstances(gl,count);
  };
}
