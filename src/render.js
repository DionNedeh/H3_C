'use strict';
// Keep geometry construction separate from GPU upload. The offline
// geometry and route checks build exactly the same meshes and colliders.
function buildWorld(){
  cabin();forest();creepers();understory();aside(70117,interior);aside(31337,watcherFigure);
  aside(52361,cairns);birds();aside(61879,fogPresence);aside(77003,reflectionSpire);
  aside(40433,floorNails);aside(40501,mugVapor);aside(40613,seamRift);
  aside(74119,cabinTokens);
  aside(1897,victorianCabin);
  aside(86213,loftMourner);
  aside(86217,spiderSilk);
  aside(farSeed('far side'),farBuild);
}
// Uniforms persist on the linked program. Matrices and light lists can
// change in place, so keep a value snapshot rather than an array reference.
function uniformChanged(entry,value){
  const old=entry.last;
  if(typeof value==='number'||typeof value==='boolean'){
    if(Object.is(old,value))return false;
    entry.last=value;
  }else if(!old||old.length!==value.length){
    entry.last=new Float64Array(value);
  }else{
    let i=0;
    while(i<old.length&&Object.is(old[i],value[i]))i++;
    if(i===old.length)return false;
    old.set(value);
  }
  return true;
}
// The part of the screen that flat polygons cover seen through vp, as [u0, v0, u1, v1]
// from 0 to 1, or null when none of them shows. Cut surfaces at the near
// plane. A doorway admits light even when the viewer is closer than
// that, so clip its opening just in front of the eye instead.
// Every frame asks this of each puddle, so it keeps its corners in plain numbers.
function screenCover(vp,polys,opening=false){
  let u0=1,v0=1,u1=0,v1=0;
  for(let k=0;k<polys.length;k++){
    const poly=polys[k],n=poly.length;
    if(!n)continue;
    let p=poly[0];
    let ax=vp[0]*p[0]+vp[4]*p[1]+vp[8]*p[2]+vp[12],ay=vp[1]*p[0]+vp[5]*p[1]+vp[9]*p[2]+vp[13];
    let az=vp[2]*p[0]+vp[6]*p[1]+vp[10]*p[2]+vp[14],aw=vp[3]*p[0]+vp[7]*p[1]+vp[11]*p[2]+vp[15];
    const fx=ax,fy=ay,fz=az,fw=aw;
    // Each corner a with the edge from it to the next corner, b.
    for(let i=1;i<=n;i++){
      let bx=fx,by=fy,bz=fz,bw=fw;
      if(i<n){
        p=poly[i];
        bx=vp[0]*p[0]+vp[4]*p[1]+vp[8]*p[2]+vp[12];by=vp[1]*p[0]+vp[5]*p[1]+vp[9]*p[2]+vp[13];
        bz=vp[2]*p[0]+vp[6]*p[1]+vp[10]*p[2]+vp[14];bw=vp[3]*p[0]+vp[7]*p[1]+vp[11]*p[2]+vp[15];
      }
      const da=opening?aw-.000001:az+aw,db=opening?bw-.000001:bz+bw;
      if(da>=0){
        const u=(ax/aw+1)/2,v=(ay/aw+1)/2;
        u0=min(u0,u);v0=min(v0,v);u1=max(u1,u);v1=max(v1,v);
      }
      if((da>=0)!==(db>=0)){
        const w=aw+(bw-aw)*da/(da-db);
        const u=((ax+(bx-ax)*da/(da-db))/w+1)/2,v=((ay+(by-ay)*da/(da-db))/w+1)/2;
        u0=min(u0,u);v0=min(v0,v);u1=max(u1,u);v1=max(v1,v);
      }
      ax=bx;ay=by;az=bz;aw=bw;
    }
  }
  u0=max(u0,0);v0=max(v0,0);u1=min(u1,1);v1=min(v1,1);
  return u0<u1&&v0<v1?[u0,v0,u1,v1]:null;
}
// Two puddles outside opposite edges can span the whole screen if
// combined first. Discard only cells entirely beyond one view plane,
// keeping a few millimetres of clearance around the water.
function puddleProjector(cells){
  const quads=cells.map(([x0,x1,z0,z1])=>[[x0,0,z0],[x1,0,z0],[x1,0,z1],[x0,0,z1]]);
  const visible=[];
  return (vp,planes)=>{
    visible.length=0;
    for(const quad of quads){
      const a=quad[0],b=quad[2];
      if(!farBoxOutside(planes,a[0]-.003,-.003,a[2]-.003,b[0]+.003,.003,b[2]+.003))visible.push(quad);
    }
    return screenCover(vp,visible);
  };
}
// The shader programs of one context. Compiling and linking carry on in the background
// from the moment a program is asked for, several at a time where the browser has
// KHR_parallel_shader_compile, and nothing waits for one before it is first used. So the
// scenery is built while the opening view's shaders compile, and the far side's, the
// largest of all, hold nothing up: nothing draws with them until the barred door opens.
// Asking again for the same two sources gives the same program.
function programMaker(gl){
  const parallel=gl.getExtension('KHR_parallel_shader_compile');
  const tex2=gl.TEXTURE_2D,arr=gl.TEXTURE_2D_ARRAY;
  const made=new Map(),linking=[];
  const vertexShaders=new Map(),fragmentShaders=new Map(),textureUnits=new Map();
  // The current program and texture bindings belong to the context. In particular,
  // two samplers on the same unit may bind different targets without replacing each other.
  let currentProgram=null,activeUnit=0;
  const bound2D=[],boundArray=[];
  function selectUnit(unit){
    if(activeUnit!==unit){gl.activeTexture(gl.TEXTURE0+unit);activeUnit=unit}
  }
  function bindTexture(target,texture,unit=activeUnit){
    const bound=target===arr?boundArray:bound2D;
    if(bound[unit]===texture)return;
    selectUnit(unit);
    gl.bindTexture(target,texture);bound[unit]=texture;
  }
  function shader(type,text){
    // Depth, colour and post passes often share a complete shader stage.
    const cache=type===gl.VERTEX_SHADER?vertexShaders:fragmentShaders;
    if(cache.has(text))return cache.get(text);
    const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);
    cache.set(text,s);
    return s;
  }
  function program(v,f){
    let sameVertex=made.get(v);
    if(!sameVertex)made.set(v,sameVertex=new Map());
    if(sameVertex.has(f))return sameVertex.get(f);
    const prog=gl.createProgram(),parts=[shader(gl.VERTEX_SHADER,v),shader(gl.FRAGMENT_SHADER,f)];
    for(const s of parts)gl.attachShader(prog,s);
    gl.linkProgram(prog);
    const names=Object.create(null),entries=[],samplers=[];
    let settled=false;
    // Waits for the link if it is still running, then learns the program's uniforms. The
    // compilers' own messages are read only when the link has failed. False, with nothing
    // learned, while the context is lost.
    function settle(){
      if(settled)return true;
      if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){
        if(gl.isContextLost())return false;
        for(const s of parts)if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
        throw Error(gl.getProgramInfoLog(prog));
      }
      for(const s of parts)gl.detachShader(prog,s);
      const count=gl.getProgramParameter(prog,gl.ACTIVE_UNIFORMS);
      for(let i=0;i<count;i++){
        const u=gl.getActiveUniform(prog,i);
        const loc=gl.getUniformLocation(prog,u.name),type=u.type;
        const entry={name:u.name,loc,type,unit:-1,last:undefined};
        if(type===gl.SAMPLER_2D||type===gl.SAMPLER_2D_ARRAY||type===gl.SAMPLER_2D_SHADOW){
          // The same named input keeps its binding across programs. WebGL 2
          // guarantees 32 combined units, enough for all the scene's inputs.
          if(!textureUnits.has(u.name))textureUnits.set(u.name,textureUnits.size);
          entry.unit=textureUnits.get(u.name);
          samplers.push(entry);
        }
        names[u.name]=entry;entries.push(entry);
      }
      // A future program adding more names can still number its own samplers locally.
      if(textureUnits.size>32)samplers.forEach((s,i)=>{s.unit=i});
      return settled=true;
    }
    // Each sampler is given its unit the first time the program is in use.
    let unitsSet=false;
    function set(entry,val){
      const {loc,type,unit}=entry;
      if(unit>=0){
        bindTexture(type===gl.SAMPLER_2D_ARRAY?arr:tex2,val,unit);
        return;
      }
      if(!uniformChanged(entry,val))return;
      switch(type){
        case gl.INT:gl.uniform1i(loc,val);break;
        case gl.INT_VEC2:gl.uniform2iv(loc,val);break;
        case gl.FLOAT:gl.uniform1f(loc,val);break;
        case gl.FLOAT_VEC2:gl.uniform2fv(loc,val);break;
        case gl.FLOAT_VEC3:gl.uniform3fv(loc,val);break;
        case gl.FLOAT_VEC4:gl.uniform4fv(loc,val);break;
        case gl.FLOAT_MAT3:gl.uniformMatrix3fv(loc,false,val);break;
        case gl.FLOAT_MAT4:gl.uniformMatrix4fv(loc,false,val);break;
        default:throw Error('Unknown uniform '+entry.name);
      }
    }
    const use=values=>{
      if(!settle())return;
      if(currentProgram!==prog){gl.useProgram(prog);currentProgram=prog}
      if(!unitsSet){
        for(const s of samplers)gl.uniform1i(s.loc,s.unit);
        unitsSet=true;
      }
      for(const entry of entries){
        const val=values[entry.name];
        if(val===undefined)throw Error('Missing '+entry.name);
        set(entry,val);
      }
    };
    // Changes only the plain values given, on the program already in use: each moving part
    // is placed this way, one after another.
    use.only=values=>{for(const name in values)if(names[name])set(names[name],values[name])};
    sameVertex.set(f,use);
    linking.push({prog,settle,used:()=>settled});
    return use;
  }
  // Takes up every program whose link has finished, in the order they were asked for and
  // without waiting for the others, and returns how many are still linking. With wait set
  // it waits for them all; so it does where the browser cannot say whether a link has
  // finished without waiting for it.
  program.settle=(wait=false)=>{
    for(let i=0;i<linking.length;){
      const p=linking[i];
      if((wait||!parallel||p.used()||gl.getProgramParameter(p.prog,parallel.COMPLETION_STATUS_KHR))&&p.settle())linking.splice(i,1);
      else i++;
    }
    if(!linking.length){
      for(const cache of [vertexShaders,fragmentShaders]){
        for(const s of cache.values())gl.deleteShader(s);
        cache.clear();
      }
    }
    return linking.length;
  };
  program.parallel=!!parallel;
  // Operations such as generateMipmap need the unit active even when the
  // input is already bound. Use its own slot once the sampler has linked.
  program.bindTexture=(target,texture,name)=>{
    const unit=textureUnits.get(name);
    if(unit<32)selectUnit(unit);
    bindTexture(target,texture);
  };
  // The two atlas builders bind raw textures during startup, without selecting a unit.
  program.forgetTextures=()=>{bound2D.length=boundArray.length=0};
  return program;
}
// exact is set for a still: every program is waited for before anything is drawn.
function renderer(canvas,exact=false){
  // Depth testing happens in offscreen targets. The canvas only receives
  // the resolved image and particles, which sample the scene depth themselves.
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  if(!gl)throw Error('This scene needs WebGL 2. Please enable graphics acceleration in your browser.');
  const hdrFloat=!!gl.getExtension('EXT_color_buffer_float');
  const hdr=hdrFloat||!!gl.getExtension('EXT_color_buffer_half_float');
  const fmt=hdr?gl.RGBA16F:gl.RGBA8;
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');
  const tex2=gl.TEXTURE_2D,arr=gl.TEXTURE_2D_ARRAY,fb=gl.FRAMEBUFFER;
  const drawSome=rangeDrawer(gl);
  const program=programMaker(gl);
  const useFrontOpaque=program(meshVS,frontOpaqueFS),useFrontCutout=program(meshVS,frontCutoutFS);
  const usePrePure=program(meshVS,prepassPureFS),usePreMirrorY=program(meshVS,prepassMirrorYFS),usePreMirrorZ=program(meshVS,prepassMirrorZFS);
  const usePreAlpha=program(meshVS,prepassAlphaFS),usePreClip=program(meshVS,prepassClipFS);
  const useDepth=program(meshVS,depthFS),useSky=program(skyVS,skyFS);
  const useHalfDepth=program(quadVS,buildHalfDepthFS(hdrFloat));
  const useAoOnly=program(quadVS,buildAoOnlyFS(hdrFloat)),useVolOnly=program(quadVS,buildVolOnlyFS(hdrFloat));
  const useAoVolBlur=program(quadVS,buildAoVolBlurFS(hdrFloat));
  const useFinish=program(finishVS,buildFinishFS(hdrFloat)),useDisplay=program(quadVS,displayFS);
  const useSurface=program(quadVS,surfaceFS),useNormalBake=program(quadVS,normalBakeFS),useFbmBake=program(quadVS,fbmBakeFS);
  const useRain=program(rainVS,rainFS),useDust=program(dustVS,dustFS);
  const useGlass=program(meshVS,glassFS),usePresence=program(meshVS,presenceFS);
  const drawQuad=()=>gl.drawArrays(gl.TRIANGLES,0,3);
  // The particle shaders give vertices 3 and 4 the same corners as 0 and 2.
  // Indexing those corners lets the GPU reuse their expensive vertex results.
  const particleVAO=gl.createVertexArray(),particleIndices=gl.createBuffer();
  gl.bindVertexArray(particleVAO);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,particleIndices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array([0,1,2,0,2,5]),gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const drawParticles=count=>gl.drawElementsInstanced(gl.TRIANGLES,6,gl.UNSIGNED_BYTE,0,count);
  // No framebuffer is complete while the context is lost. That is an interruption the page
  // already reports and recovers from by itself, not an error in a target.
  function validate(){
    const state=gl.checkFramebufferStatus(fb);
    if(state!==gl.FRAMEBUFFER_COMPLETE&&!gl.isContextLost())throw Error('Framebuffer error '+state);
  }
  function texture(target,filter,wrap=gl.CLAMP_TO_EDGE){
    const t=gl.createTexture();
    program.bindTexture(target,t);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?gl.NEAREST:gl.LINEAR);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,wrap);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,wrap);
    return t;
  }
  function target(w,h,shadow=false,mips=false,sharedDepth=null){
    let buffer=gl.createFramebuffer(),color=null;
    gl.bindFramebuffer(fb,buffer);
    let depth=sharedDepth;
    if(!depth){
      depth=texture(tex2,shadow?gl.LINEAR:gl.NEAREST);
      gl.texStorage2D(tex2,1,gl.DEPTH_COMPONENT24,w,h);
    }
    gl.framebufferTexture2D(fb,gl.DEPTH_ATTACHMENT,tex2,depth,0);
    if(shadow){
      gl.texParameteri(tex2,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(tex2,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
      gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    }else{
      color=texture(tex2,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
      // Bloom's widest tap is LOD 6.12, interpolated between levels 6 and 7.
      const levels=mips?min(8,1+floor(Math.log2(max(w,h)))):1;
      gl.texStorage2D(tex2,levels,fmt,w,h);
      if(mips)gl.texParameteri(tex2,gl.TEXTURE_MAX_LEVEL,levels-1);
      gl.framebufferTexture2D(fb,gl.COLOR_ATTACHMENT0,tex2,color,0);
    }
    validate();
    return {buffer,w,h,depth,color,dispose(){
      if(!sharedDepth)gl.deleteTexture(depth);
      if(color)gl.deleteTexture(color);
      gl.deleteFramebuffer(buffer);
    }};
  }
  function colorTarget(w,h,internalFmt,filter){
    const buffer=gl.createFramebuffer();
    gl.bindFramebuffer(fb,buffer);
    const color=texture(tex2,filter);
    gl.texStorage2D(tex2,1,internalFmt,w,h);
    gl.framebufferTexture2D(fb,gl.COLOR_ATTACHMENT0,tex2,color,0);
    validate();
    return {buffer,w,h,color,dispose(){gl.deleteTexture(color);gl.deleteFramebuffer(buffer)}};
  }
  // The viewport belongs to the context. Consecutive passes often change
  // their framebuffer while keeping exactly the same viewport.
  let vx,vy,vw,vh;
  function viewport(x,y,w,h){
    if(x===vx&&y===vy&&w===vw&&h===vh)return;
    gl.viewport(x,y,w,h);
    vx=x;vy=y;vw=w;vh=h;
  }
  function bind(buf){
    gl.bindFramebuffer(fb,buf?buf.buffer:null);
    viewport(0,0,buf?buf.w:canvas.width,buf?buf.h:canvas.height);
  }
  const randomMap=texture(tex2,gl.LINEAR,gl.REPEAT);
  const array=new Uint8Array(256*256*4);
  for(let i=0;i<array.length;i++)array[i]=floor(rnd(0,256));
  gl.texImage2D(tex2,0,gl.RGBA8,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,array);
  const maxAniso=ext?min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):0;
  // Bake seamless 512x512 mipmapped FBM lookup texture once at startup.
  const fbmMap=texture(tex2,gl.LINEAR_MIPMAP_LINEAR,gl.REPEAT);
  gl.texStorage2D(tex2,10,gl.RGBA8,512,512);
  const bakeFB=gl.createFramebuffer();
  gl.bindFramebuffer(fb,bakeFB);viewport(0,0,512,512);
  gl.framebufferTexture2D(fb,gl.COLOR_ATTACHMENT0,tex2,fbmMap,0);
  validate();useFbmBake({randomMap});drawQuad();
  program.bindTexture(tex2,fbmMap);gl.generateMipmap(tex2);
  if(maxAniso)gl.texParameterf(tex2,ext.TEXTURE_MAX_ANISOTROPY_EXT,maxAniso);
  const leaves=foliageMaps(gl),props=propAtlas(gl);
  program.forgetTextures();
  // Bake each surface relief layer and immediately pack its 3x3 Sobel normal derivatives into .g and .a.
  const relief=texture(arr,gl.LINEAR_MIPMAP_LINEAR,gl.REPEAT);
  gl.texStorage3D(arr,11,gl.RGBA8,1024,1024,4);
  const rawLayer=texture(tex2,gl.NEAREST,gl.REPEAT);
  gl.texStorage2D(tex2,1,gl.RGBA8,1024,1024);
  const rawFB=gl.createFramebuffer();
  gl.bindFramebuffer(fb,rawFB);
  gl.framebufferTexture2D(fb,gl.COLOR_ATTACHMENT0,tex2,rawLayer,0);
  validate();
  viewport(0,0,1024,1024);
  for(let layer=0;layer<4;layer++){
    gl.bindFramebuffer(fb,rawFB);
    useSurface({randomMap,layer});drawQuad();
    gl.bindFramebuffer(fb,bakeFB);
    gl.framebufferTextureLayer(fb,gl.COLOR_ATTACHMENT0,relief,0,layer);
    validate();useNormalBake({rawLayer});drawQuad();
  }
  gl.deleteTexture(rawLayer);gl.deleteFramebuffer(rawFB);gl.deleteFramebuffer(bakeFB);
  program.bindTexture(arr,relief);gl.generateMipmap(arr);
  if(maxAniso)gl.texParameterf(arr,ext.TEXTURE_MAX_ANISOTROPY_EXT,maxAniso);
  const moon=norm([-.618,.313,-.807]);
  const center=[0,3,-1.6];
  const lightVP=product(ortho(19,17,.5,92),view(at(center,moon,48),center));
  const porchVP=product(perspective(2.498,1,.107,12),view(lamp,at(lamp,[0,-1,.56],1)));
  const shadowSize=min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const lunar=target(shadowSize,shadowSize,true);
  const porch=target(1536,1536,true);
  buildWorld();
  const eyes=wallEyes(gl,program),bats=batFlock(gl,program),spiders=houseSpiders(gl,program),fires=hearthFire(gl,program);
  const corpseLights=processionRenderer(gl,program);
  // Where the puddles actually expose the water plane at y = 0 (tight 4 mm margin, 1 m cells).
  const puddles=puddleProjector(terrain.below(.004,1,[-12,13,-5,19]));
  // Cut the still streams into visible runs, using the ground's existing 4 m squares.
  terrain.partition(4);
  // Tighter bounds for the furnished rooms and trail undergrowth.
  // With a WebGL call per range, keep the larger spans and longer
  // joins. Multi-draw can afford smaller spans and gaps of five spans.
  const frontCap=drawSome.multi?128:256;
  solid.chunk(2,swayReach,.08,frontCap);
  plants.chunk(2.5,swayReach,.08,frontCap);
  woods.chunk(5,swayReach,.08,frontCap);
  const frontGap=max(drawSome.maxGap,5*frontCap*3);
  for(let group of [terrain,solid,plants,woods,pond,glass])group.upload(gl);
  // The front's moving parts; the far side keeps its own.
  const moving=Object.values(actors).filter(a=>a.region===0),ident=turnAbout([0,0,0],0),casting=moving.filter(a=>a.castShadow);
  const opaque=moving.filter(a=>!a.translucent),veils=moving.filter(a=>a.translucent);
  for(const a of moving)a.upload(gl);
  const farSide=farRenderer(gl,{program,target,texture,useDepth,leaves,drawSome,shadowSize,bind});
  Stream.releaseScratch();
  // Moving parts cast their shadows where they stood at load (the door at rest), unless
  // the director has given one a shadowModel: the rocker and the stool, once turned.
  const loadModel=new Map(casting.map(a=>[a,a.model]));
  const castAt=a=>a.shadowModel||loadModel.get(a);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  const room=target(1536,1024,true);
  // Cull casters from the light's view, independently of the player's.
  // Each cube face sees only a fraction of the cabin. Use the pose that
  // actually casts the shadow, including the door at rest.
  function cast(vp,outdoors=false){
    const planes=farFrustum(vp);
    useDepth({leaves,vp,clock:0,region:0,uModel:ident});
    drawSome(solid,solid.visiblePass(planes)[0]);
    if(outdoors)for(const s of [terrain,plants,woods])drawSome(s,s.visiblePass(planes)[0]);
    for(const a of casting){
      const uModel=castAt(a);
      if(!a.visible(planes,uModel))continue;
      useDepth.only({uModel});a.stream.draw(gl);
    }
  }
  // Each bake turns the depth test on itself: a frame ends with it off, and with it off
  // nothing is written to the depth buffer, so a map baked again later would come out empty.
  function bake(buf,vp){
    bind(buf);gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    cast(vp,buf===lunar);
  }
  // The table lamp's shadows: one 512 tile for each face of a cube round the flame,
  // matching lampVisibility in the scene shader.
  function bakeRoom(){
    gl.bindFramebuffer(fb,room.buffer);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
    [X,mul(X,-1),Y,mul(Y,-1),Z,mul(Z,-1)].forEach((w,face)=>{
      const up=abs(w[1])>.5?Z:Y,u=norm(cross(up,w)),v=cross(w,u),L=tableLamp;
      const A=(roomFar+roomNear)/(roomFar-roomNear),B=-2*roomFar*roomNear/(roomFar-roomNear);
      const rows=[mul(u,1/roomTan),mul(v,1/roomTan),mul(w,A),w],shift=[0,0,B,0];
      const vp=new Float32Array(16);
      rows.forEach((r,i)=>{vp[i]=r[0];vp[4+i]=r[1];vp[8+i]=r[2];vp[12+i]=shift[i]-dot(r,L)});
      viewport(face%3*512,floor(face/3)*512,512,512);
      cast(vp);
    });
  }
  const bakers={lunar:()=>bake(lunar,lightVP),porch:()=>bake(porch,porchVP),room:bakeRoom};
  const baked={};
  for(const [k,f] of Object.entries(bakers)){f();baked[k]=0}
  const base={uModel:ident,moon,bulb:lamp,relief,randomMap,fbmMap,leaves,props,lunarShadow:lunar.depth,porchShadow:porch.depth,roomShadow:room.depth,barCenter,lightVP,porchVP};
  const flip=[1,0,0,0,0,-1,0,0,0,0,1,0,0,0,0,1];
  // Reflection in the plane of the back-wall mirror.
  const back=[1,0,0,0,0,1,0,0,0,0,-1,0,0,0,2*mirrorZ,1];
  function halton(i,b){
    let value=0,f=1;
    for(;i>0;i=floor(i/b)){f/=b;value+=f*(i%b)}
    return value;
  }
  // Each pass asks an actor separately whether it shows: main (0), puddles (1), room mirror (2).
  const shows=(a,r)=>r===0?a.drawInMain:r===1?a.drawInMirror:a.drawInRoomMirror;
  const placed=(a,r)=>r===2&&a.roomModel||a.model;
  // The room mirror's glass (interior.js) and the barred doorway opening.
  const glassOfMirror=[[[-.29,-.39],[.29,-.39],[.29,.39],[-.29,.39]].map(([x,y])=>[mirrorAt[0]+x,mirrorAt[1]+y,mirrorZ])];
  const doorQuad=[[[PORTAL.x0,PORTAL.y0,PORTAL.z],[PORTAL.x1,PORTAL.y0,PORTAL.z],[PORTAL.x1,PORTAL.y1,PORTAL.z],[PORTAL.x0,PORTAL.y1,PORTAL.z]]];
  // The matrix that stretches the part [u0, v0, u1, v1] of the screen over the whole of it:
  // farFrustum of it times a view gives the planes that bound only that part.
  function narrow([u0,v0,u1,v1]){
    const sx=1/(u1-u0),sy=1/(v1-v0);
    return [sx,0,0,0, 0,sy,0,0, 0,0,1,0, sx*(1-u0-u1),sy*(1-v0-v1),0,1];
  }
  // Where the browser cannot say whether a link has finished without waiting for it, wait
  // for every program now, as loading always has, rather than at a first use in the middle
  // of play. Elsewhere the opening view waits only for what it draws with, and the rest
  // are taken up as they finish, a few times a second, from the first frame on.
  // A still waits for them all as well. A frame drawn while the graphics driver is still
  // compiling can come out one level different in a few of its pixels, and a still has to
  // come out the same every time.
  if(exact||!program.parallel)program.settle(true);
  let warming=false;
  function warm(){if(!gl.isContextLost()&&program.settle())setTimeout(warm,150)}
  let main,mirror,prev,next,halfDepth,aoVol,aoVolBlur,previous,sample=0;
  // scene is what the dread director sets each frame: the figure's place, its breath on the
  // glass, the ring it leaves and how the rain is falling.
  function draw(cam,clock,w,h,frozen=false,reset=false,scene,present=true){
    if(!warming){warming=true;setTimeout(warm,0)}
    if(!main||w!==main.w||h!==main.h){
      if(main){mirror.dispose();main.dispose();prev.dispose();next.dispose();halfDepth.dispose();aoVol.dispose();aoVolBlur.dispose()}
      canvas.width=w;canvas.height=h;
      main=target(w,h,false,true);
      // A reflection uses the same resolution and finishes before the main
      // view clears depth. Only its colour must survive that clear.
      mirror=target(w,h,false,false,main.depth);
      prev=colorTarget(w,h,fmt,gl.LINEAR);next=colorTarget(w,h,fmt,gl.LINEAR);
      const hw=max(1,floor(w/2)),hh=max(1,floor(h/2));
      halfDepth=colorTarget(hw,hh,hdrFloat?gl.R32F:gl.RGBA8,gl.NEAREST);
      aoVol=colorTarget(hw,hh,fmt,gl.LINEAR);
      aoVolBlur=colorTarget(hw,hh,fmt,gl.LINEAR);
      reset=true;
    }
    const aspect=w/h;
    let eye=cam.eye;
    const forward=norm(sub(cam.focus,eye)),right=norm(cross(forward,Y)),up=cross(right,forward),f=Math.tan(cam.fov*.5);
    if(reset)sample=0;
    // Which side of the barred door the viewer is on, and whether the open doorway faces
    // them. The far side's longer views need the far plane moved out to 700 m.
    const side=far.region;
    // At the exact crossing (including Float32 rounding), the shader
    // needs a nonzero eye-to-plane distance to see through the door.
    if(far.door>0&&abs(eye[2]-PORTAL.z)<.00001&&eye[0]>=PORTAL.x0&&eye[0]<=PORTAL.x1)
      eye=[eye[0],eye[1],PORTAL.z+(side?-.00001:.00001)];
    const portalOpen=far.door>0&&(side===0?eye[2]>PORTAL.z:eye[2]<PORTAL.z)?1:0;
    const near=side===1?.08:.055,farPlane=side===1||portalOpen?700:135;
    const proj=perspective(cam.fov,aspect,near,farPlane),j=sample%32+1;
    proj[8]=(2*halton(j,2)-1)/w;proj[9]=(2*halton(j,3)-1)/h;
    if(frozen&&exact){
      // The still photograph is focused on the facade. Pausing in
      // play uses the pixel jitter alone, keeping a close subject in
      // focus even on the far side, hundreds of metres from the house.
      const focus=max(2,hypot(eye[0],eye[2])-.66);
      const r=.022*sqrt(halton(j,5))*min(focus/8,1),theta=j*2.39996323;
      const sx=r*cos(theta),sy=r*sin(theta);
      eye=at(at(eye,right,sx),up,sy);
      proj[8]-=sx/(focus*f*aspect);proj[9]-=sy/(focus*f);
    }
    const vp=product(proj,view(eye,add(eye,forward)));
    const rays=[...mul(right,f*aspect),...mul(up,f),...at(at(forward,right,proj[8]*f*aspect),up,proj[9]*f)];
    const fire=.976+.029*sin(clock*5.16)+.017*sin(clock*21.83)+.027*noise(4.5,clock*11.3);
    const hearth=.82+.1*sin(clock*1.3)+.06*sin(clock*3.7+1)+.05*noise(2.1,clock*2.3);
    // One reflection target serves both mirrors: the puddles outside, or the room's
    // mirror while the viewer is in the room.
    const inside=side===0&&inRoom(eye[0],eye[2]);
    const farWater=side===1&&far.waterLevel!==null;
    const vpFrustum=farFrustum(vp);
    const portalActive=portalOpen&&!farOutside(vpFrustum,[PORTAL.x0-.05,PORTAL.y0-.05,PORTAL.z-.09],[PORTAL.x1+.05,PORTAL.y1+.05,PORTAL.z+.09])?1:0;
    const frontShows=side===0||portalActive,showFar=side===1||portalActive;
    // Compute the full Black Mere frustum before choosing the lights and
    // rooms shared by the main view and the reflection.
    let farMirror=null;
    if(farWater){
      const L=far.waterLevel,box=far.waterBox;
      const waterPoly=box?[[[box[0],L,box[2]],[box[1],L,box[2]],[box[1],L,box[3]],[box[0],L,box[3]]]]:null;
      const seen=waterPoly?screenCover(vp,waterPoly):[0,0,1,1];
      if(seen){
        const flipL=[1,0,0,0,0,-1,0,0,0,0,1,0,0,2*L,0,1],rvp=product(vp,flipL);
        const mx=.013+2/mirror.w,my=.013+2/mirror.h;
        const part=[max(0,seen[0]-mx),max(0,seen[1]-my),min(1,seen[2]+mx),min(1,seen[3]+my)];
        const planes=[...farFrustum(product(narrow(part),rvp)),...(box?farThroughWater(eye,box,L):[])];
        farMirror={L,rvp,planes,part,mx,my};
      }
    }
    const portalPlanes=portalActive?vpFrustum.concat(farThroughDoor(eye)):null;
    const mainFarPlanes=side===1?vpFrustum:portalPlanes;
    // Use the new shadow matrix on the same frame as the new map. Avoid
    // collecting any lights or rooms for a completely hidden far side.
    if(showFar)farSide.follow(eye,forward,side);
    const farValues=showFar?farSide.uniforms(eye,forward,mainFarPlanes,farMirror&&farMirror.planes):farSide.unlit;
    // Put the fixed fields first. This gives the engine a stable shape to copy
    // when preparing the mirror and the view beyond the doorway.
    const all={vp,eye,clock,fire,hearth,rays,pixel:[1/w,1/h],reflected:0,
      mirrorMap:mirror.color,mirrorMode:inside?2:1,mirrorLevel:0,region:0,side,portalOpen:portalActive,
      depthK:[near*farPlane,farPlane,farPlane-near],
      eyes:scene.eyes,guide:1-far.door,eclipse:scene.eclipse,
      breath:scene.breath,ring:scene.ring,
      rainClock:clock-scene.rainLag,stormFlow:scene.stormFlow,dustClock:clock-scene.dustLag,lampDim:scene.lampDim,coldPulse:scene.coldPulse,
      dread:scene.dread,seamA:scene.seamA,seamB:scene.seamB,presence:scene.presence,vapor:scene.vapor,glimpse:scene.glimpse,
      ...base,...farValues,...driveLights};
    // Phase 8 (far-director.js): the far side's director adds its own, and puts the table
    // lamp out while the room shows empty.
    Object.assign(all,farDirectorUniforms(all.lampDim));
    // A shadow map is drawn again when the director has moved something it holds.
    for(const k in bakers)if(scene.bake[k]!==baked[k]){bakers[k]();baked[k]=scene.bake[k]}
    function world(buf,params,show){
      bind(buf);gl.enable(gl.DEPTH_TEST);
      if(show.scissor){gl.enable(gl.SCISSOR_TEST);gl.scissor(...show.scissor)}
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const r=params.reflected,bothSides=!!(show.front&&show.far);
      if(r===2)poseMourner(clock);
      const onScreen=a=>shows(a,r)&&a.visible(show.frontPlanes,placed(a,r));
      const visibleActors=show.front?opaque.filter(onScreen):[];
      const clipFront=!!(params.portalOpen||params.farBare>.5);
      const mirrorSplit=show.front&&r>0&&!clipFront;
      const mAxis=r===1?1:2,mMin=r===1?.002:-5.53;
      const runs=(stream,eye,gap=frontGap)=>show.front&&stream?
        stream.visiblePass(show.frontPlanes,mirrorSplit?mAxis:-1,mMin,eye,gap):[[],[],[]];
      const [solidColour,solidPreSafe,solidPreCross]=runs(solid,params.eye);
      const [terrColour,terrSafe,terrCross]=runs(r===1?null:terrain,null,drawSome.maxGap);
      const [plantsColour,plantsSafe,plantsCross]=runs(plants);
      const [woodsColour,woodsSafe,woodsCross]=runs(woods);
      const farPlan=show.far&&farSide.plan(params,show.planes);
      const drawFront=(depthOnly)=>{
        if(!show.front)return;
        const cullMode=r?gl.FRONT:gl.BACK;
        if(depthOnly){
          if(mirrorSplit){
            if(solidPreSafe.length||terrSafe.length||r===2){
              usePrePure(params);
              if(solidPreSafe.length)drawSome(solid,solidPreSafe);
              if(terrSafe.length||r===2){
                gl.enable(gl.CULL_FACE);gl.cullFace(cullMode);
                if(terrSafe.length)drawSome(terrain,terrSafe);
                if(r===2)pond.draw(gl);
                gl.disable(gl.CULL_FACE);
              }
            }
            const mProg=r===1?usePreMirrorY:usePreMirrorZ;
            mProg(params);
            if(solidPreCross.length)drawSome(solid,solidPreCross);
            if(terrCross.length){gl.enable(gl.CULL_FACE);gl.cullFace(cullMode);drawSome(terrain,terrCross);gl.disable(gl.CULL_FACE)}
            for(const a of visibleActors){mProg.only({uModel:placed(a,r)});a.stream.draw(gl)}
            if(plantsSafe.length||woodsSafe.length){
              usePreAlpha(params);
              if(plantsSafe.length)drawSome(plants,plantsSafe);
              if(woodsSafe.length)drawSome(woods,woodsSafe);
            }
            if(plantsCross.length||woodsCross.length){
              usePreClip(params);
              if(plantsCross.length)drawSome(plants,plantsCross);
              if(woodsCross.length)drawSome(woods,woodsCross);
            }
          }else{
            const opaqueProg=clipFront?usePreClip:usePrePure;
            opaqueProg(params);
            if(solidPreSafe.length)drawSome(solid,solidPreSafe);
            if(terrSafe.length||r!==1){
              gl.enable(gl.CULL_FACE);gl.cullFace(cullMode);
              if(terrSafe.length)drawSome(terrain,terrSafe);
              if(r!==1)pond.draw(gl);
              gl.disable(gl.CULL_FACE);
            }
            for(const a of visibleActors){opaqueProg.only({uModel:placed(a,r)});a.stream.draw(gl)}
            if(plantsSafe.length||woodsSafe.length){
              const cutProg=clipFront?usePreClip:usePreAlpha;
              cutProg(params);
              if(plantsSafe.length)drawSome(plants,plantsSafe);
              if(woodsSafe.length)drawSome(woods,woodsSafe);
            }
          }
        }else{
          const opaqueProg=bothSides?useFrontCutout:useFrontOpaque;
          opaqueProg(params);
          drawSome(solid,solidColour);
          if(terrColour.length||r!==1){
            gl.enable(gl.CULL_FACE);gl.cullFace(cullMode);
            drawSome(terrain,terrColour);
            if(r!==1)pond.draw(gl);
            gl.disable(gl.CULL_FACE);
          }
          for(const a of visibleActors){opaqueProg.only({uModel:placed(a,r)});a.stream.draw(gl)}
          if(plantsColour.length||woodsColour.length){
            useFrontCutout(params);
            drawSome(plants,plantsColour);
            drawSome(woods,woodsColour);
          }
        }
      };
      gl.colorMask(false,false,false,false);
      drawFront(true);
      if(farPlan)farSide.drawOpaque(params,farPlan,true,bothSides);
      gl.colorMask(true,true,true,true);gl.depthMask(false);gl.depthFunc(gl.EQUAL);
      drawFront(false);
      if(farPlan)farSide.drawOpaque(params,farPlan,false,bothSides);
      gl.depthFunc(gl.LEQUAL);
      gl.bindVertexArray(null);useSky(params);drawQuad();
      if(!r){
        gl.depthMask(true);bats(params,vpFrustum,portalPlanes);gl.depthMask(false);
      }
      if(show.front&&r!==1){
        // From the far side the open door still shows the fire, but no spider is near enough.
        if(params.side===0){gl.depthMask(true);spiders(params,show.frontPlanes);gl.depthMask(false)}
        if(params.side===0||params.portalOpen>.5)fires.front(params,show.frontPlanes);
      }
      if(farPlan&&!r&&params.side===1)fires.far(params,show.planes);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      if(show.front)eyes(params);
      if(farPlan&&params.side===0)farSide.drawGlass(useGlass,farPlan,show.planes);
      if(show.front){
        // Opaque pixels store how much light scatters in front of them.
        // This keeps the exact moving silhouette, even in the puddles,
        // without another render target or a second version of the body.
        gl.blendFuncSeparate(gl.DST_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        useGlass(params);glass.draw(gl);
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        for(const a of veils)if(onScreen(a)){usePresence(params);usePresence.only({uModel:placed(a,r)});a.stream.draw(gl)}
      }
      if(farPlan&&params.side===1)farSide.drawGlass(useGlass,farPlan,show.planes);
      if(!r&&params.side===1)corpseLights(params);
      gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);
      // The scene reads only the reflection's colour. Its next pass clears depth.
      if(r)gl.invalidateFramebuffer(fb,[gl.DEPTH_ATTACHMENT]);
    }
    // Keep the rectangle's reflection planes for selecting lights and
    // rooms above, even if the water itself is wholly out of frame.
    if(farMirror&&(!far.waterInView||far.waterInView(vpFrustum))){
      const {L,rvp,mx,my}=farMirror;
      let {planes,part}=farMirror;
      // Both rectangles leave room for the full ripple and blur
      // (at most .0105 in UV), plus two texels for filtering.
      const area=far.waterCover&&far.waterCover(vp);
      if(area){
        const rect=[max(part[0],area[0]-mx),max(part[1],area[1]-my),min(part[2],area[2]+mx),min(part[3],area[3]+my)];
        if(rect[2]>rect[0]&&rect[3]>rect[1]){
          part=rect;
          planes=[...farFrustum(product(narrow(rect),rvp)),...planes.slice(6)];
        }
      }
      const x0=floor(part[0]*mirror.w),y0=floor(part[1]*mirror.h);
      const scissor=[x0,y0,Math.ceil(part[2]*mirror.w)-x0,Math.ceil(part[3]*mirror.h)-y0];
      all.mirrorMode=3;all.mirrorLevel=L;
      world(mirror,{...all,reflected:1,vp:rvp,eye:[eye[0],2*L-eye[1],eye[2]],mirrorLevel:L,portalOpen:0,mirrorMap:randomMap,mirrorMode:0},
        {front:false,far:true,planes,scissor});
    }else if(farWater){
      all.mirrorMode=0;
    }else if(side===0){
      const seen=inside?screenCover(vp,glassOfMirror):puddles(vp,vpFrustum);
      if(seen){
        const reflection=inside?{reflected:2,vp:product(vp,back),eye:[eye[0],eye[1],2*mirrorZ-eye[2]]}
          :{reflected:1,vp:product(vp,flip),eye:[eye[0],-eye[1],eye[2]]};
        const mx=(inside?0:.0328)+2/mirror.w,my=(inside?0:.0839)+2/mirror.h;
        const part=[max(0,seen[0]-mx),max(0,seen[1]-my),min(1,seen[2]+mx),min(1,seen[3]+my)];
        const x0=floor(part[0]*mirror.w),y0=floor(part[1]*mirror.h);
        const scissor=[x0,y0,Math.ceil(part[2]*mirror.w)-x0,Math.ceil(part[3]*mirror.h)-y0];
        const frontPlanes=[...farFrustum(product(narrow(part),reflection.vp)),inside?[0,0,1,5.53]:[0,1,0,-.002]];
        world(mirror,{...all,...reflection,portalOpen:0,mirrorMap:randomMap,mirrorMode:0},{front:true,far:false,frontPlanes,scissor});
      }else all.mirrorMode=0;
    }else all.mirrorMode=0;
    const frontPlanes=side===0?vpFrustum:portalPlanes;
    world(main,all,{front:frontShows,far:showFar,planes:mainFarPlanes,frontPlanes});
    bind(halfDepth);gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    program.bindTexture(tex2,main.color,'frame');gl.generateMipmap(tex2);
    // Centre, depth and projected scale of the porch lantern.
    // The halo radius is a fraction of the height in both axes.
    let lampScreen=[0,0,0,0];
    if(side===0){
      const lw=vp[3]*lamp[0]+vp[7]*lamp[1]+vp[11]*lamp[2]+vp[15];
      if(lw>0){
        const lx=.5+.5*(vp[0]*lamp[0]+vp[4]*lamp[1]+vp[8]*lamp[2]+vp[12])/lw;
        const ly=.5+.5*(vp[1]*lamp[0]+vp[5]*lamp[1]+vp[9]*lamp[2]+vp[13])/lw;
        if(lx>-.35/aspect&&lx<1+.35/aspect&&ly>-.35&&ly<1.35)lampScreen=[lx,ly,lw,.5/(f*lw)];
      }
    }
    // The scene passes are finished. Extend this frame's values in place.
    const postParams=Object.assign(all,{depthMap:main.depth,halfDepth:halfDepth.color,aoVol:aoVol.color,aoVolBlur:aoVolBlur.color,
      halfPixel:[1/halfDepth.w,1/halfDepth.h],halfMax:[halfDepth.w-1,halfDepth.h-1],lampScreen});
    useHalfDepth(postParams);drawQuad();
    bind(aoVol);
    // AO writes every pixel, including zero RGB outside the doorway where
    // the following volumetric pass can be scissored away.
    useAoOnly(postParams);drawQuad();
    if(side===0||portalActive){
      // Across the doorways, change the source of the warm mist
      // gradually. A binary switch here tints the whole image at once.
      postParams.roomMist=abs(eye[0])<3.28?smooth(-5.81,-5.33,eye[2])*(1-smooth(-.36,.28,eye[2])):0;
      gl.colorMask(true,true,true,false);
      if(side===1&&portalActive){
        const dc=screenCover(vp,doorQuad,true);
        if(dc){
          const padX=4/aoVol.w,padY=4/aoVol.h;
          const x0=floor(max(0,dc[0]-padX)*aoVol.w),y0=floor(max(0,dc[1]-padY)*aoVol.h);
          const x1=Math.ceil(min(1,dc[2]+padX)*aoVol.w),y1=Math.ceil(min(1,dc[3]+padY)*aoVol.h);
          gl.enable(gl.SCISSOR_TEST);gl.scissor(x0,y0,x1-x0,y1-y0);
          useVolOnly(postParams);drawQuad();
          gl.disable(gl.SCISSOR_TEST);
        }
      }else{
        useVolOnly(postParams);drawQuad();
      }
      gl.colorMask(true,true,true,true);
    }
    bind(aoVolBlur);useAoVolBlur(postParams);drawQuad();
    bind(next);
    let settle=sample===0?0:frozen?-sample/(sample+1):min(.795,sample/(sample+1));
    // The last passes read their values from the same set, each taking only its own.
    postParams.frame=main.color;postParams.history=prev.color;postParams.previous=previous||vp;postParams.settle=settle;
    useFinish(postParams);drawQuad();
    [prev,next]=[next,prev];previous=vp;sample++;
    // Stills accumulate into history. Only the last sample's display and
    // additive particles reach the canvas, and neither feeds the next sample.
    if(!present)return;
    bind(null);useDisplay({resolved:prev.color,scar:scene.scar});drawQuad();
    if(side===0){
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
      gl.bindVertexArray(particleVAO);
      useRain(postParams);drawParticles(rainCount(vp,eye,postParams.rainClock));
      if(hypot(eye[0],eye[2]+2.94)<8){useDust(postParams);drawParticles(650)}
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    }
  }
  return draw;
}
