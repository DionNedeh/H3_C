import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,Script} from 'node:vm';
import {build} from '../src/assemble.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8').replaceAll('\r\n','\n');
const page=read('index.html');
assert.equal(page,build().page.replaceAll('\r\n','\n'),'Rebuild index.html with node src/assemble.mjs');
const scripts=[...page.matchAll(/<script>([^]*?)<\/script>/g)].map(m=>m[1]);
new Script(scripts.join('\n')); // All classic scripts share one global lexical scope.

// No WebGL or world generation. Check the geometry that gets reused across all sites.
function check(){
  const paint=[.25,.2,.12];
  function mesh(make,triangles){
    batch=new Stream();make();
    assert.equal(batch.count,triangles*3);
    const data=batch.merged();
    assert(data.every(Number.isFinite));
    const vec=i=>data.slice(i,i+3);
    for(let i=0;i<data.length;i+=36){
      const n=cross(sub(vec(i+12),vec(i)),sub(vec(i+24),vec(i)));
      assert(hypot(...n)>1e-8,'Collapsed triangle '+i/36);
      assert(dot(n,vec(i+3))>0,'Inverted face '+i/36);
    }
    return data;
  }
  mesh(()=>lump([0,0,0],[1,1,1],paint,ROCK,8,4,0),48);
  mesh(()=>lathe([0,0,0],[[0,0],[1,0],[1,1],[0,1]],8,paint,BRASS),32);
  mesh(()=>tube(X,Y,.2,0,paint,IRON,8,true),16);
  const log=mesh(()=>tube(X,Y,.2,.1,paint,BARK,8,true),32);
  assert.equal(log.filter((v,i)=>i%12===11&&v===END_GRAIN).length,48);
  mesh(()=>box(0,0,0,1,1,1,paint),12);

  // A hidden end has no effect on the UV seed or the other faces.
  {
    const start=seed;
    const whole=mesh(()=>box(0,0,0,1,2,3,paint),12),after=seed;
    seed=start;
    const joined=mesh(()=>box(0,0,0,1,2,3,paint,WOOD,JOINT.v1|JOINT.w0),8);
    assert.equal(seed,after);
    let j=0;
    for(let i=0;i<whole.length;i+=12)if(whole[i+4]!==1&&whole[i+5]!==-1){
      assert.deepEqual(joined.slice(j,j+12),whole.slice(i,i+12));
      j+=12;
    }
    assert.equal(j,joined.length);
    const rail=mesh(()=>beam([0,0,0],[1,.03,.1],.06,.025,paint,WOOD,Y,0,JOINT.ends),8);
    assert(!rail.some((v,i)=>i%12===11&&v===END_GRAIN));
  }

  // The first brass strip on each half of the arch ends just
  // above the springing. Both undersides should face the sill.
  {
    const saved=batch,ends=new Set(),o=spireOpenings(0,23.4).find(o=>o.door&&o.y0===0);
    try{
      batch={vertex(p,n,u,v,c,m){
        if(m!==BRASS||p[1]<o.ys||p[1]>o.ys+.05||abs(n[1])<.95)return;
        assert(n[1]<0,'Inside-out brass return on the Spire arch');
        ends.add(Math.sign(p[0]-farSpire.x));
      }};
      aside(4219,()=>spireOpening(o,0,23.4));
    }finally{batch=saved}
    assert(ends.has(-1)&&ends.has(1));
  }

  // A broken plate can lie either way round in its local axes.
  // Its narrow faces must look out over the water.
  for(const v of [Z,mul(Z,-1)]){
    const p=[[1,0],[0,1],[-1,0],[0,-1]];
    const a=mesh(()=>farMereFloe([0,0,0],p,X,v,Y,.07,paint,paint),20);
    for(let i=0;i<a.length;i+=12)if(abs(a[i+4])<.8)
      assert(a[i]*a[i+3]+a[i+2]*a[i+5]>0,'Floe rim faces inward');
  }

  // The short run ends at x=1 on z=1. The longer run next
  // to it needs the same corner, including its ice colour.
  {
    const corner=(x,z)=>[[x,0,z],Y,x===1?X:Z];
    const a=mesh(()=>farMereSheet(0,4,0,2,1,(x,z)=>x+z-.5,corner,ICE,{longest:4}),8);
    for(let i=0;i<a.length;i+=36)for(let k=0;k<3;k++){
      const p=i+k*12,q=i+(k+1)%3*12;
      if(a[p+2]===1&&a[q+2]===1)assert((a[p]-1)*(a[q]-1)>=0,'Unsplit ice edge');
      if(a[p]===1&&a[p+2]===1)assert.deepEqual([...a.subarray(p+8,p+11)],X,'Ice tint at shared corner');
    }
  }

  // Both sides of a pointed gable must terminate in the same plane
  // without overlapping the opposite slope. Try a rotated wall too.
  for(const along of [X,dir(.74)]){
    const ends=[];
    for(const side of [-1,1]){
      const a=mesh(()=>plumbBeam(Y,mul(along,side*.67),.15,.09,paint),12);
      const ridge=new Set();
      for(let i=0;i<a.length;i+=12){
        const p=a.slice(i,i+3),d=dot(along,p);
        assert(d*side>=-1e-6,'Gable crosses ridge');
        if(abs(d)<1e-6)ridge.add(p.join());
      }
      assert.equal(ridge.size,4);
      ends.push(ridge);
    }
    assert.deepEqual(ends[0],ends[1]);
  }
  // The UV seam on worn turned stone must split neither the
  // silhouette nor the shading normal, including the fluted portion.
  {
    const profile=[[.5,0],[.52,.4,.08],[.49,.65]];
    const a=mesh(()=>weatheredTurn([2,3,-5],profile,24,paint,ROCK,{wear:.021,lobes:6}),96);
    const start=new Set(),end=new Set();
    for(let i=0;i<a.length;i+=12){
      const u=a[i+6];
      if(!u||abs(u-TAU*.52)<1e-6)(u?end:start).add(a.slice(i,i+6).join());
    }
    assert.equal(start.size,profile.length);
    assert.deepEqual(start,end);
  }
  // Adjacent lengths of the rail share a complete ring at the turn,
  // including its normals and the UV seam. Keep the old texture seed.
  {
    const path=[[0,0,0],[1,0,0],[1,1,.2]],initial=seed;
    const a=mesh(()=>farMoulding(path,.02,paint,IRON,6),24);
    const first=new Set(),second=new Set();
    for(let i=0;i<a.length;i+=12)
      (i<a.length/2?first:second).add(a.slice(i,i+8).join());
    assert.equal([...first].filter(p=>second.has(p)).length,7);
    const after=seed;
    seed=initial;
    mesh(()=>wire(path,.02,paint,IRON,6),24);
    assert.equal(seed,after);
  }

  // The leaflets of a folded fern must meet the rendered rib, including
  // halfway between its joints, where the curved growth line is furthest away.
  {
    const saved=batch;
    let bases=0;
    try{
      batch={vertex([x,y,z],n,u,v){
        if(abs(z)>1e-6)return;
        const t=v/.7,a=floor(t*4)/4,b=a+.25;
        const lift=q=>q*(1.2-.72*q);
        assert(abs(y-mix(lift(a),lift(b),4*(t-a)))<1e-6,'Detached fern leaflet');
        bases++;
      }};
      aside(17,()=>frond([0,0,0],0,1,1.2,.72,[1,1,1],15,true));
    }finally{batch=saved}
    assert(bases>=30);
  }

  // Builders pass slopes of two numbers as well as directions of three.
  for(const v of [[3,4],[3,4,0],[-2,3,6],[0,0,1e-3]]){
    const n=norm(v),l=Math.hypot(...v);
    assert.equal(n.length,3);
    n.forEach((c,i)=>assert(abs(c-(v[i]??0)/l)<1e-12));
  }
  assert.equal(hypot(2,3,6),7);

  // The placement of a copy is written out by hand: turn, then the two leans, then scale.
  {
    const kit={places:[]},about=(a,i,j)=>[0,1,2].map(r=>[0,1,2].map(c=>
      r===c?(r===i||r===j?cos(a):1):r===i&&c===j?-sin(a):r===j&&c===i?sin(a):0));
    const times=(a,b)=>a.map(row=>[0,1,2].map(c=>row[0]*b[0][c]+row[1]*b[1][c]+row[2]*b[2][c]));
    for(const [turn,x,z] of [[0,0,0],[1.3,.4,-.25],[-2.7,-.6,.35]]){
      farPlace(kit,5,-7,{y:2,turn,lean:[x,z],scale:[2,3,.5]});
      const {rows}=kit.places.at(-1),m=times(about(turn,0,2),times(about(z,1,2),about(x,0,1)));
      for(let r=0;r<3;r++){
        for(let c=0;c<3;c++)assert(abs(rows[r*4+c]-m[r][c]*[2,3,.5][c])<1e-6,'Placement '+r+c);
        assert.equal(rows[r*4+3],[5,2,-7][r]);
      }
    }
  }
  // A row of the ground's noise is the same noise point by point.
  {
    const xs=Float64Array.from({length:240},(_,i)=>-60+i*.5);
    const row=new Float64Array(xs.length);
    for(const [scale,ox,oz,octaves] of [[.011,0,0,4],[.07,3,-8,3],[.19,0,0,2],[.0065,11,-4,4],[.013,-5,7,3]]){
      const fill=farFbmRows(xs,scale,ox,oz,octaves);
      for(const z of [-400,-31.5,-31,12,12.5,112,-300,-31.5])
        fill(row,z).forEach((v,i)=>assert.equal(v,farFbm(xs[i]*scale+ox,z*scale+oz,octaves)));
    }
  }
  // Tiles take the same corners as a stream of their own would, each triangle whole.
  {
    const tiles=new FarTiles(32),plain=new Stream();
    for(const s of [tiles,plain]){
      batch=s;
      aside(4471,()=>{for(const [x,z] of [[0,0],[31.9,5],[-.1,-32.1]])lump([x,1,z],[.8,.6,.7],paint,ROCK,7,4)});
      // Alone in its cell, with the farthest corner first and the nearest last.
      for(const p of [[80,9,81],[72,3,70],[70,1,69]])s.vertex(p,Y,0,0,paint,ROCK);
    }
    const triples=a=>Array.from({length:a.length/36},(_,i)=>a.slice(i*36,i*36+36).join()).sort();
    const held=[...tiles.cells.values()].flatMap(c=>triples(c.stream.merged()));
    assert(tiles.cells.size>2);
    assert.deepEqual(held.sort(),triples(plain.merged()));
    for(const {stream,lo,hi} of tiles.cells.values()){
      assert.equal(stream.cullable,stream.count>3); // Only closed shapes may lose their backs.
      const a=stream.merged();
      for(let i=0;i<a.length;i+=12)for(let k=0;k<3;k++)assert(a[i+k]>=lo[k]-1e-5&&a[i+k]<=hi[k]+1e-5);
    }
  }

  // A float rounds both faces of this boundary to 32. Keep the cell
  // choice and bounds in metres, even after returning to a prior cell.
  {
    const t=new FarTiles(32),left=32-1e-8;
    const addFace=(x,id,m)=>{
      for(const p of [[x,0,1],[x,1,1],[x,0,2]])t.vertex(p,X,id,0,paint,m);
    };
    addFace(left,0,ROCK);addFace(left,1,FIR);addFace(32,2,ROCK);addFace(left,3,ROCK);
    assert.equal(t.cells.size,2);
    const [a,b]=t.cells.values();
    assert.equal(a.hi[0],left);assert.equal(b.lo[0],32);
    assert.equal(a.stream.cutout,true);assert.equal(b.stream.cutout,false);
    assert.deepEqual(Array.from(a.stream.merged().filter((_,i)=>i%36===6)),[0,1,3]);
  }
  // Just one corner carries snow. Keep the visible triangle in its
  // original winding with each depth attached to the right corner.
  {
    const points=[[[0,0,0],[1,0,0]],[[0,0,1],[1,0,1]]],depth=[[0,1],[0,0]];
    for(const make of [
      ()=>villageSheet(points,depth,{paint:(i,j)=>[paint,SNOW,depth[i][j]]}),
      ()=>rvSheet(points,Y,()=>paint,SNOW,(i,j)=>[depth[i][j],0])
    ]){
      const a=mesh(make,1);
      assert.deepEqual([0,12,24].map(i=>[a[i],a[i+2],a[i+6]]),[[0,0,0],[1,1,0],[1,0,1]]);
    }
  }

  // Shallow metalwork is sensitive to inverted vertex normals at the
  // rim. Check all three corners, both faces and the pole fans of each
  // turned shape. Work away from the origin to include float rounding.
  for(const [r,k,bands] of [
    [[.167,.167,.043],12,6],[[.113,.113,.028],12,6],[[.064,.07,.016],10,6],
    [[.167,.167,.043],20,6],[[.127,.127,.02],20,6],[[.113,.113,.028],20,6],[[.064,.07,.016],16,6]
  ]){
    const center=[-3.7,1.96,-5.83],triangles=2*k*(bands-1);
    const data=mesh(()=>votiveLens(center,r,paint,IRON,k,bands),triangles);
    const v=i=>data.slice(i,i+3);
    for(let i=0;i<data.length;i+=36){
      const n=cross(sub(v(i+12),v(i)),sub(v(i+24),v(i)));
      for(let j=i;j<i+36;j+=12){
        const corner=v(j+3);
        assert(abs(hypot(...corner)-1)<1e-5);
        assert(dot(n,corner)>0,'Inverted votive normal');
        assert(dot(sub(v(j),center),corner)>0,'Inward votive facet');
      }
    }
  }
  // The old three lens meshes drew 107 random values. Changing the
  // resolution must not scatter the candles or grave markers anew.
  aside(27159,()=>{
    const start=seed;
    batch=new Stream();
    votive([0,0,0],.71,paint,false,-1);
    const after=seed;
    seed=start;
    skip(2*10*2+107);
    assert.equal(after,seed);
  });

  // Both halves of the bat should reach the same span with intact
  // membranes and be light enough to instance across the roof.
  batch=new Stream();aside(6118,batMesh);
  const bat=batch.merged(),span=[0,0];
  assert(bat.length>0&&bat.length%36===0&&bat.every(Number.isFinite));
  for(let i=0;i<bat.length;i+=36){
    const p=offset=>bat.slice(i+offset,i+offset+3);
    assert(hypot(...cross(sub(p(12),p(0)),sub(p(24),p(0))))>1e-10,'Collapsed wing or ear');
    for(const j of [0,12,24]){
      const x=p(j)[0],side=x<0?0:1;
      span[side]=max(span[side],abs(x));
      assert(abs(hypot(...p(j+3))-1)<1e-5);
    }
  }
  assert.equal(span[0],span[1]);assert(span[0]>.39&&span[0]<.43);

  // Exercise both index sizes, page growth, in-place compression, partial
  // draws and instancing. Seams keep separate records at shared positions.
  for(const [count,unique] of [[1539,false],[65535,true],[65538,false],[65538,true]]){
    const buffers=[],calls=[];
    const gl={
      ARRAY_BUFFER:0,ELEMENT_ARRAY_BUFFER:1,UNSIGNED_SHORT:2,UNSIGNED_INT:4,TRIANGLES:5,
      getExtension(){return null},
      createVertexArray(){},createBuffer(){},bindVertexArray(){},bindBuffer(){},
      vertexAttribPointer(){},enableVertexAttribArray(){},
      bufferData(target,data){buffers[target]=data.slice()},
      drawElements(...args){calls.push(args.slice(1))},
      drawElementsInstanced(...args){calls.push(args.slice(1))}
    };
    const a=new Actor(),s=a.stream;
    for(let i=0;i<count;i++){
      s.vertex([i%3,i%2,-2],Z,unique?i:i%5,0,paint,i%7?IRON:WOOD);
      if(i===1019)s.merged(); // merging during construction must not lose the tail
    }
    const raw=s.merged().slice(),stride=unique&&count>65535?4:2;
    a.upload(gl);
    assert.equal(buffers[1].BYTES_PER_ELEMENT,stride);
    assert.equal(buffers[1].length,count);
    assert.equal(buffers[0].length,(unique?count:60)*12);
    for(let i=0;i<count;i++){
      const off=buffers[1][i]*12;
      for(let k=0;k<12;k++)assert.equal(buffers[0][off+k],raw[i*12+k]);
    }
    const fallback=rangeDrawer(gl);
    s.draw(gl);fallback(s,[6,12]);s.drawInstances(gl,4);
    assert.deepEqual(calls,[[count,stride,0],[12,stride,6*stride],[count,stride,0,4]]);
    // Depth runs are not necessarily sorted. The optional fast path
    // must submit precisely the same faces, even after scratch growth.
    const runs=Array.from({length:40},(_,i)=>[(39-i)*9,6]).flat();
    calls.length=0;
    fallback(s,runs);
    const batched=[];
    gl.getExtension=name=>{
      assert.equal(name,'WEBGL_multi_draw');
      return {multiDrawElementsWEBGL(mode,counts,i,type,offsets,j,n){
        assert.equal(mode,gl.TRIANGLES);
        for(let k=0;k<n;k++)batched.push([counts[i+k],type,offsets[j+k]]);
      }};
    };
    const draw=rangeDrawer(gl);
    assert(draw.multi&&!fallback.multi);
    assert(draw.maxGap<fallback.maxGap);
    draw(s,[]);draw(s,runs);draw(s,runs.slice(0,4));
    assert.deepEqual(batched,[...calls,...calls.slice(0,2)]);
    assert.equal(calls.length,40);
    const planes=farFrustum(perspective(.93,1));
    assert(a.visible(planes));
    assert(!a.visible(planes,translation([10,0,0])));
    assert(!a.visible(planes,rotation(1,PI)));
    assert(a.visible(planes,product(translation([0,0,-5]),rotation(1,PI))));
  }

  // A broad face can share a span with its other half. The allowance
  // comes from the first triangle, so a sequence of slightly wider
  // faces cannot gradually turn into a single very wide span.
  {
    const s=new Stream();
    for(const w of [4,4.05,4.10]){
      const h=w>4.08?-.1:.1;
      for(const p of [[0,h,-3],[w,h,-3],[w,1,-3]])s.vertex(p,Z,0,0,paint,ROCK);
    }
    s.chunk(2,swayReach,.08);
    assert.deepEqual([...s.cellSpan],[0,6,6,3]);
    const view=[[1,0,0,-4.07]];
    assert.deepEqual(s.visiblePass(view,1,0,null,0),[[6,3],[],[6,3]]);
    const dense=new Stream(),one=s.merged().subarray(0,36);
    for(let i=0;i<129;i++)dense.triangle(one);
    dense.chunk(2,swayReach,.08,128);
    assert.deepEqual([...dense.cellSpan],[0,384,384,3]);
  }

  // Keep a run across the first page boundary, then start another on
  // the next triangle. A shorter second mesh reuses the upload storage.
  for(const count of [520,174]){
    const s=new Stream(),raw=new Float32Array(count*36),tri=new Float64Array(36),buffers=[];
    for(let i=0;i<count;i++){
      const x=i<171?0:9;
      for(let k=0;k<3;k++)tri.set([x+(k===1?1:0),k===2?1:0,-3,...Z,i%7,0,...paint,ROCK],12*k);
      raw.set(tri,i*36);
      s.triangle(tri);
    }
    s.chunk(2);
    // Dense triangles at the second site split without changing their
    // order, and both parts must have their own accurate box.
    const right=[9,0,-3,10,1,-3];
    assert.deepEqual([...s.cellSpan],count===520?[0,513,513,768,1281,279]:[0,513,513,9]);
    assert.deepEqual([...s.cellBox],[0,0,-3,1,1,-3,...right,...(count===520?right:[])]);
    s.upload({
      createVertexArray(){},createBuffer(){},bindVertexArray(){},bindBuffer(){},
      vertexAttribPointer(){},enableVertexAttribArray(){},bufferData(target,data){buffers.push(data.slice())}
    });
    const [vertices,indices]=buffers;
    assert.equal(indices.length,count*3);
    for(let i=0;i<indices.length;i++)for(let k=0;k<12;k++)
      assert.equal(vertices[indices[i]*12+k],raw[i*12+k]);
  }

  // The cabin prefix stays put. Sort the rest by square and height,
  // preserving ties and omitting a roof face that nobody can see.
  {
    const s=new Stream(),expected=[];
    function leaf(x,y,z,id,m=FIR){
      for(const p of [[x,y,z],[x,y,z+.2],[x+.2,y,z]])s.vertex(p,Y,id,0,paint,m);
    }
    leaf(9,6,9,-1);
    for(let i=0;i<200;i++){
      const x=i%5-2,z=i%7-3,y=i%3;
      leaf(x,y,z,i);
      expected.push([i,zOrder(512+x,512+z)+(y>1?2**22:0)]);
      if(i%5===0)leaf(x,8,z,-2,SHINGLE);
    }
    layBySquares(s,1,1,3);
    const ids=Array.from(s.merged().filter((_,i)=>i%36===6));
    assert.deepEqual(ids,[-1,...expected.sort((a,b)=>a[1]-b[1]).map(q=>q[0])]);
  }
  // Terrain is already ordered by square. Build the spans in place, and
  // keep culling with the packed bounds once the construction rows are gone.
  {
    const s=new Stream(),planes=farFrustum(perspective(1,1));
    for(const x of [0,.5,9])for(const p of [[x,0,-3],[x+.1,0,-3],[x,.1,-3]])
      s.vertex(p,Z,0,0,paint,SOIL);
    const original=s.merged();
    s.partition(4);
    assert.equal(s.merged(),original);
    assert.deepEqual([...s.cellSpan],[0,6,6,3]);
    s.upload({
      createVertexArray(){},createBuffer(){},bindVertexArray(){},bindBuffer(){},
      vertexAttribPointer(){},enableVertexAttribArray(){},bufferData(){}
    });
    assert.deepEqual(s.visiblePass(planes)[0],[0,6]);
  }

  // One program's cached state cannot suppress another's upload, nor
  // miss an in-place update in a reused light list or actor transform.
  {
    const a={},b={},values=new Float32Array(48);
    assert(uniformChanged(a,values));
    assert(!uniformChanged(a,values.slice()));
    assert(uniformChanged(b,values));
    values[47]=.123;
    assert(uniformChanged(a,values));
    assert(!uniformChanged(a,values));
    assert(uniformChanged(b,values));
    const scalar={};
    assert(uniformChanged(scalar,0));
    assert(!uniformChanged(scalar,0));
    assert(uniformChanged(scalar,1));
    assert(uniformChanged(scalar,0));
  }

  // Programs link in the background. Nothing may wait for one before its
  // first use, a failure must name the shader at fault, and a browser that
  // cannot report completion must be able to wait for them all at load.
  for(const parallel of [true,false]){
    const log=[],finished=new Set(),uniforms=[{name:'map',type:8},{name:'gain',type:11},{name:'shade',type:10}];
    let made=0,compiled=0,lost=false;
    const gl={
      VERTEX_SHADER:1,FRAGMENT_SHADER:2,LINK_STATUS:3,COMPILE_STATUS:4,ACTIVE_UNIFORMS:5,
      TEXTURE_2D:6,TEXTURE_2D_ARRAY:7,SAMPLER_2D:8,SAMPLER_2D_ARRAY:9,SAMPLER_2D_SHADOW:10,FLOAT:11,TEXTURE0:100,
      getExtension:name=>name==='KHR_parallel_shader_compile'&&parallel?{COMPLETION_STATUS_KHR:99}:null,
      createShader:type=>({type}),shaderSource(s,text){s.text=text},compileShader(){compiled++},deleteShader(){},
      detachShader(){},
      createProgram:()=>({id:made++,shaders:[]}),attachShader(p,s){p.shaders.push(s)},linkProgram(p){log.push('link '+p.id)},
      getProgramParameter(p,what){
        if(what===99)return finished.has(p.id);
        if(what===gl.ACTIVE_UNIFORMS)return uniforms.length;
        log.push('wait '+p.id);
        return !lost&&p.shaders.every(s=>!s.text.includes('bad'));
      },
      getShaderParameter:s=>!s.text.includes('bad'),getShaderInfoLog:s=>'broken shader '+s.type,getProgramInfoLog:()=>'broken link',
      getActiveUniform:(p,i)=>i===0&&p.shaders[1].text==='g'?{name:'map',type:gl.SAMPLER_2D_ARRAY}:uniforms[p.id===2?2-i:i],
      getUniformLocation:(p,name)=>name,isContextLost:()=>lost,
      useProgram(p){log.push('use '+p.id)},uniform1i(loc,v){log.push(loc+'='+v)},uniform1f(loc,v){log.push(loc+'='+v)},
      activeTexture(unit){log.push('unit '+(unit-100))},bindTexture(target,texture){log.push('bind '+texture)}
    };
    const program=programMaker(gl);
    assert.equal(program.parallel,parallel);
    const a=program('v','f'),b=program('v','g'),c=program('w','f'),broken=program('v','bad');
    assert.equal(compiled,5,'Compile each distinct shader stage once');
    assert.equal(program('v','f'),a);
    assert(a!==b&&a!==c&&b!==c);
    assert.deepEqual(log,['link 0','link 1','link 2','link 3']);
    log.length=0;
    if(parallel){
      // Only a finished link is taken up; the rest go on in the background.
      assert.equal(program.settle(),4);
      finished.add(1);
      assert.equal(program.settle(),3);
      assert.deepEqual(log,['wait 1']);
      log.length=0;
    }
    a({map:'m',gain:2,shade:'s'});
    assert.deepEqual(log,['wait 0','use 0','map=0','shade=1','bind m','gain=2','unit 1','bind s']);
    log.length=0;
    // Linked and numbered once; an unchanged value is not sent again.
    a({map:'m',gain:2,shade:'t'});a.only({gain:3,absent:1});
    assert.deepEqual(log,['bind t','gain=3']);
    log.length=0;
    // Uploads use the active unit and are visible to the next sampler bind.
    program.bindTexture(gl.TEXTURE_2D,'upload');
    a({map:'m',gain:3,shade:'t'});
    assert.deepEqual(log,['bind upload','bind t']);
    log.length=0;
    // A different target on the same unit needs its own binding. Both programs can
    // reuse the shadow sampler on unit 1 even though the active unit changed to 0.
    b({map:'m',gain:2,shade:'t'});
    a({map:'m',gain:3,shade:'t'});
    assert.deepEqual(log,[...(parallel?[]:['wait 1']),'use 1','map=0','shade=1','unit 0','bind m','gain=2','use 0']);
    log.length=0;
    program.forgetTextures();
    a({map:'m',gain:3,shade:'t'});
    assert.deepEqual(log,['bind m','unit 1','bind t']);
    assert.throws(()=>a({map:'m',gain:2}),/Missing shade/);
    for(let i=0;i<2;i++)assert.throws(()=>broken({map:'m',gain:1,shade:'s'}),/broken shader 2/);
    // A lost context reports nothing as linked. That is not a shader error.
    lost=true;log.length=0;
    c({map:'m',gain:1,shade:'s'});
    assert.deepEqual(log,['wait 2']);
    lost=false;log.length=0;
    if(parallel){
      finished.add(2);
      assert.equal(program.settle(),1);
      assert.deepEqual(log,['wait 2']);
      assert.throws(()=>program.settle(true),/broken shader 2/);
    }else{
      // Without the extension every program is waited for, the broken one included.
      assert.throws(()=>program.settle(),/broken shader 2/);
      assert(log.includes('wait 2'));
    }
    // Reversed uniform enumeration must reuse the same texture bindings.
    log.length=0;
    c({map:'m',gain:1,shade:'t'});
    assert.deepEqual(log,['use 2','shade=1','map=0','gain=1']);
    log.length=0;
    program.bindTexture(gl.TEXTURE_2D,'m','map');
    assert.deepEqual(log,['unit 0']);
  }

  // A single crossing must never be swallowed by an unclipped range,
  // even when just that middle cell falls outside the frustum. A nearer
  // chunk amid distant ones also belongs to exactly one depth draw.
  {
    const s=new Stream(),eye=[0,0,0],planes=farFrustum(perspective(1,1));
    const row=(x,y,z,i)=>({first:i*3,count:3,lo:[x,y,z],hi:[x+.1,y+.2,z+.1]});
    for(const x of [0,10]){
      s.cells=[row(0,1,-28,0),row(x,-.1,-2,1),row(0,1,-26,2)];
      s.group();
      assert.deepEqual(s.visiblePass(planes,1,0,eye),[[0,9],[],[0,9]]);
      assert.deepEqual(s.visiblePass(planes,-1,0,eye),[[0,9],[0,9],[]]);
      for(const c of s.cells){c.first*=700;c.count*=700}
      s.group();
      const safe=[0,2100,4200,2100];
      const mixed=x?[safe,safe,[]]:[[0,6300],safe,[2100,2100]];
      assert.deepEqual(s.visiblePass(planes,1,0,eye),mixed);
      assert.deepEqual(s.visiblePass(planes,1,0),mixed);
    }
  }

  // The screen cover of the puddles and the mirror is worked out
  // every frame. It must give the very numbers of the plain version, with
  // polygons in front of, across and behind the near plane.
  aside(60317,()=>{
    function plain(vp,polys){
      let u0=1,v0=1,u1=0,v1=0;
      for(const poly of polys){
        const c=poly.map(p=>[0,1,2,3].map(r=>vp[r]*p[0]+vp[4+r]*p[1]+vp[8+r]*p[2]+vp[12+r]));
        c.forEach((a,i)=>{
          const b=c[(i+1)%c.length],da=a[2]+a[3],db=b[2]+b[3],kept=[];
          if(da>=0)kept.push(a);
          if((da>=0)!==(db>=0))kept.push(a.map((q,k)=>q+(b[k]-q)*da/(da-db)));
          for(const [x,y,,w] of kept){
            const u=(x/w+1)/2,v=(y/w+1)/2;
            u0=min(u0,u);v0=min(v0,v);u1=max(u1,u);v1=max(v1,v);
          }
        });
      }
      u0=max(u0,0);v0=max(v0,0);u1=min(u1,1);v1=min(v1,1);
      return u0<u1&&v0<v1?[u0,v0,u1,v1]:null;
    }
    // Keep the same projector for the whole sweep. Check the eight
    // padded corners directly, then project the surviving water quads.
    const cells=[[-11,-10,1,2],[-1.5,-1,-4,-3],[.2,1,4,5],[5,6,3,3.5],[7,8,-8,-7]];
    const puddles=puddleProjector(cells);
    const patches=cells.map(([x0,x1,z0,z1])=>{
      const corners=[];
      for(const x of [x0-.003,x1+.003])for(const y of [-.003,.003])
        for(const z of [z0-.003,z1+.003])corners.push([x,y,z]);
      return {corners,quad:[[x0,0,z0],[x1,0,z0],[x1,0,z1],[x0,0,z1]]};
    });
    let shown=0,hidden=0,cut=0;
    for(let trial=0;trial<3000;trial++){
      const eye=[rnd(-9,9),rnd(.2,4),rnd(-9,9)];
      const vp=product(perspective(rnd(.4,1.6),rnd(.5,2.2),.055,135),view(eye,add(eye,[rnd(-1,1),rnd(-1,.5),rnd(-1,1)])));
      const polys=[];
      for(let k=floor(rnd(0,5));k>=0;k--){
        const o=[rnd(-12,12),rnd(0,3),rnd(-12,12)],corners=floor(rnd(3,7)),poly=[];
        for(let i=0;i<corners;i++)poly.push(add(o,[rnd(-2,2),trial%4?0:rnd(-1,1),rnd(-2,2)]));
        polys.push(poly);
        const w=poly.map(p=>vp[2]*p[0]+vp[6]*p[1]+vp[10]*p[2]+vp[14]+vp[3]*p[0]+vp[7]*p[1]+vp[11]*p[2]+vp[15]);
        if(w.some(v=>v<0)&&w.some(v=>v>=0))cut++;
      }
      const want=plain(vp,polys);
      assert.deepEqual(screenCover(vp,polys),want);
      const planes=farFrustum(vp);
      const wet=patches.filter(({corners})=>planes.every(p=>corners.some(c=>dot(p,c)+p[3]>=0)));
      assert.deepEqual(puddles(vp,planes),plain(vp,wet.map(p=>p.quad)));
      if(want)shown++;else hidden++;
    }
    assert(shown>300&&hidden>300&&cut>300);
    assert.equal(screenCover(perspective(1,1),[[]]),null);
  });
  // From the far side the view through the door still reaches the
  // cabin when the opening itself is closer than the near plane.
  {
    const {x0,x1,y0,y1,z}=PORTAL;
    const door=[[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]]];
    const eye=[-2.3,2.2,z-.015],proj=perspective(1,16/9,.08,700);
    const through=product(proj,view(eye,add(eye,Z)));
    assert.equal(screenCover(through,door),null);
    assert.deepEqual(screenCover(through,door,true),[0,0,1,1]);
    const oblique=product(proj,view(eye,add(eye,[.5,.2,1])));
    assert.deepEqual(screenCover(oblique,door,true),[0,0,1,1]);
    assert.equal(screenCover(product(proj,view(eye,sub(eye,Z))),door,true),null);
  }

  // Puddles beyond opposite edges shouldn't open a full-width mirror.
  // A long cell can cover the trail even when all four corners miss.
  {
    const vp=product(perspective(1,1,.055,135),view([0,2,0],[0,0,-3])),planes=farFrustum(vp);
    const sides=[[-10,-9,-4,-2],[9,10,-4,-2]],middle=[-.4,.4,-4,-2],across=[-9,9,-4,-2];
    const project=puddleProjector([...sides,middle]);
    const expected=screenCover(vp,[[[-.4,0,-4],[.4,0,-4],[.4,0,-2],[-.4,0,-2]]]);
    assert(expected);
    assert.equal(puddleProjector(sides)(vp,planes),null);
    assert.deepEqual(project(vp,planes),expected);
    assert.deepEqual(puddleProjector([across])(vp,planes),[0,expected[1],1,expected[3]]);
    assert.equal(project(vp,[[1,0,0,-11]]),null);
    assert.deepEqual(project(vp,planes),expected);
  }
  // The second half of rainVS only fills the space outside the fixed
  // shower. Check the opening view and a look through each of its edges.
  {
    const eye=[5.247,1.306,13.862],vp=product(perspective(.879,16/9),view(eye,[-.427,3.51,-.71]));
    assert.equal(rainCount(vp,eye,3),18200);
    assert.equal(rainCount(vp,eye,7400),36400);
    for(const [x,z,u,v] of [[-3,2,-17,2],[5,2,19,2],[1.5,-4,1.5,-18],[1.5,8,1.5,22]]){
      const e=[x,1.42,z],aim=[u,1.42,v];
      assert.equal(rainCount(product(perspective(.5,1),view(e,aim)),e,4),36400);
    }
  }
  // The lights and rooms a frame keeps are the first few of a stable sort.
  aside(60331,()=>{
    for(let trial=0;trial<400;trial++){
      const n=1+trial%5*3,pick=farNearest(n),offered=[];
      for(let i=floor(rnd(0,40));i>0;i--){
        // Whole numbers, so that many scores tie.
        const score=floor(rnd(-4,9));
        offered.push([score,offered.length]);
        pick.offer(score,offered.length-1);
      }
      const want=offered.slice().sort((a,b)=>a[0]-b[0]).slice(0,n).map(a=>a[1]);
      assert.deepEqual([...pick.at.subarray(0,pick.count)],want);
    }
  });

  // The flat culling must answer exactly as the functions it stands in for,
  // and a pass must come out as the plain walk over runs and groups gives it:
  // same ranges, same order, same depth bands and mirror crossings.
  aside(48271,()=>{
    const flat=new Float64Array(12);
    for(let trial=0;trial<4000;trial++){
      const lo=[rnd(-30,30),rnd(-4,9),rnd(-30,30)],hi=lo.map(v=>v+rnd(0,trial%5?6:40));
      const eye=[rnd(-20,20),rnd(0,6),rnd(-20,20)];
      const planes=farFrustum(product(perspective(rnd(.4,1.6),rnd(.5,2.2),.06,rnd(20,700)),
        view(eye,add(eye,[rnd(-1,1),rnd(-.7,.7),rnd(-1,1)]))));
      if(trial%3===0)planes.push([0,1,0,-rnd(-2,3)]);
      if(trial%7===0)planes.push(...farThroughDoor(eye));
      flat.set(lo,6);flat.set(hi,9);
      cullBy(planes);
      assert.equal(cullOutside(flat,6),farOutside(planes,lo,hi));
      assert.equal(cullInside(flat,6),farInside(planes,lo,hi));
      // The same level of detail as the distance to the box, or to its far corner, picks.
      const lods=[{until:rnd(1,25)},{until:rnd(25,70)},{until:rnd(70,300)}],at=d=>lods.findIndex(l=>d<=l.until);
      assert.equal(farLod(lods,eye,flat,6,false),at(farBoxDistance(eye,lo,hi)));
      assert.equal(farLod(lods,eye,flat,6,true),at(farBoxFarthest(eye,lo,hi)));
    }
    // The walk the flat one replaced, over the same cells.
    function plain(s,planes,axis=-1,minVal=-Infinity,eye=null,gap=4096){
      const colour=[],pure=[],clip=[];
      const bins=eye?[[pure,[],[]],[clip,[],[]]]:axis>=0?[[pure],[clip]]:null;
      let start=-1,end=0,band=2,crossing=false,blocked=false;
      const flush=()=>{
        const n=colour.length;
        if(n&&colour[n-2]+colour[n-1]===start)colour[n-1]=end-colour[n-2];
        else colour.push(start,end-start);
        if(bins)bins[+crossing][eye?band:0].push(start,end-start);
      };
      const take=c=>{
        const cut=axis>=0&&c.lo[axis]<minVal;
        const join=start>=0&&c.first-end<=gap&&(
          (!cut&&!blocked&&!crossing)||(crossing||end-start<=1536)&&(cut||c.count<=1536));
        if(!join){
          if(start>=0)flush();
          start=c.first;band=2;crossing=cut;
        }else if(cut||blocked)crossing=true;
        blocked=false;
        end=c.first+c.count;
        if(eye&&band){
          const d=farBoxDistance(eye,c.lo,c.hi);
          band=min(band,d<8?0:d<20?1:2);
        }
      };
      for(let i=0;i<s.cells.length;i+=16){
        const kids=s.cells.slice(i,i+16),g=s.groups[i/16];
        const clear=axis<0||g.lo[axis]>=minVal;
        if(farOutside(planes,g.lo,g.hi)){if(!clear)blocked=true;continue}
        if(clear&&farInside(planes,g.lo,g.hi)){take(g);continue}
        for(const c of kids){
          if(!farOutside(planes,c.lo,c.hi))take(c);
          else if(!clear&&c.lo[axis]<minVal)blocked=true;
        }
      }
      if(start>=0)flush();
      if(!bins)return [colour,colour,clip];
      if(!eye)return [colour,pure,clip];
      return [colour,pure.concat(bins[0][1],bins[0][2]),clip.concat(bins[1][1],bins[1][2])];
    }
    let taken=0,split=0;
    for(const cells of [1,16,17,333,2048]){
      // Things built one after another: compact clusters, some straddling the water or
      // the mirror, with runs of very different lengths and a few gaps between them.
      const s=new Stream();
      let first=0,centre=[0,0,0];
      s.cells=[];
      for(let i=0;i<cells;i++){
        if(i%9===0)centre=[rnd(-28,28),rnd(-1,5),rnd(-28,28)];
        const lo=centre.map(v=>v+rnd(-3,3)),count=3*floor(rnd(1,i%11?90:900));
        if(i%13===5)first+=3*floor(rnd(1,3000));
        s.cells.push({first,count,lo,hi:lo.map(v=>v+rnd(.05,4))});
        first+=count;
      }
      s.count=first;s.group();
      assert.equal(s.groups.length,Math.ceil(cells/16));
      // Only the last plane cuts the geometry. Cover the high bit
      // of the mask, the full-set fallback and the empty set.
      for(const n of [0,30,31,67]){
        const planes=Array(n).fill([0,0,0,1]);
        if(n)planes[n-1]=[1,0,0,0];
        for(const args of [[planes],[planes,1,0,[0,1,0],0]])assert.deepEqual(s.visiblePass(...args),plain(s,...args));
      }
      for(let trial=0;trial<160;trial++){
        const eye=[rnd(-30,30),rnd(.5,5),rnd(-30,30)];
        const planes=farFrustum(product(perspective(rnd(.4,1.6),rnd(.6,2),.06,rnd(15,300)),
          view(eye,add(eye,[rnd(-1,1),rnd(-.6,.6),rnd(-1,1)]))));
        const axis=[-1,1,2][trial%3],level=rnd(-1,4);
        if(axis>=0)planes.push(axis===1?[0,1,0,-level]:[0,0,1,-level]);
        for(const args of [[planes,axis,level,eye],[planes,axis,level],[planes],[planes,axis,level,eye,rnd(0,600)]]){
          const got=s.visiblePass(...args);
          assert.deepEqual(got,plain(s,...args));
          taken+=got[0].length;split+=got[2].length;
        }
      }
    }
    // The trials must reach both the visible and the mirror-crossing branches.
    assert(taken>4000&&split>400);
  });

  // The second figure is confined to the room reflection. Its head
  // inclines while the body stays put, and the game clock can freeze it.
  aside(86213,loftMourner);
  for(const a of [actors.mourner,actors.mournerHead]){
    assert(a.stream.count>0&&a.drawInRoomMirror);
    assert(!a.castShadow&&!a.drawInMain&&!a.drawInMirror&&!a.region);
  }
  const first=actors.mournerHead.model;
  poseMourner(4);
  const tilted=actors.mournerHead.model;
  assert.notDeepEqual(tilted,first);
  poseMourner(4);
  assert.deepEqual(actors.mournerHead.model,tilted);
  for(const m of [first,tilted]){
    const neck=transformPoint(m,figureNeck);
    assert(hypot(...sub(neck,at(mournerAt,Y,figureNeck[1]-mournerSeat)))<1e-5);
  }

  // A single articulated mesh moves along several bounded patches.
  batch=new Stream();aside(9352,spiderMesh);
  const spider=batch.merged();
  assert(spider.length%36===0&&spider.length>0&&spider.every(Number.isFinite));
  for(let i=0;i<spider.length;i+=36){
    const p=off=>spider.slice(i+off,i+off+3);
    assert(hypot(...cross(sub(p(12),p(0)),sub(p(24),p(0))))>1e-12);
    for(const j of [0,12,24])assert(p(j)[2]>=0,'Foot below timber');
  }
  for(const run of spiderRuns){
    const [center,axis,n,a,b]=run;
    let distance=0,stopped=false,last,facing;
    for(let j=0;j<=240;j++){
      const {p,right,forward}=spiderPose(run,j/10),delta=sub(p,center);
      assert(abs(dot(delta,n))<1e-6);
      assert(abs(dot(delta,axis))<=a+1e-6&&abs(dot(delta,cross(axis,n)))<=b+1e-6);
      assert(abs(dot(cross(right,forward),n)-1)<1e-6);
      if(last){
        const step=hypot(...sub(p,last));
        assert(step<.09,'Spider jumped between positions');
        assert(dot(facing,forward)>.71,'Spider snapped through a turn');
        stopped||=step===0;
        distance+=step;
      }
      last=p;facing=forward;
    }
    assert(stopped&&distance>3*a);
  }

  // Each part of the watcher must stay closed when the head moves on its
  // own. Check both the window mesh and the lighter apparitions.
  for(const detailed of [true,false])for(const head of [false,true]){
    const points=[],normals=[],edges=new Map();
    watcherForm(head,(p,n)=>{
      assert(p.every(Number.isFinite)&&abs(hypot(...n)-1)<1e-6);
      points.push(p);normals.push(n);
    },detailed);
    assert(points.length>0&&points.length%3===0);
    for(let i=0;i<points.length;i+=3){
      const [a,b,c]=points.slice(i,i+3);
      const face=cross(sub(b,a),sub(c,a));
      assert(hypot(...face)>1e-9,'Collapsed watcher triangle');
      for(let j=0;j<3;j++)assert(dot(face,normals[i+j])>0,'Inverted watcher facet');
      for(const [u,v] of [[a,b],[b,c],[c,a]]){
        const key=u+'|'+v;
        assert(!edges.has(key),'Duplicated watcher edge');
        edges.set(key,v+'|'+u);
      }
    }
    for(const reverse of edges.values())assert(edges.has(reverse),'Open watcher edge');
  }
  // Raked boards can lean on two axes at once, in either handedness.
  for(const sign of [1,-1]){
    const data=mesh(()=>block(X,[1,.26,.05],[.17,1,.2],[0,.41,sign],paint),12);
    for(let i=0;i<data.length;i+=36){
      const normal=data.slice(i+3,i+6);
      assert(abs(hypot(...normal)-1)<1e-6);
      for(const j of [12,24]){
        const edge=sub(data.slice(i+j,i+j+3),data.slice(i,i+3));
        assert(abs(dot(normal,edge))<1e-6);
      }
    }
  }
  // Negative texture coordinates are common on models with world-space
  // grain. They must never make ordinary props move with the curtains.
  const reach=[],sample=new Float32Array(12);
  sample[6]=-2;sample[7]=21;sample[11]=CLOTH;
  swayReach(sample,0,reach);
  assert.deepEqual(reach,[0,0,0]);
  batch=new Stream();curtain(Y,X,Z,.8,1.2,3,paint);
  const cloth=batch.merged();
  for(let i=0;i<cloth.length;i+=12){
    assert.equal(cloth[i+11],CURTAIN);
    swayReach(cloth,i,reach);
    if(cloth[i+7]===1)assert(reach[0]>.016&&reach[0]<.018);
  }

  // The visible diagonal crosses the saddle at height zero. Bilinear
  // interpolation there would leave the player three units in the air.
  const {n,x0,z0,step}=FIELD;
  far.height=new Float32Array(n*n);
  far.height[1]=4;far.height[n]=8;far.height[n*n-1]=9;
  const atCell=(x,z)=>farGround(x0+x*step,z0+z*step);
  assert.equal(atCell(.5,.5),0);
  assert.equal(atCell(.75,.25),2);
  assert.equal(atCell(.25,.75),4);
  assert.equal(atCell(-1,.25),2);
  assert.equal(atCell(n-1,n),9);
  far.height=null;
  // The heightmap fetches are unclamped at the centres, including the
  // last column and skirt. Record what reaches WebGL for a split view.
  {
    const old={height:far.height,tiles:far.tiles,glassTiles:far.glassTiles,kits:far.kits};
    far.tiles=new FarTiles(4);far.glassTiles=new FarTiles(32);
    for(const [x,m] of [[-3,GLOW],[1,ROCK],[5,FIR]])
      for(const p of [[x,0,-144],[x+1,0,-144],[x,1,-144]])far.tiles.vertex(p,Z,0,0,paint,m);
    const [lit,stone,leaf]=[...far.tiles.cells.values()].map(c=>c.stream);
    far.height=new Float32Array(FIELD.n*FIELD.n);
    far.height.fill(10,512*FIELD.n);
    // A dense kit shares the same storage for long and short runs.
    // Put its only visible copy at the very end of one leaf cell.
    far.kits=[];
    const cover=farKit([[()=>{}]]),sprout=cover.bounds=cover.lods[0].stream=new BoundStream();
    for(const p of [[0,0,0],[.5,0,0],[0,.5,0]])sprout.vertex(p,Z,0,0,paint,ROCK);
    for(let i=0;i<5500;i++)farPlace(cover,1,-144,{y:5});
    farPlace(cover,7,-144,{y:5,turn:.7});
    const last=cover.places.at(-1).rows;
    let verts,index,rows,copies=0,row,texture,terrain,shadowHeight;
    const noop=()=>{};
    const gl=new Proxy({
      createBuffer:()=>({}),createVertexArray:()=>({}),
      texImage2D(...args){if(args.at(-1)===far.height)terrain=texture},
      bufferData(t,data){
        if(data instanceof Int8Array)verts=data;
        if(data instanceof Uint16Array&&!index)index=data;
      },
      bufferSubData(t,offset,data,start,length){
        if(data instanceof Int16Array){rows=data.slice(start,start+length);copies++}
        if(data instanceof Float32Array&&length===12)row={offset,data:data.slice(start,start+length)};
      }
    },{get:(o,k)=>o[k]||noop});
    let shader;
    const shadows=new Map();
    const field=farRenderer(gl,{
      program:v=>p=>{
        shader=v;
        if(v===fieldPreVS)shadowHeight=p.farHeight;
      },
      useDepth:()=>{shader=meshVS},
      texture:()=>texture={},bind:noop,target:(w,h)=>({w,h}),shadowSize:4096,
      drawSome:s=>shadows.set(s,shader)
    });
    const view={eye:[0,50,-144],reflected:1,mirrorLevel:0};
    const {tilesSafe,tilesCross}=field.plan(view,[]);
    assert(tilesSafe[1]&&tilesCross[1]);
    assert.equal(tilesCross[0],tilesSafe[0]+tilesSafe[1]*8);
    assert.equal(rows.length,(tilesSafe[1]+tilesCross[1])*4);
    const covered=new Uint8Array(32*32);
    for(let i=0;i<rows.length;i+=4){
      const [x,z,s,e]=rows.subarray(i,i+4);
      assert(s>0&&!(s&(s-1))&&e===min(s,4));
      assert(x>=0&&z>=0&&x%(32*s)===0&&z%(32*s)===0);
      assert(x+32*s<FIELD.n&&z+32*s<FIELD.n);
      assert.equal(z<512,i>=tilesSafe[1]*4);
      for(let j=0;j<s;j++)for(let k=0;k<s;k++)covered[z+j*32+x/32+k]++;
    }
    assert(covered.every(n=>n===1));
    field.plan(view,[]);assert.equal(copies,1);
    assert.equal(verts.length,4*(33*33+128));
    const unique=new Set();
    for(let i=0;i<verts.length;i+=4){
      const [x,z,lower]=verts.subarray(i,i+3);
      unique.add((lower*33+z)*33+x);
      assert(x>=0&&x<=32&&z>=0&&z<=32);
      assert(lower===0||lower===1&&(x===0||x===32||z===0||z===32));
    }
    assert.equal(unique.size,verts.length/4);
    // Opposite windings of every skirt segment still use the same
    // corners, so culling works in both the view and its reflection.
    const top=32*32*6,skirt=128*12,prefix=skirt/2;
    assert.equal(index.length,prefix+top+skirt);
    for(let k=0;k<skirt;k+=12){
      const i=prefix+top+k;
      const [a,b,c,d,e,f]=index.subarray(i,i+6);
      assert.deepEqual([...index.subarray(k/2,k/2+6)],[a,b,c,d,e,f]);
      assert.deepEqual([...index.subarray(i+6,i+12)],[a,c,b,d,f,e]);
      assert.equal(index[i+2],index[prefix+top+(k+12)%skirt+1]);
    }
    const clipped=field.plan(view,[[1,0,0,-6]]);
    const d=clipped.kOpSafeOpen[0];
    assert(row&&d&&d[2]===cover.instances);
    assert.equal(d[3]*48,row.offset);assert.equal(d[4],1);
    assert.deepEqual(row.data,last);
    // The moon map may use position alone for the stone. Glowing
    // and cutout surfaces still need the material-aware depth shader.
    field.follow([0,1,-114],[0,0,-1],1);
    assert(terrain);
    assert.equal(shadowHeight,terrain);
    assert.equal(shadows.get(stone),farPreVS);
    assert.equal(shadows.get(lit),meshVS);
    assert.equal(shadows.get(leaf),meshVS);
    const pane=new BoundStream();
    pane.vertex([0,0,0],Z,0,0,paint,GLOW);
    assert(pane.glow);
    Object.assign(far,old);
  }

  // Check the trail lookup against a full scan, including negative
  // coordinates, cell boundaries and points beyond the scatter radius.
  for(let x=-96;x<=64;x+=8)for(let z=-300;z<=0;z+=13){
    let expected=9;
    for(const path of Object.values(farTracks))for(let i=1;i<path.length;i++)
      expected=min(expected,segmentDistance(x,z,...path[i-1],...path[i]));
    assert.equal(farTrackDistance(x,z),expected);
  }
  const {clear,reserve}=countrySpacing();
  reserve(-4.1,3.9,.5);
  assert(!clear(-3.7,4.2,.1));
  assert(clear(-3.2,4.2,.1));
  reserve(1,2,6);
  assert(!clear(7.2,2,.3));
  assert(clear(7.4,2,.3));

  // Every niche should face the approaching player, with wall
  // returns running away from the lane rather than across it.
  for(const site of vigilSites){
    const [name,index]=site,{o,point,front,across}=vigilFrame(...site);
    const [x,z]=farTracks[name][index-1];
    assert(dot(front,sub([x,0,z],o))>2);
    assert(abs(dot(front,across))<1e-6);
    for(let d=-5;d<=5;d++){
      const p=point(d,0,-.2-.54*abs(d));
      assert(farTrackDistance(p[0],p[2])>1.8,'Wayside wall on '+name);
    }
  }

  // Even when viewed almost edge-on, an object just beyond the opening
  // along a sightline through its centre must survive all five planes.
  const mid=[-2.3,1.88,PORTAL.z];
  for(const eye of [[5,2,-5],[-7,1,-6],[0,4,-4],[-2.3,2,-11]]){
    const point=lerp(eye,mid,1.5),planes=farThroughDoor(eye);
    assert(!farOutside(planes,point,point));
    assert(farOutside(planes,eye,eye));
    const miss=lerp(eye,add(mid,X),1.5);
    assert(farOutside(planes,miss,miss));
  }
  // Check a leaning, non-uniformly scaled tree against all eight corners.
  const kit=farKit([]);
  farPlace(kit,6,1,{y:2,lean:[.6,-.1],scale:[1,1.7,.6],turn:1.4});
  const {rows}=kit.places[0],cell={lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]};
  const boxes=new Float32Array(6*6);
  includePlacement(cell,{lo:[-1,0,-1],hi:[1,12,1]},rows,boxes,6);
  for(let axis=0;axis<3;axis++){
    const offset=axis*4,values=[];
    for(const x of [-1,1])for(const y of [0,12])for(const z of [-1,1])
      values.push(rows[offset]*x+rows[offset+1]*y+rows[offset+2]*z+rows[offset+3]);
    assert(abs(cell.lo[axis]-min(...values))<1e-5&&abs(cell.hi[axis]-max(...values))<1e-5);
    assert(boxes[6+axis]<min(...values)&&boxes[9+axis]>max(...values));
  }
  // A partially visible cell retains a grazing copy and joins only
  // consecutive instance rows, including the end of the preceding cell.
  const runs=[0,1],edge=[[1,0,0,-cell.hi[0]]];
  boxes.set([9,0,0,10,1,1],12);
  boxes.set([-4,0,0,-3,1,1],18);
  boxes.set([10,0,0,11,1,1],24);
  cullBy(edge);
  visibleInstances(runs,1,4,boxes);
  appendInstances(runs,5,1);
  assert.deepEqual(runs,[0,3,4,2]);
  // Copy by copy it keeps exactly those the plain box test keeps.
  aside(60337,()=>{
    const many=new Float32Array(6*300);
    for(let i=0;i<300;i++){
      const lo=[rnd(-40,40),rnd(-3,12),rnd(-40,40)];
      many.set(lo,i*6);many.set(lo.map(v=>v+rnd(.2,9)),i*6+3);
    }
    let kept=0;
    for(let trial=0;trial<200;trial++){
      const eye=[rnd(-30,30),rnd(1,6),rnd(-30,30)];
      const planes=farFrustum(product(perspective(rnd(.4,1.5),rnd(.6,2),.08,rnd(30,700)),view(eye,add(eye,[rnd(-1,1),rnd(-.5,.5),rnd(-1,1)]))));
      const got=[],want=[];
      cullBy(planes);
      visibleInstances(got,0,300,many);
      for(let i=0;i<300;i++)if(!farBoxOutside(planes,...many.subarray(i*6,i*6+6)))appendInstances(want,i,1);
      assert.deepEqual(got,want);
      kept+=got.length;
    }
    assert(kept>2000);
  });

  // Pull a clipping plane through the leaning, scaled instance above.
  // The result at any point includes a 3 mm allowance on each world axis.
  {
    const planes=farFrustum(product(perspective(.9,1.4),view([3,2,1],[6,3,1])));
    const local=farLocalPlanes(planes,rows,planes.map(()=>[]));
    for(const p of [[1,2,0],[-1,8,2],[0,0,-1]]){
      const world=[0,4,8].map(i=>p[0]*rows[i]+p[1]*rows[i+1]+p[2]*rows[i+2]+rows[i+3]);
      planes.forEach((q,i)=>{
        const expected=dot(q,world)+q[3]+.003*(abs(q[0])+abs(q[1])+abs(q[2]));
        assert(abs(dot(local[i],p)+local[i][3]-expected)<1e-9);
      });
    }
    const s=new Stream();
    for(const x of [0,8])for(const p of [[x,0,0],[x+1,0,0],[x,1,0]])s.vertex(p,Z,0,0,paint,ROCK);
    s.chunk(2.5,null,.08,128,.003);
    const clipped=x=>s.visiblePass([[1,0,0,-x]],-1,-Infinity,null,0)[0];
    assert.deepEqual(clipped(1.002),[0,6]);
    assert.deepEqual(clipped(1.004),[3,3]);
  }

  // Two opaque faces either side of a gap. Each must hide only boxes
  // behind that face, even if together they catch every sample ray.
  {
    const eye=[0,0,0],vp=perspective(PI/2,1,.08,700);
    const camera={eye,vp,rays:[1,0,0,0,1,0,0,0,-1]};
    function wall(x0,x1,reverse=false,m=ROCK){
      const s=new Stream(),a=[x0,-2,-2],b=[x1,-2,-2],c=[x1,2,-2],d=[x0,2,-2];
      s.vertex(a,Z,0,0,paint,m);
      s.grow(); // Deliberately split the first triangle.
      for(const p of reverse?[c,b,a,d,c]:[b,c,a,c,d])s.vertex(p,Z,0,0,paint,m);
      s.cullable=true;
      return s;
    }
    const screens=new Map();
    farScreens(wall(-2,2,true),screens); // culled back face
    farScreens(wall(-2,2,false,WINDOW),screens);
    farScreens(wall(-2,2),screens,null,1); // beyond the near LOD
    assert.equal(farBlockers(screens,camera),null);
    farScreens(wall(-2,-.05),screens);
    farScreens(wall(.05,2),screens);
    const cuts=farBlockers(screens,camera);
    assert.equal(cuts.length,2);
    const left=[-2,-1,-5,-1,1,-4],right=[1,-1,-5,2,1,-4];
    assert(farHidden(cuts,...left)&&farHidden(cuts,...right));
    assert(!farHidden(cuts,-2,-1,-5,2,1,-4));
    assert(!farHidden(cuts,-1,-1,-2,-.5,1,-1));
    assert(!farHidden(cuts,-1,-1,-2.01,-.5,1,-2.005));
    cullBy(farFrustum(vp).concat(...cuts));
    const all=cullPlaneMask()&~63;
    const parent=farBlockedMask([-3,-1,-5,3,1,-4],0,all);
    assert(parent>0&&parent!==all);
    const r=[];
    visibleInstances(r,0,3,[...left,-.1,-1,-5,.1,1,-4,...right],0,null,null,parent);
    assert.deepEqual(r,[1,1]);
    // A tilted wall crossing the near plane cannot hide anything.
    const tilted=new Map();
    farScreens(wall(-2,2),tilted,[1,0,0,0,0,1,0,0,1,0,1,0]);
    assert.equal(farBlockers(tilted,camera),null);
  }

  // One triangle spans several local boxes. Each of its corners can
  // fail a different plane even while its middle is visible.
  {
    const shape=new BoundStream(),data=new Float32Array(24),bounds=new Float32Array(12);
    shape.vertex([0,0,0],Z,0,0,paint,ROCK);shape.grow();
    shape.vertex([2,0,0],Z,0,0,paint,ROCK);
    shape.vertex([0,2,0],Z,0,0,paint,ROCK);
    // Give the first cluster real width on both axes. A negative
    // plane must test its low corner, even with the tilted placement.
    for(const p of [[0,0,0],[.4,0,0],[0,.4,0]])shape.vertex(p,Z,0,0,paint,ROCK);
    const hull=farLodHull(shape);
    data.set([2,0,0,5,.5,1,0,3,0,.5,1,-1],12);
    includePlacement({lo:[5,3,-1],hi:[5,3,-1]},shape,data.subarray(12),bounds,6);
    const selection=planes=>{
      cullBy(planes);
      const r=[];
      visibleInstances(r,1,1,bounds,cullPlaneMask(),hull,data);
      return r;
    };
    assert.deepEqual(selection([[1,0,0,-6],[0,1,0,-4.1]]),[1,1]);
    assert.deepEqual(selection([[-1,-1,0,8]]),[1,1]);
    // The transformed triangle reaches x+y+z=12. The world box
    // reaches 15. Respect the clearance along all three axes.
    assert.deepEqual(selection([[1,1,1,-12.008]]),[1,1]);
    assert.deepEqual(selection([[1,1,1,-12.01]]),[]);
    // Auxiliary water and doorway planes use the original world box.
    const planes=Array(10).fill([1,0,0,0]).concat([[1,1,1,-12.01]]);
    assert.deepEqual(selection(planes),[1,1]);
    assert.equal(cullCutMask(bounds,6,cullPlaneMask()),1<<10);
  }

  // A stationary main view can keep disjoint instance rows across a reflection.
  // A change in projection jitter can revisit a previous selection.
  {
    let gpu,uploads=0;
    const draws=farInstanceBatch({
      createBuffer(){return {}},bindBuffer(){},
      bufferData(target,size){gpu=new Float32Array(size/4)},
      bufferSubData(target,at,data,start,n){gpu.set(data.subarray(start,start+n),at/4);uploads++}
    },6*48);
    const kit={lods:[{}],data:Float32Array.from({length:48},(_,i)=>floor(i/12)+1)};
    const runs=[0,1,2,1],mirror=[1,1,3,1];
    const pass=(list,level=null)=>{
      const d=draws.queue(kit,0,list,false,false,level);
      draws.upload();
      return [gpu[d[3]*12],gpu[(d[3]+1)*12]];
    };
    assert.deepEqual(pass(runs),[1,3]);
    assert.deepEqual(pass(mirror,0),[2,4]);
    assert.deepEqual(pass(runs),[1,3]);
    assert.equal(uploads,2);
    runs[2]=3;
    assert.deepEqual(pass(runs),[1,4]);
    assert.deepEqual(pass(mirror,0),[2,4]);
    // The store is full but every row we need is already on the GPU.
    assert.deepEqual(pass([0,1,2,1]),[1,3]);
    assert.deepEqual(pass(runs),[1,4]);
    assert.equal(uploads,3);
    // A new crossing group now forces a wrap. Reissue the cached
    // mirror group in the same upload and invalidate the main view.
    const safe=draws.queue(kit,0,mirror,false,false,0);
    const crossing=draws.queue(kit,0,runs,true,false,0);
    draws.upload();
    assert.deepEqual([safe[3],crossing[3],uploads],[0,2,4]);
    assert.deepEqual([gpu[0],gpu[12],gpu[24],gpu[36]],[2,4,1,4]);
    assert.deepEqual(pass([0,1,2,1]),[1,3]);
    assert.equal(uploads,5);
  }
}
// Load the same definitions as the game, omitting startup and the DOM.
const definitions=scripts.filter(script=>script.startsWith('\n// ')&&
  !script.startsWith('\n// ritual.js')&&!script.startsWith('\n// main.js'));
// Run each script separately as the browser does. Concatenating them
// would hoist functions out of files that have not yet loaded.
const scope=createContext({assert});
for(const code of definitions)new Script(code).runInContext(scope);
new Script('('+check.toString()+')()').runInContext(scope);
console.log('Standalone build, mesh winding, normals, curtain bounds, terrain, trails, portal and tilted bounds passed.');
