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

  // Shallow metalwork is sensitive to inverted vertex normals at the
  // rim. Check all three corners, both faces and the pole fans of each
  // turned shape. Work away from the origin to include float rounding.
  for(const [r,k,bands] of [
    [[.167,.167,.043],12,6],[[.113,.113,.028],12,6],[[.064,.07,.016],10,6]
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
    draw(s,[]);draw(s,runs);draw(s,runs.slice(0,4));
    assert.deepEqual(batched,[...calls,...calls.slice(0,2)]);
    assert.equal(calls.length,40);
    const planes=farFrustum(perspective(.93,1));
    assert(a.visible(planes));
    assert(!a.visible(planes,translation([10,0,0])));
    assert(!a.visible(planes,rotation(1,PI)));
    assert(a.visible(planes,product(translation([0,0,-5]),rotation(1,PI))));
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
  visibleInstances(runs,1,4,edge,boxes);
  visibleInstances(runs,5,1,edge,null);
  assert.deepEqual(runs,[0,3,4,2]);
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
