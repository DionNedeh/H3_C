import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';

// Run the standalone game's CPU builders once without a browser, audio,
// textures or GPU. The wall-eye billboards expand in a vertex shader and
// are deliberately outside this check of physical triangles.
const page=readFileSync(new URL('../index.html',import.meta.url),'utf8').replaceAll('\r\n','\n');
const sources=[...page.matchAll(/<script>\n\/\/ ([\w.-]+\.js)\n([^]*?)<\/script>/g)]
  .filter(([,name])=>name!=='ritual.js'&&name!=='main.js').map(([,,code])=>code);

function check(){
  buildWorld();
  const streams=new Set([terrain,solid,plants,woods,pond,glass]);
  for(const actor of Object.values(actors))streams.add(actor.stream);
  for(const group of [far.tiles,far.glassTiles])
    for(const cell of group.cells.values())streams.add(cell.stream);
  for(const kit of far.kits)for(const lod of kit.lods)streams.add(lod.stream);
  let triangles=0;
  for(const stream of streams){
    assert.equal(stream.count%3,0,'Incomplete triangle');
    const a=stream.merged();
    for(let i=0;i<a.length;i+=12){
      for(let j=i;j<i+12;j++)if(!Number.isFinite(a[j]))assert.fail('Invalid vertex at '+i/12);
      if(!a[i+3]&&!a[i+4]&&!a[i+5])assert.fail('Missing normal at '+i/12);
      if(i%36)continue;
      const x=a[i+12]-a[i],y=a[i+13]-a[i+1],z=a[i+14]-a[i+2];
      const u=a[i+24]-a[i],v=a[i+25]-a[i+1],w=a[i+26]-a[i+2];
      if(y*w===z*v&&z*u===x*w&&x*v===y*u)
        assert.fail('Collapsed triangle at '+a.slice(i,i+3).join(', ')+' in material '+a[i+11]);
      triangles++;
    }
  }
  let samples=0;
  // The carriage gate closes the old drive outside the walkable
  // section. The side path ends before the cold frame. Check the
  // real trail, after all the fence and cairn positions have been set.
  assert(standable(trail(15),15));
  assert(!standable(trail(16.84),16.84));
  assert(standable(5.15,-4.54));
  assert(!standable(5.15,-5.66));
  for(const name of ['orchardFlame','gateFlame']){
    const source=driveLights[name];
    assert(source?.length===3&&source.every(Number.isFinite));
    assert(source[1]>1.54);
    assert.equal(source[2]>11,name==='gateFlame');
  }
  for(const site of vigilSites){
    const {o,point}=vigilFrame(...site);
    assert(farBlocked(o[0],o[2],o[1]),'Missing shrine collision on '+site[0]);
    const [x,,z]=point(0,0,1.65);
    assert(farStandable(x,z,farGround(x,z)),'Cannot approach '+site[0]+' shrine');
  }
  far.door=1;
  for(const [name,path] of Object.entries({
    steps:[[-2.3,-5.32],farTracks.spire[0]],
    bridge:[farTracks.ravine.at(-1),farTracks.halt[0]],
    ...farTracks
  })){
    for(const route of [path,path.slice().reverse()]){
      let feet=farFloorAt(...route[0],1e3);
      for(let j=1;j<route.length;j++){
        const [a,b]=route[j-1],[c,d]=route[j],count=Math.ceil(10*hypot(c-a,d-b));
        for(let k=j===1?0:1;k<=count;k++){
          const x=mix(a,c,k/count),z=mix(b,d,k/count);
          if(!farStandable(x,z,feet))assert.fail(name+' blocked at '+x+', '+z);
          feet=farFloorAt(x,z,feet);
          samples++;
        }
      }
    }
  }
  return {triangles,samples};
}

// Keep the game's global names local to this test. A single compiled
// scope avoids repeated VM boundary crossings during terrain generation.
const run=new Script('(assert)=>{\n'+sources.join('\n')+'\nreturn ('+check.toString()+')()}');
const {triangles,samples}=run.runInThisContext()(assert);
console.log('Checked '+triangles+' mesh triangles and '+samples+' walking samples across the trails, steps and bridge.');
