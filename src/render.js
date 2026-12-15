'use strict';
function renderer(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  if(!gl)throw Error('This scene needs WebGL 2. Please enable graphics acceleration in your browser.');
  const hdr=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float');
  const fmt=hdr?gl.RGBA16F:gl.RGBA8;
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');
  const tex2=gl.TEXTURE_2D,arr=gl.TEXTURE_2D_ARRAY,fb=gl.FRAMEBUFFER;
  function shader(type,text){
    let s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(v,f){
    const prog=gl.createProgram();
    for(const s of [shader(gl.VERTEX_SHADER,v),shader(gl.FRAGMENT_SHADER,f)]){
      gl.attachShader(prog,s);gl.deleteShader(s);
    }
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
    const names={};
    for(let i=0;i<gl.getProgramParameter(prog,gl.ACTIVE_UNIFORMS);i++){
      const u=gl.getActiveUniform(prog,i);
      names[u.name]=[gl.getUniformLocation(prog,u.name),u.type];
    }
    // Sets one plain value; false for a texture, which takes a slot.
    function set(loc,type,val){
      switch(type){
        case gl.INT:gl.uniform1i(loc,val);break;
        case gl.INT_VEC2:gl.uniform2iv(loc,val);break;
        case gl.FLOAT:gl.uniform1f(loc,val);break;
        case gl.FLOAT_VEC2:gl.uniform2fv(loc,val);break;
        case gl.FLOAT_VEC3:gl.uniform3fv(loc,val);break;
        case gl.FLOAT_VEC4:gl.uniform4fv(loc,val);break;
        case gl.FLOAT_MAT3:gl.uniformMatrix3fv(loc,false,val);break;
        case gl.FLOAT_MAT4:gl.uniformMatrix4fv(loc,false,val);break;
        default:return false;
      }
      return true;
    }
    const use=values=>{
      gl.useProgram(prog);
      let slot=0;
      for(const [name,[loc,type]] of Object.entries(names)){
        const val=values[name];
        if(val===undefined)throw Error('Missing '+name);
        if(!set(loc,type,val)){
          gl.activeTexture(gl.TEXTURE0+slot);
          gl.bindTexture(type===gl.SAMPLER_2D_ARRAY?arr:tex2,val);
          gl.uniform1i(loc,slot++);
        }
      }
    };
    // Changes only the plain values given, on the program already in use: the far side's
    // terrain tiles each move the grid this way.
    use.only=values=>{for(const name in values)if(names[name])set(...names[name],values[name])};
    return use;
  }
  const useScene=program(meshVS,sceneFS),useDepth=program(meshVS,depthFS),useSky=program(quadVS,skyFS);
  const useFinish=program(quadVS,finishFS),useSurface=program(quadVS,surfaceFS);
  const useDisplay=program(quadVS,displayFS);
  const useRain=program(rainVS,rainFS),useDust=program(dustVS,dustFS);
  const useGlass=program(meshVS,glassFS),usePresence=program(meshVS,presenceFS);
  const drawQuad=()=>{gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)};
  function validate(){
    const state=gl.checkFramebufferStatus(fb);
    if(state!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer error '+state);
  }
  function texture(target,filter,wrap=gl.CLAMP_TO_EDGE){
    const t=gl.createTexture();
    gl.bindTexture(target,t);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?gl.NEAREST:gl.LINEAR);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,wrap);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,wrap);
    return t;
  }
  function target(w,h,shadow=false,mips=false,resolve=false){
    let buffer=gl.createFramebuffer(),color=null;
    gl.bindFramebuffer(fb,buffer);
    let depth=null;
    if(!resolve){
      depth=texture(tex2,shadow?gl.LINEAR:gl.NEAREST);
      gl.texStorage2D(tex2,1,gl.DEPTH_COMPONENT24,w,h);
      gl.framebufferTexture2D(fb,gl.DEPTH_ATTACHMENT,tex2,depth,0);
    }
    if(shadow){
      gl.texParameteri(tex2,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(tex2,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
      gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    }else{
      color=texture(tex2,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
      gl.texStorage2D(tex2,mips?1+floor(Math.log2(max(w,h))):1,fmt,w,h);
      gl.framebufferTexture2D(fb,gl.COLOR_ATTACHMENT0,tex2,color,0);
    }
    validate();
    return {buffer,w,h,depth,color,dispose(){
      gl.deleteTexture(depth);if(color)gl.deleteTexture(color);gl.deleteFramebuffer(buffer);
    }};
  }
  function bind(buf){
    gl.bindFramebuffer(fb,buf?buf.buffer:null);
    gl.viewport(0,0,buf?buf.w:canvas.width,buf?buf.h:canvas.height);
  }
  const randomMap=texture(tex2,gl.LINEAR,gl.REPEAT);
  const array=new Uint8Array(256*256*4);
  for(let i=0;i<array.length;i++)array[i]=floor(rnd(0,256));
  gl.texImage2D(tex2,0,gl.RGBA8,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,array);
  const leaves=foliageMaps(gl),props=propAtlas(gl);
  const relief=texture(arr,gl.LINEAR_MIPMAP_LINEAR,gl.REPEAT);
  gl.texStorage3D(arr,11,gl.RGBA8,1024,1024,4);
  const surfaces=gl.createFramebuffer();
  gl.bindFramebuffer(fb,surfaces);gl.viewport(0,0,1024,1024);
  for(let layer=0;layer<4;layer++){
    gl.framebufferTextureLayer(fb,gl.COLOR_ATTACHMENT0,relief,0,layer);
    validate();useSurface({randomMap,layer});drawQuad();
  }
  gl.deleteFramebuffer(surfaces);gl.bindTexture(arr,relief);gl.generateMipmap(arr);
  if(ext)gl.texParameterf(arr,ext.TEXTURE_MAX_ANISOTROPY_EXT,min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const moon=norm([-.618,.313,-.807]);
  const center=[0,3,-1.6];
  const lightVP=product(ortho(19,17,.5,92),view(at(center,moon,48),center));
  const porchVP=product(perspective(2.498,1,.107,12),view(lamp,at(lamp,[0,-1,.56],1)));
  const lunar=target(min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)),min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)),true);
  const porch=target(1536,1536,true);
  cabin();forest();creepers();understory();aside(70117,interior);aside(31337,watcherFigure);
  // Phase 4's additions, each from its own seed: the cairns join the solid scene.
  aside(52361,cairns);birds();aside(61879,fogPresence);aside(77003,reflectionSpire);
  // The last of the plan, also each from its own seed: nail heads in the floor, the steam
  // off the mug and the seam in the side clearing.
  aside(40433,floorNails);aside(40501,mugVapor);aside(40613,seamRift);
  // Everything behind the barred door (far.js), each area from a seed of its own.
  aside(farSeed('far side'),farBuild);
  for(let group of [terrain,solid,plants,woods,pond,glass])group.upload(gl);
  // The front's moving parts; the far side keeps its own.
  const moving=Object.values(actors).filter(a=>a.region===0),ident=turnAbout([0,0,0],0),casting=moving.filter(a=>a.castShadow);
  const opaque=moving.filter(a=>!a.translucent),veils=moving.filter(a=>a.translucent);
  for(const a of moving)a.stream.upload(gl);
  const farSide=farRenderer(gl,{program,target,texture,useDepth,leaves});
  // Moving parts cast their shadows where they stood at load (the door at rest), unless
  // the director has given one a shadowModel: the rocker and the stool, once turned.
  const loadModel=new Map(casting.map(a=>[a,a.model]));
  const castAt=a=>a.shadowModel||loadModel.get(a);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  const room=target(1536,1024,true);
  // Each bake turns the depth test on itself: a frame ends with it off, and with it off
  // nothing is written to the depth buffer, so a map baked again later would come out empty.
  function bake(buf,vp){
    bind(buf);gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    useDepth({leaves,vp,clock:0,region:0,uModel:ident});
    solid.draw(gl);
    if(buf===lunar){terrain.draw(gl);plants.draw(gl);woods.draw(gl)}
    for(const a of casting){useDepth({leaves,vp,clock:0,region:0,uModel:castAt(a)});a.stream.draw(gl)}
  }
  // The table lamp's shadows: one 512 tile for each face of a cube round the flame,
  // matching lampVisibility in the scene shader.
  function bakeRoom(){
    bind(room);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
    [X,mul(X,-1),Y,mul(Y,-1),Z,mul(Z,-1)].forEach((w,face)=>{
      const up=abs(w[1])>.5?Z:Y,u=norm(cross(up,w)),v=cross(w,u),L=tableLamp;
      const A=(roomFar+roomNear)/(roomFar-roomNear),B=-2*roomFar*roomNear/(roomFar-roomNear);
      const rows=[mul(u,1/roomTan),mul(v,1/roomTan),mul(w,A),w],shift=[0,0,B,0];
      const vp=new Float32Array(16);
      rows.forEach((r,i)=>{vp[i]=r[0];vp[4+i]=r[1];vp[8+i]=r[2];vp[12+i]=shift[i]-dot(r,L)});
      gl.viewport(face%3*512,floor(face/3)*512,512,512);
      useDepth({leaves,vp,clock:0,region:0,uModel:ident});solid.draw(gl);
      for(const a of casting){useDepth({leaves,vp,clock:0,region:0,uModel:castAt(a)});a.stream.draw(gl)}
    });
  }
  const bakers={lunar:()=>bake(lunar,lightVP),porch:()=>bake(porch,porchVP),room:bakeRoom};
  const baked={};
  for(const [k,f] of Object.entries(bakers)){f();baked[k]=0}
  const base={uModel:ident,moon,bulb:lamp,relief,randomMap,leaves,props,lunarShadow:lunar.depth,porchShadow:porch.depth,roomShadow:room.depth,lightVP,porchVP};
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
  let main,mirror,prev,next,previous,sample=0;
  // scene is what the dread director sets each frame: the figure's place, its breath on the
  // glass, the ring it leaves and how the rain is falling.
  function draw(cam,clock,w,h,frozen=false,reset=false,scene){
    if(!main||w!==main.w||h!==main.h){
      if(main){main.dispose();mirror.dispose();prev.dispose();next.dispose()}
      canvas.width=w;canvas.height=h;
      main=target(w,h,false,true);
      mirror=target(max(2,floor(w*.515)),max(2,floor(h*.515)));
      prev=target(w,h,false,false,true);next=target(w,h,false,false,true);
      reset=true;
    }
    const aspect=w/h;
    let eye=cam.eye;
    const forward=norm(sub(cam.focus,eye)),right=norm(cross(forward,Y)),up=cross(right,forward),f=Math.tan(cam.fov*.5);
    if(reset)sample=0;
    // Which side of the barred door the viewer is on, and whether the open doorway faces
    // them. The far side's longer views need the far plane moved out to 700 m.
    const side=far.region,portalOpen=far.door>0&&(side===0?eye[2]>PORTAL.z:eye[2]<PORTAL.z)?1:0;
    const showFar=side===1||portalOpen===1,showFront=side===0||portalOpen===1;
    const near=side===1?.08:.055,farPlane=showFar?700:135;
    const proj=perspective(cam.fov,aspect,near,farPlane),j=sample%32+1;
    proj[8]=(2*halton(j,2)-1)/w;proj[9]=(2*halton(j,3)-1)/h;
    if(frozen){
      // Distributed aperture samples keep the facade sharp in still photographs.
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
    const all={...base,...farSide.uniforms(eye,porch.depth),vp,eye,clock,fire,hearth,rays,pixel:[1/w,1/h],reflected:0,
      mirrorMap:mirror.color,mirrorMode:farWater?3:inside?2:1,mirrorLevel:0,region:0,side,portalOpen,
      depthK:showFar?[near*farPlane,farPlane,farPlane-near]:[7.425,135,134.945],depthScale:showFar?.0074*135/farPlane:.0074,
      figure:scene.figure,figureHead:scene.figureHead,figureOn:scene.figureOn,breath:scene.breath,ring:scene.ring,
      rainClock:clock-scene.rainLag,stormFlow:scene.stormFlow,dustClock:clock-scene.dustLag,lampDim:scene.lampDim,coldPulse:scene.coldPulse,
      dread:scene.dread,seamA:scene.seamA,seamB:scene.seamB,presence:scene.presence,vapor:scene.vapor,glimpse:scene.glimpse};
    // Phase 8 (far-director.js): the far side's director adds its own, and puts the table
    // lamp out while the room shows empty.
    Object.assign(all,farDirectorUniforms(all.lampDim));
    // A shadow map is drawn again when the director has moved something it holds.
    for(const k in bakers)if(scene.bake[k]!==baked[k]){bakers[k]();baked[k]=scene.bake[k]}
    // show says which sides to draw: the front, the far side, and the planes that limit the
    // far side to what can be seen (from the front, only what shows through the doorway).
    function world(buf,params,show){
      bind(buf);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);useSky(params);drawQuad();gl.enable(gl.DEPTH_TEST);
      const r=params.reflected;
      if(show.front){
        useScene(params);
        solid.draw(gl);
        if(params.reflected!==1)terrain.draw(gl);
        plants.draw(gl);woods.draw(gl);
        if(params.reflected!==1)pond.draw(gl);
        for(const a of opaque)if(shows(a,r)){useScene({...params,uModel:placed(a,r)});a.stream.draw(gl)}
      }
      if(show.far)farSide.drawOpaque(useScene,params,show.planes);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      if(show.far&&params.side===0)farSide.drawGlass(useGlass,params,show.planes);
      if(show.front){
        useGlass(params);glass.draw(gl);
        for(const a of veils)if(shows(a,r)){usePresence({...params,uModel:placed(a,r)});a.stream.draw(gl)}
      }
      if(show.far&&params.side===1)farSide.drawGlass(useGlass,params,show.planes);
      gl.depthMask(true);gl.disable(gl.BLEND);
    }
    if(showFar)farSide.follow(eye,forward,side);
    if(farWater){
      // The far side's still water, flipped about its surface.
      const L=far.waterLevel,flipL=[1,0,0,0,0,-1,0,0,0,0,1,0,0,2*L,0,1],rvp=product(vp,flipL);
      world(mirror,{...all,reflected:1,vp:rvp,eye:[eye[0],2*L-eye[1],eye[2]],mirrorLevel:L,portalOpen:0,mirrorMap:randomMap,mirrorMode:0},
        {front:false,far:true,planes:[...farFrustum(rvp),...(far.waterBox?farThroughWater(eye,far.waterBox,L):[])]});
    }else if(side===0){
      const reflection=inside?{reflected:2,vp:product(vp,back),eye:[eye[0],eye[1],2*mirrorZ-eye[2]]}
        :{reflected:1,vp:product(vp,flip),eye:[eye[0],-eye[1],eye[2]]};
      world(mirror,{...all,...reflection,portalOpen:0,mirrorMap:randomMap,mirrorMode:0},{front:true,far:false});
    }
    const planes=showFar?[...farFrustum(vp),...(side===0?farThroughDoor(eye):[])]:null;
    // From the far side the front shows only through the doorway (lighting.js enter()), so
    // it is left out while the doorway lies wholly outside the view.
    const frontShows=side===0||showFront&&!farOutside(farFrustum(vp),[PORTAL.x0-.05,PORTAL.y0-.05,PORTAL.z-.05],[PORTAL.x1+.05,PORTAL.y1+.05,PORTAL.z+.05]);
    world(main,all,{front:frontShows,far:showFar,planes});
    bind(null);gl.disable(gl.DEPTH_TEST);
    gl.bindTexture(tex2,main.color);gl.generateMipmap(tex2);
    bind(next);
    let settle=sample===0?0:frozen?-sample/(sample+1):min(.795,sample/(sample+1));
    useFinish({...all,frame:main.color,depthMap:main.depth,history:prev.color,previous:previous||vp,settle});drawQuad();
    bind(null);useDisplay({resolved:next.color});drawQuad();
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    if(side===0){
      useRain({...all,depthMap:main.depth});
      gl.drawArraysInstanced(gl.TRIANGLES,0,6,36400);
    }
    if(side===0&&hypot(eye[0],eye[2]+2.94)<8){
      useDust({...all,depthMap:main.depth});
      gl.drawArraysInstanced(gl.TRIANGLES,0,6,650);
    }
    gl.disable(gl.BLEND);
    [prev,next]=[next,prev];previous=vp;sample++;
  }
  return draw;
}
