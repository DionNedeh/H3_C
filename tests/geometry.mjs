import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext,Script} from 'node:vm';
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
  includePlacement(cell,{lo:[-1,0,-1],hi:[1,12,1]},rows);
  for(let axis=0;axis<3;axis++){
    const offset=axis*4,values=[];
    for(const x of [-1,1])for(const y of [0,12])for(const z of [-1,1])
      values.push(rows[offset]*x+rows[offset+1]*y+rows[offset+2]*z+rows[offset+3]);
    assert(abs(cell.lo[axis]-min(...values))<1e-5&&abs(cell.hi[axis]-max(...values))<1e-5);
  }
}
runInNewContext(read('src/geometry.js')+'\n'+read('src/far.js')+'\n('+check.toString()+')()',{assert});
console.log('Standalone build, mesh winding, cap geometry, portal visibility and tilted bounds passed.');
