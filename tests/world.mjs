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
  // The contact map follows the terrain grid, with no projected smudge
  // under objects suspended above it. Overlapping feet do not stack.
  {
    const {n,x0,z0,step}=FIELD,x=0,z=-60,y=farGround(x,z);
    const k=(z-z0)/step*n+(x-x0)/step;
    const post={kind:0,x,z,r:.2,y0:y-.1,y1:y+1,box:[x-.2,x+.2,z-.2,z+.2]};
    const mask=groundContacts([post,post,{...post,x:2,y0:y+8,y1:y+10,box:[1.8,2.2,z-.2,z+.2]}]);
    assert.equal(mask[k],255);
    assert(mask[k+1]>0&&mask[k+1]<155);
    assert.equal(mask[k+4],0);
    const built=groundContacts(far.colliders);
    assert.equal(built.length,n*n);
    for(const {frame:f} of plots){
      const [a,,b]=f.p(0,0,-.372);
      assert(built[Math.round((b-z0)/step)*n+Math.round((a-x0)/step)]>128);
    }
  }
  // Trace sightlines against actual solid timber, including the header
  // and projecting trim. Check the iris and both lid tips from a standing
  // position rather than just checking a model-space box.
  const timber=solid.merged();
  function clearRay(a,b,label,data=timber){
    const ray=sub(b,a),z0=min(a[2],b[2]),z1=max(a[2],b[2]);
    for(let i=0;i<data.length;i+=36){
      if(max(data[i+2],data[i+14],data[i+26])<z0||min(data[i+2],data[i+14],data[i+26])>z1)continue;
      const p=j=>[data[i+j],data[i+j+1],data[i+j+2]];
      const origin=p(0),e=sub(p(12),origin),f=sub(p(24),origin);
      const h=cross(ray,f),det=dot(e,h);
      if(abs(det)<1e-10)continue;
      const d=sub(a,origin),u=dot(d,h)/det;
      if(u<0||u>1)continue;
      const q=cross(d,e),v=dot(ray,q)/det;
      if(v<0||u+v>1)continue;
      const t=dot(f,q)/det;
      if(t>0&&t<1)assert.fail(label+' obstructed at '+at(a,ray,t).join(', '));
    }
  }
  for(const x of [-.28,0,.28]){
    const eye=[x,2.247,1.34];
    assert(standable(x,eye[2]));
    for(const u of [-.29,0,.29])clearRay(eye,[u,3.404,.275],'Door sign');
  }
  // The full bezel must clear both flanking buttresses and the projecting
  // sanctuary lamp when seen from the path, including off-centre views.
  {
    const {height,depth,radius}=spireClock,F=farSpire.floor;
    const dial=spireFace(2,depth,0,F+height);
    const cells=[...far.tiles.cells.values()].filter(c=>c.lo[0]<dial[0]+1&&c.hi[0]>dial[0]-1&&
      c.lo[2]<farSpire.z+6&&c.hi[2]>=dial[2]);
    assert(cells.length);
    for(const s of [-.58,0,.58]){
      const eye=spireFace(2,s?5.3:4.3,s,F+1.56);
      for(let i=0;i<24;i++){
        const angle=TAU*i/24;
        const point=add(dial,[radius*sin(angle),radius*cos(angle),.052]);
        for(const cell of cells)clearRay(eye,point,'Spire clock rim',cell.stream.merged());
      }
    }
    // The dial's porcelain fan is still present and centred in its frame.
    let face=0;
    for(const c of cells){
      const a=c.stream.merged();
      for(let i=0;i<a.length;i+=12)if(a[i+11]===PAPER&&hypot(a[i]-dial[0],a[i+1]-dial[1],a[i+2]-dial[2])<.001)face++;
    }
    assert.equal(face,36);
  }
  const viewer=[.25,2.22,-5.23];
  assert(standable(viewer[0],viewer[2]));
  const reflected=[viewer[0],viewer[1],2*mirrorZ-viewer[2]];
  for(const time of [0,4]){
    poseMourner(time);
    for(const x of [-.035,.035]){
      const face=transformPoint(actors.mournerHead.model,[x,1.624,.09]);
      const silver=lerp(reflected,face,(mirrorZ-reflected[2])/(face[2]-reflected[2]));
      assert(abs(silver[0]-mirrorAt[0])<.29&&abs(silver[1]-mirrorAt[1])<.39);
      clearRay(viewer,at(silver,Z,.002),'Mirror frame');
      clearRay(lerp(silver,face,.006),face,'Loft face');
    }
  }
  let samples=0;
  doorSwing.angle=doorSwing.open;
  const inside=[[0,1.34],[0,-2.21],[1.2,-2.18],[1.22,-3.86],[.94,-4.19],[.25,-5.23]];
  for(let i=1;i<inside.length;i++)for(let k=0;k<=48;k++){
    const [x,z]=inside[i-1].map((q,j)=>mix(q,inside[i][j],k/48));
    assert(standable(x,z),'Blocked route to the mirror at '+x+', '+z);
    samples++;
  }
  doorSwing.angle=doorRest;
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
  for(const [name,index,side,build] of roadScenes){
    const f=roadFrame(name,index,side);
    // Walk up the centre from the path. At the crypt the displaced
    // slab deliberately occupies the right half of the apron.
    const u=build===vaultDoor?-.568:0;
    for(let i=0;i<=20;i++){
      const [x,,z]=f.p(u,0,side?3.79-i*.0935:(i-10)*.2);
      assert(farStandable(x,z,farGround(x,z)),'Cannot approach '+name+' stop '+index+' at '+x+','+z);
      samples++;
    }
    if(build===vaultDoor){
      const [x,,z]=f.p(.596,0,1.497);
      assert(farBlocked(x,z,farGround(x,z)),'No collision for displaced slab');
    }
  }
  assert.equal(plots.length,plotSites.length);
  for(const site of plots){
    const {frame,track,index,sources}=site;
    const pos=frame.p(0,.4,-.372);
    assert(farBlocked(pos[0],pos[2],frame.y),'Missing headstone collision');
    for(const step of [-1,1]){
      resetProcession();
      const [x,z]=track[index-3*step],eye=[x,farGround(x,z)+1.42,z];
      const heading=norm(sub(sources[0],eye)),s=sightOf(eye,heading,.99,16/9);
      const ctx={region:1,dt:.1,eye,walked:8,heading};
      assert(!processionUpdate({...ctx,walked:1},s));
      assert(!processionUpdate({...ctx,heading:mul(heading,-1)},s));
      assert(processionUpdate(ctx,s));
      assert.equal(procession.site,site);assert.equal(procession.step,step);
      assert(!processionUpdate({...ctx,dt:0},s));assert.equal(procession.age,0);
      for(let j=0;j<3;j++){
        assert.equal(processionLight(site,0,step,j)[3],0);
        assert.equal(processionLight(site,11,step,j)[3],0);
        let peak=0;
        for(let k=1;k<110;k++){
          const [u,y,v,strength]=processionLight(site,k*.1,step,j);
          assert(y>farGround(u,v),'Light went below ground');
          assert(strength>=0&&strength<=1);
          peak=max(peak,strength);
        }
        assert.equal(peak,1);
      }
      processionUpdate({...ctx,dt:11},s);
      assert(!procession.site&&!processionUpdate(ctx,s),'Procession repeated');
    }
  }
  resetProcession();
  far.door=1;
  far.waterLevel=farMere.level;far.waterBox=farMere.box;
  // A ground sample alone would miss a rail blocking the landing.
  // Carry the player's current foot height up and down every tread.
  for(const house of villageHouses.filter(h=>h.open)){
    const {frame:f,F0,F1,name}=house;
    const plan=name==='hall'?villageHallPlan:villageCottagePlan;
    const direction=Math.sign(plan.stairTop-plan.stairX);
    const bottom=plan.stairX-.34*direction,top=plan.stairTop+.34*direction;
    const z=(plan.stairZ[0]+plan.stairZ[1])/2;
    for(const up of [true,false]){
      let feet=f.y+(up?F0:F1);
      for(let j=0;j<=76;j++){
        const [x,,b]=f.p(mix(bottom,top,up?j/76:1-j/76),0,z);
        assert(farStandable(x,b,feet),name+' stairs blocked');
        const floor=farFloorAt(x,b,feet);
        assert(abs(floor-feet)<.28,name+' missed a tread');
        samples++;
        feet=floor;
      }
      assert(abs(feet-f.y-(up?F1:F0))<1e-5,name+' did not reach the landing');
    }
  }
  for(const [name,path] of Object.entries({
    steps:[[-2.3,-5.32],farTracks.spire[0]],
    bridge:[farTracks.ravine.at(-1),farTracks.halt[0]],
    boardwalk:farMere.boardwalk,towpath:farMere.towpath,stones:farMere.way,
    ...villageLanes,
    seatAccess:[[11.7,-186.3],[12.5,-186.62],[12.5,-190.5],[12.5,-191.27]],
    platformGate:[[50,-270],[49.87,-274.1],[49.87,-276]],
    yard:[[50,-270],[63.71,-274.275],[63.71,-276.5]],
    boathouse:[[-100,-74],[-100,-60.53],[-103.46,-60.53]],
    shelterDoor:[[-25.4,-176.5],[-26.16,-177.12],[-28.6,-177.12]],
    bier:[[-24,-214.7],[-26,-217.2]],
    fishery:[[-60.9,-95.1],[-62.47,-95.02],[-62.3,-103.52],[-62.17,-102.55]],
    ...pwTracks,
    ...farTracks
  })){
    for(const route of [path,path.slice().reverse()]){
      let feet=farFloorAt(route[0][0],route[0][1],1e3);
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
console.log('Checked '+triangles+' mesh triangles and '+samples+' walking samples in the cabin, village, trails and crossings.');
