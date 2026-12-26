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
  const front=new Set([terrain,solid,plants,woods,pond,glass]);
  let triangles=0,snow=0;
  for(const stream of streams){
    assert.equal(stream.count%3,0,'Incomplete triangle');
    const a=stream.merged();
    let glow=false,cutout=false;
    for(let i=0;i<a.length;i+=12){
      if(a[i+11]===GLOW)glow=true;
      if(a[i+11]>=FIR&&a[i+11]<=DISTANT)cutout=true;
      for(let j=i;j<i+12;j++)if(!Number.isFinite(a[j]))assert.fail('Invalid vertex at '+i/12);
      if(!a[i+3]&&!a[i+4]&&!a[i+5])assert.fail('Missing normal at '+i/12);
      // Where other materials keep surface coordinates, snow keeps its depth and whether it
      // lies on open ground. Depth may pass 0 and 1 a little, to put the edge of the snow
      // partway across a face. Only the far side's shader can draw it.
      if(a[i+11]===SNOW){
        snow++;
        if(front.has(stream))assert.fail('Snow in the rain at '+a.slice(i,i+3).join(', '));
        if(!(a[i+6]>=-.5&&a[i+6]<=2&&(a[i+7]===0||a[i+7]===1)))
          assert.fail('Snow depth '+a[i+6]+', '+a[i+7]+' at '+a.slice(i,i+3).join(', '));
      }
      if(i%36)continue;
      const x=a[i+12]-a[i],y=a[i+13]-a[i+1],z=a[i+14]-a[i+2];
      const u=a[i+24]-a[i],v=a[i+25]-a[i+1],w=a[i+26]-a[i+2];
      if(y*w===z*v&&z*u===x*w&&x*v===y*u)
        assert.fail('Collapsed triangle at '+a.slice(i,i+3).join(', ')+' in material '+a[i+11]);
      // The far side draws closed shapes without their backs. A face wound against its own
      // normals would be missing there.
      if(stream.cullable){
        const c=[y*w-z*v,z*u-x*w,x*v-y*u];
        let facing=0;
        for(let j=i;j<i+36;j+=12)facing+=c[0]*a[j+3]+c[1]*a[j+4]+c[2]*a[j+5];
        if(facing<-.6*hypot(...c))assert.fail('Inside-out triangle at '+a.slice(i,i+3).join(', ')+' in material '+a[i+11]);
      }
      triangles++;
    }
    // Static casters need the discard shader for luminous panes and foliage.
    assert.equal(stream.glow,glow);
    assert.equal(stream.cutout,cutout);
  }
  assert(snow>0);
  // Every water triangle that can read the lake mirror belongs to
  // its tested footprint. Keep grazing edges and spanning triangles.
  {
    const {surface:p,level:L}=farMere,points=new Set();
    const turn=(i,x,z)=>{
      const j=(i+2)%p.length;
      return (p[j]-p[i])*(z-p[i+1])-(p[j+1]-p[i+1])*(x-p[i]);
    };
    for(const c of far.tiles.cells.values()){
      const a=c.stream.merged();
      for(let i=0;i<a.length;i+=36)if(a[i+11]===WATER){
        const y=[a[i+1],a[i+13],a[i+25]];
        if(min(...y)>L+.021||max(...y)<L-.021)continue;
        for(let k=i;k<i+36;k+=12){
          assert.equal(a[k+1],Math.fround(L));
          points.add(a[k]+','+a[k+2]);
          for(let j=0;j<p.length;j+=2)assert(turn(j,a[k],a[k+2])>=0,'Water outside mirror bounds');
        }
      }
    }
    // Bounds cannot extend past the mesh either. Each turn is strict
    // and each hull point is a corner of an emitted water triangle.
    assert(p.length>=6);
    let edge=-Infinity;
    for(let i=0;i<p.length;i+=2){
      const k=(i+4)%p.length;
      assert(points.has(p[i]+','+p[i+1]));
      assert(turn(i,p[k],p[k+1])>0);
      edge=max(edge,p[i]);
    }
    assert(!farMereInView([[1,0,0,-edge-.01]]));
    assert(farMereInView([[1,0,0,-edge-.002]]));
    assert(farMereInView([[1,0,0,94.01],[-1,0,0,-93.99]]));
    const looking=(eye,target)=>product(perspective(1,16/9,.08,700),view(eye,target));
    const vp=looking([0,3,-30],[-94,L,-90]),b=farMereCover(vp);
    for(let i=0;i<p.length;i+=2){
      const x=p[i],z=p[i+1],w=vp[3]*x+vp[7]*L+vp[11]*z+vp[15];
      const coord=k=>.5+.5*(vp[k]*x+vp[4+k]*L+vp[8+k]*z+vp[12+k])/w;
      assert(coord(0)>=b[0]&&coord(0)<=b[2]&&coord(1)>=b[1]&&coord(1)<=b[3]);
    }
    assert.equal(farMereCover(looking([-94,0,-90],[-102,L,-85])),null);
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
  // Reuse the solid cabin mesh for fittings, moving parts and sightlines.
  const timber=solid.merged();
  // The receiver and its fork must disappear with the rest of the telephone
  // during the empty-room event, even at their widest points.
  {
    const [lo,hi]=farBareBoxes.find(([a,b])=>HANDSET.every((q,j)=>q>a[j]&&q<b[j]));
    let checked=0;
    for(let i=0;i<timber.length;i+=12){
      if(timber[i+11]!==IRON&&timber[i+11]!==BRASS)continue;
      if(abs(timber[i]-HANDSET[0])>.2||abs(timber[i+1]-HANDSET[1])>.35||abs(timber[i+2]-HANDSET[2])>.2)continue;
      for(let j=0;j<3;j++)assert(timber[i+j]>lo[j]+.0001&&timber[i+j]<hi[j]-.0001,'Telephone outside empty-room mask');
      checked++;
    }
    assert(checked);
  }
  // Check low twigs by the cage and the higher fork beside the stack.
  // Both bark and windblown needles used to poke through the walls.
  for(const [a,m] of [[timber,BARK],[plants.merged(),FIR]])for(let i=0;i<a.length;i+=12){
    if(a[i+11]!==m||a[i+1]<=2.38)continue;
    const x=a[i],y=a[i+1],z=a[i+2];
    if(x>-3.4&&x<-1.78&&y<3.8&&z>-3.77&&z<1.32)assert.fail('Branch through the west wall or cage');
    if(y>5.28&&y<7.19-.87*abs(x)&&z>-5.82&&z<0)assert.fail('Branch below the roof');
    if(y>5.53&&y<7.2&&abs(x-2.595)<.44&&abs(z+3.568)<.44)assert.fail('Branch through the chimney');
  }
  // The broad shoulders of the pan and hood must overlap the glass
  // at both ends. A ring round the rim alone left daylight above it.
  {
    const saved=batch,panes=[],metal=[];
    try{
      batch={vertex(p,n,u,v,c,m){
        if(m===GLASS)panes.push(p);
        if(m===IRON&&abs(n[1])>.999)metal.push([p,n[1]]);
      }};
      aside(1,()=>driveLamp([0,0,0],1,false));
    }finally{batch=saved}
    for(const s of [-1,1]){
      const end=max(...panes.map(p=>s*p[1]));
      const radius=max(...panes.filter(p=>s*p[1]===end).map(p=>hypot(p[0],p[2])));
      assert(metal.some(([[x,y,z],n])=>s*n<0&&s*y<=end&&s*y>end-.025&&hypot(x,z)>=radius),
        'Daylight at the end of a gate lamp pane');
    }
  }
  // Check the three points of contact on the pitched woodpile hood.
  {
    const saved=batch;
    let pivot=Infinity,left=Infinity,right=-Infinity;
    try{
      batch={vertex([x,y,z],n,u,v,c,m){
        const gap=y-shelterBoard(x,z)[1]-.024;
        assert(gap>-.001,'Shears sunk into a board');
        if(m===IRON)pivot=min(pivot,gap);
        if(m===WOOD&&gap<.001){left=min(left,x);right=max(right,x)}
      }};
      aside(26042,roseShears);
    }finally{batch=saved}
    assert(pivot<.001&&right-left>.08,'Shears off the hood');
  }
  // When the room empties the boards stay put. Neither the tallest
  // logs, the runner fringe nor the turned stool may be left behind.
  {
    const masked=p=>farBareBoxes.some(([lo,hi])=>p.every((v,k)=>lo[k]<v&&v<hi[k]));
    for(const [lo,hi] of farBareBoxes)for(const {x,joint,tops} of roomPlanks){
      if(x+plankWidth/2<=lo[0]||x-plankWidth/2>=hi[0])continue;
      if(joint>lo[2])assert(tops[0]<lo[1],'Empty-room mask cuts floor');
      if(joint<hi[2])assert(tops[1]<lo[1],'Empty-room mask cuts floor');
    }
    for(const a of [0,stoolTurn]){
      const stool=actors.stool.stream.merged(),m=turnAbout(stoolAt,a);
      for(let i=0;i<stool.length;i+=12)
        assert(masked(transformPoint(m,stool.subarray(i,i+3))),'Stool outside empty-room mask');
    }
    let logs=0,fringe=0,clock=0;
    for(let i=0;i<timber.length;i+=12){
      const x=timber[i],y=timber[i+1],z=timber[i+2],m=timber[i+11];
      if(m===BARK&&x>2.5&&x<3.2&&y>1.2&&y<1.6&&z>-2.9&&z<-2.35)logs++;
      else if(m===CLOTH&&x>-1.9&&x<1.1&&y>.803&&y<.82&&z>-4&&z<-2.3)fringe++;
      else if(m===BRASS&&x>-3.2&&x<-2.98&&y>2.1&&y<3.6&&z>-4.1&&z<-3.6)clock++;
      else continue;
      assert(masked([x,y,z]),'Furniture outside empty-room mask');
    }
    assert(logs&&fringe&&clock);
  }
  // The rear bar's shadow follows its center through the full release
  // and closing path. A second shadow baked at the rest pose would linger.
  {
    const bar=actors.barredBar;
    assert(!bar.castShadow);
    for(const h of [0,.35,.5,.72,1,.72,.5,.35,0]){
      swingBarred(0,h);
      assert.deepEqual(barCenter,transformPoint(bar.model,barRest));
    }
  }

  // Hanging bats on both sides of the portal share a single instance
  // upload. The sign of the scale identifies each bat's home side.
  {
    let data,draws;
    const oldUpload=Stream.prototype.upload,noop=()=>{};
    const gl=new Proxy({
      bufferSubData(_,o,a,i,n){assert(n<=a.length);data=a.slice(i,i+n)},
      drawElementsInstanced(_,m,t,o,n){assert.equal(data.length,n*8);draws++}
    },{get:(obj,k)=>obj[k]||noop});
    let fly;
    try{
      Stream.prototype.upload=noop;
      fly=batFlock(gl,()=>noop);
    }finally{Stream.prototype.upload=oldUpload}
    for(const side of [0,1]){
      const eye=[-2.311,2.22,PORTAL.z+(side?-.003:.003)];
      const vp=product(perspective(1.119,16/9,.08,700),view(eye,add(eye,[.2,-.1,side?1:-1])));
      const planes=farFrustum(vp);
      data=null;draws=0;
      fly({eye,side,clock:1.3},planes,planes.concat(farThroughDoor(eye)));
      assert.equal(draws,1);
      assert(data.some((v,i)=>i%8===3&&Number(v<0)!==side),'No bats through the open portal');
    }
  }

  // Compare the grain phase of the boards left of the barred door.
  {
    const phase=shut=>{
      const a=threshold('backBoards',shut).stream.merged(),rows=[];
      for(let i=0;i<a.length;i+=12){
        if(a[i]>-2.9||a[i+1]>3||a[i+5]<.9||a[i+11]!==WOOD)continue;
        rows.push([a[i+1],a[i]+a[i+6],a[i+7]]);
      }
      return rows;
    };
    const shut=phase(true),open=phase(false);
    assert(shut.length&&open.length);
    for(const [y,s,t] of open)
      assert(shut.some(([h,u,v])=>h===y&&abs(u-s)<.00001&&v===t),'Back wall grain shifted on opening');
  }

  // The watcher through the boarded side window stops behind the
  // siding, even on the step forward.
  {
    const body=watcherPose(watcherSpots.WINDOW_5).body;
    const figure=actors.watcher.stream.merged();
    let toe=-Infinity;
    for(let i=0;i<figure.length;i+=12)if(figure[i+1]<.2){
      const p=transformPoint(body,figure.subarray(i,i+3));
      toe=max(toe,p[0]);
    }
    assert(toe>3.44&&toe<3.583,'Watcher shows through the siding under Window 5');
  }
  // Check both boards of each porch tread, directly below each nail.
  // A plain diagonal missed the front halves of the top two steps.
  {
    const mesh=timber,pins=[];
    for(let j=0;j<4;j++)for(const x of [-.92,.92])for(const dz of [-.1,.1])
      pins.push([x,.12+.16*j-.0465,3.25-.34*j+dz]);
    for(let i=0;i<indoorsEnd*12&&pins.length;i+=36){
      if(mesh[i+11]!==WOOD||mesh[i+4]<.9999||mesh[i+2]<1.9||mesh[i+2]>3.4)continue;
      const tri=[0,12,24].map(j=>[mesh[i+j],mesh[i+j+1],mesh[i+j+2]]);
      for(let j=pins.length-1;j>=0;j--){
        const p=pins[j];
        if(tri.every((v,k)=>abs(v[1]-p[1])<.003&&cross(sub(tri[(k+1)%3],v),sub(p,v))[1]>=0))
          pins.splice(j,1);
      }
    }
    assert.deepEqual(pins,[],'Unsupported porch tread');
  }
  // The slumped riding boot used to reach through the lining beside
  // the door. Keep its rim clear and the soles level with the planks.
  {
    const saved=batch,soles=[Infinity,Infinity];
    try{
      batch={vertex(p){
        const i=p[0]<1.145?0:1;
        soles[i]=min(soles[i],p[1]);
        assert(p[2]<-.348&&p[0]<1.308,'Boot through the lining or curtain post');
      }};
      aside(10336,wallBoots);
    }finally{batch=saved}
    for(let i=0;i<2;i++)assert(abs(soles[i]-roomPlanks[21+i].tops[1])<.001,'Boot off the floor');
  }
  // The front leaf has to clear both sills and the return of each
  // jamb. Sample the actual moving mesh through the entire sweep.
  {
    const leaf=actors.door.stream.merged();
    assert(leaf.length>0);
    for(let j=0;j<=16;j++){
      const a=j*doorSwing.open/16,m=turnAbout(doorHinge,a-doorRest);
      const axis=doorAxis(a),[tx,tz]=doorTip(a,axis);
      const tip=transformPoint(m,at(doorAxis(doorRest),norm([-.72,0,-.699]),doorSwing.length));
      assert(hypot(tx-tip[0],tz-tip[2])<.0001,'Picking plane lost the door');
      for(let i=0;i<leaf.length;i+=12){
        const [x,y,z]=transformPoint(m,[leaf[i],leaf[i+1],leaf[i+2]]);
        assert(y>.842&&y<3.115,'Front door clips sill or lintel');
        if(z<-.39||hypot(x-doorHinge[0],z-doorHinge[2])<.023)continue;
        assert(abs(x)<.576,'Front door clips jamb');
        if(z>=.074&&z<=.112)assert(abs(x)<.531,'Leaf cuts through door stop');
      }
    }
  }
  // The enamel must end inside its bezel. The pendulum should clear
  // the dial and follow the bob used by the anomaly director.
  {
    const [x,y,z]=clockFace;
    let rim=0;
    for(let i=0;i<timber.length;i+=12){
      if(timber[i+11]!==PAPER||abs(timber[i]-x)>.001)continue;
      const r=hypot(timber[i+1]-y,timber[i+2]-z);
      if(r>.21)continue;
      assert(r<.126,'Square backing protrudes beyond clock bezel');
      if(r>.12)rim++;
    }
    assert(rim>=48,'Missing cabin clock dial');
    const pendulum=actors.pendulum.stream.merged();
    let bob=false;
    for(let i=0;i<pendulum.length;i+=12){
      assert(pendulum[i+1]<y-.14&&pendulum[i+1]>2.35,'Pendulum clips bezel or sill');
      if(hypot(pendulum[i+1]-pendulumBob[1],pendulum[i+2]-pendulumBob[2])<.001)bob=true;
    }
    assert(bob,'Clock bob and observation target diverged');
  }
  function rayHit(a,b,data,material){
    const ray=sub(b,a),z0=min(a[2],b[2]),z1=max(a[2],b[2]),y0=min(a[1],b[1]),y1=max(a[1],b[1]);
    for(let i=0;i<data.length;i+=36){
      if(material!==undefined&&data[i+11]!==material)continue;
      if(max(data[i+2],data[i+14],data[i+26])<z0||min(data[i+2],data[i+14],data[i+26])>z1)continue;
      if(max(data[i+1],data[i+13],data[i+25])<y0||min(data[i+1],data[i+13],data[i+25])>y1)continue;
      const p=j=>[data[i+j],data[i+j+1],data[i+j+2]];
      const origin=p(0),e=sub(p(12),origin),f=sub(p(24),origin);
      const h=cross(ray,f),det=dot(e,h);
      if(abs(det)<1e-10)continue;
      const d=sub(a,origin),u=dot(d,h)/det;
      if(u<0||u>1)continue;
      const q=cross(d,e),v=dot(ray,q)/det;
      if(v<0||u+v>1)continue;
      const t=dot(f,q)/det;
      if(t>0&&t<1)return at(a,ray,t);
    }
    return null;
  }
  function clearRay(a,b,label,data=timber){
    const hit=rayHit(a,b,data);
    if(hit)assert.fail(label+' obstructed at '+hit.join(', '));
  }
  // The old projected plume vanished on the east side of the house
  // and could reappear on the ground when looking away from the flue.
  {
    const plume=actors.smoke.stream.merged();
    assert(actors.smoke.translucent&&!actors.smoke.castShadow);
    for(const z of [-4.4,-3.568,12]){
      const eye=[5.15,1.5,z],above=[2.62,7.98,-3.568];
      assert(rayHit(eye,above,plume,CHIMNEY_SMOKE),'Missing smoke at z = '+z);
    }
    for(let i=0;i<plume.length;i+=12)assert(plume[i+1]>7.3&&plume[i+8]>0);
  }
  // Test both ends and the centre of the door ornament against the
  // actual header and projecting trim from three standing positions.
  for(const x of [-.28,0,.28]){
    const eye=[x,2.247,1.34];
    assert(standable(x,eye[2]));
    for(const u of [-.29,0,.29])clearRay(eye,[u,3.404,.275],'Door sign');
  }
  // Project through the centre and both sides of each grown eye toward
  // the nearest trim. Use the same rotation and wall normal as eyeVS.
  {
    let marks;
    const upload=Stream.prototype.upload;
    try{
      Stream.prototype.upload=function(){marks=this.merged()};
      wallEyes(null,()=>{});
    }finally{Stream.prototype.upload=upload}
    assert.equal(marks.length,160*72);
    for(let i=0;i<marks.length;i+=72){
      const [x,y,z,u,,v,,,width,,tilt]=marks.subarray(i,i+11);
      const along=[u,0,v],out=cross(along,Y);
      for(const fraction of [-.34,0,.34]){
        const d=width*fraction;
        const target=at([x,y+d*sin(tilt),z],along,d*cos(tilt));
        clearRay(at(target,out,.26),target,'Wall eye '+i/72);
      }
    }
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
  // A vertical cut just outside the grout should meet stone on
  // all four sides. Check both widths of the chimney breast.
  {
    const x=2.595,z=-3.568;
    const stack=[...far.tiles.cells.values()].filter(c=>c.lo[0]<x+.62&&c.hi[0]>x-.62&&
      c.lo[2]<z+.62&&c.hi[2]>z-.62&&c.hi[1]>2).map(c=>c.stream.merged());
    for(const [y,w,d] of [[2.5,.985,1.068],[5.2,.758,.871]]){
      for(const axis of [X,Z])for(const s of [-1,1]){
        const p=at([x,y,z],axis,s*((axis===X?w:d)*.5+.001));
        assert(stack.some(a=>rayHit(p,at(p,Y,.9),a,ROCK)),'Loose chimney facing at '+p);
      }
    }
  }
  // The offerings at both portal stones used to stand in the grass.
  // Probe the actual slate under each group, including the low side
  // where drifting snow used to bury half the row.
  for(const [x,z] of [[3.366,-21.773],[-3.262,-22.47]]){
    const nearby=[...far.tiles.cells.values()].filter(c=>c.lo[0]<x+.51&&c.hi[0]>x-.51&&
      c.lo[2]<z+.14&&c.hi[2]>z-.14&&c.lo[1]<.35&&c.hi[1]>-.4).map(c=>c.stream.merged());
    const wax=Array(7).fill(Infinity);
    for(const a of nearby)for(let i=0;i<a.length;i+=12){
      if(a[i+11]!==CLOTH||abs(a[i]-x)>.458||abs(a[i+2]-z)>.124)continue;
      const j=Math.round((a[i]-x)/.133)+3;
      wax[j]=min(wax[j],a[i+1]);
    }
    for(let j=0;j<7;j++){
      assert(Number.isFinite(wax[j]),'Missing votive candle');
      const p=[x+(j-3)*.133,wax[j],z];
      assert(nearby.some(a=>rayHit(p,at(p,Y,-.014),a,SLATE)),'Votive candle off its step');
      for(const a of nearby)assert(!rayHit(at(p,Y,.31),p,a,SNOW),'Drift over the candles');
    }
    const low=min(...wax);
    for(const kit of far.kits)for(const site of kit.places){
      if(hypot(site.x-x,site.z-z)>2)continue;
      const r=site.rows;
      for(const lod of kit.lods){
        const a=lod.stream.merged();
        for(let i=0;i<a.length;i+=12)if(a[i+11]===GRASS){
          const atRow=j=>a[i]*r[j]+a[i+1]*r[j+1]+a[i+2]*r[j+2]+r[j+3];
          if(abs(atRow(0)-x)<.454&&abs(atRow(8)-z)<.125)
            assert(atRow(4)<low,'Grass through a candle cup');
        }
      }
    }
  }
  // A sightline across the cheeks of a buttress must meet stone
  // even in the joints between courses. Test without the standards.
  {
    const saved=batch,F=farSpire.floor;
    for(const deg of [67.5,112.5,247.5,292.5]){
      const along=dir(deg*PI/180+PI/2);
      let stone;
      try{
        batch=new Stream();
        aside(farSeed('spire/bedding/'+deg),()=>spireButtress(deg,F));
        stone=batch.merged();
      }finally{batch=saved}
      for(const [r,y0,y1] of [[3.73,.61,2.89],[3.18,3.55,6.1]]){
        for(let y=y0;y<y1;y+=.01){
          const p=spirePolar(r,deg,F+y);
          assert(rayHit(at(p,along,-.53),at(p,along,.53),stone,SLATE),'Open joint through buttress at '+p);
        }
      }
    }
  }
  // The stones lining the Spire's two doorways run on through both faces
  // of the wall. Ending in the planes of its dark core, their ends used
  // to flicker against the fill above each arch as the viewer moved.
  {
    const F=farSpire.floor,G=farSpire.gallery,centre=[farSpire.x,0,farSpire.z],saved=batch;
    const doors=spireOpenings(F,G).filter(o=>o.door);
    assert.equal(doors.length,2);
    for(const o of doors){
      const inner=1.5,outer=o.y0>=G-.01?1.95:2.36,n=spireN(o.k);
      let corners=[],faces=0;
      try{
        batch={vertex(p){
          corners.push(dot(sub(p,centre),n));
          if(corners.length<3)return;
          faces++;
          for(const wall of [inner,outer])
            assert(!corners.every(d=>abs(d-wall)<1e-4),'Spire doorway stone ends in the plane of the wall');
          corners=[];
        }};
        aside(farSeed('spire/reveal'+o.k),()=>spirePassage(o,outer,inner,F));
      }finally{batch=saved}
      assert(faces>300);
    }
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
  // The two door heads should read as continuous timber, including
  // where the frame changes thickness at either side of the reveal.
  {
    const floor=farFloorAt(63.7,-277.6,1e3);
    const station=[...far.tiles.cells.values()].filter(c=>c.lo[0]<65&&c.hi[0]>60.6&&c.lo[2]<-275&&c.hi[2]>-280)
      .map(c=>c.stream.merged());
    for(const x of [63.43,63.72,63.99]){
      for(const h of [.33,1.03,1.79])for(const a of station)
        clearRay([x,floor+h,-279.93],[x,floor+h,-275.29],'Waiting room doors',a);
      for(const z of [-279.6,-275.6]){
        const height=d=>{
          const p=[x,floor+2,z+d];
          const hit=station.map(a=>rayHit(p,at(p,Y,.1),a,PLASTER)).find(Boolean);
          assert(hit,'Missing lintel over waiting room door');
          return hit[1];
        };
        for(const d of [-.108,.108])assert(abs(height(d)-height(0))<.001,'Stepped door lining');
      }
    }
    // Stand against the booking wall. The near plane must stay
    // clear of the hanging uniform, even opposite either sleeve.
    for(const z of [-279.042,-278.781,-278.52])for(const a of station){
      const eye=[60.67+BODY,floor+1.42,z];
      clearRay(eye,at(eye,X,-.128),'Waiting room uniform',a);
    }
    // Small coals used to hover over an empty iron scuttle.
    for(let i=0;i<6;i++){
      const p=add([64.75,floor+.38,-276.95],mul(dir(.31+i*TAU/6),.12));
      assert(station.some(a=>rayHit(p,at(p,Y,-.15),a,CHAR)),'Hole in the coal scuttle');
    }
  }
  // Probe both sides of the old straight edge in the frozen pool.
  // The ice used to end in midair, 98 mm above the bed.
  {
    const tiles=[...far.tiles.cells.values()].filter(c=>c.lo[0]<129&&c.hi[0]>129&&c.lo[2]<-283&&c.hi[2]>-285)
      .map(c=>c.stream.merged());
    const levels=[-284.63,-283.96,-283.41].map(z=>{
      const p=[129,farGround(129,z),z];
      const ice=tiles.map(a=>rayHit(p,at(p,Y,.18),a,ICE)).find(Boolean);
      assert(ice,'Missing ice below trestle');
      return ice[1];
    });
    assert(max(...levels)-min(...levels)<.001,'Step in trestle pool');
  }
  // Look up beneath the water crane on the rising east ramp. The
  // bag and its trailing chain used to pass right through the eye.
  {
    const tiles=[...far.tiles.cells.values()].filter(c=>c.lo[0]<100.5&&c.hi[0]>98&&c.lo[2]<-281&&c.hi[2]>-281.4)
      .map(c=>c.stream.merged());
    for(const [x,z] of [[98.32,-281.15],[98.389,-281.164],[99.449,-281.166]]){
      const y=farFloorAt(x,z,1e3),p=[x,y+1.21,z];
      for(const mesh of tiles)clearRay(p,at(p,Y,.471),'Water crane headroom',mesh);
      if(x===98.32)assert(tiles.some(a=>rayHit(p,at(p,Y,1.13),a,ICE)),'Empty water crane hose');
    }
  }
  // Broken pole on the telegraph line, capped round its splinters.
  {
    const p=[-83,farGround(-83,-288.6)+1.81,-288.6];
    const cells=[...far.tiles.cells.values()].filter(c=>c.lo[0]<p[0]&&c.hi[0]>p[0]&&c.lo[2]<p[2]&&c.hi[2]>p[2]);
    assert(cells.some(c=>rayHit(p,at(p,Y,-.22),c.stream.merged(),END_GRAIN)),'Hollow telegraph stump');
  }
  // The lamp handle should lie below the eye at the pump shelf.
  {
    const p=[105.425,farFloorAt(105.425,-274.7,1e3)+1.32,-274.7];
    for(const c of far.tiles.cells.values())if(c.lo[0]<p[0]&&c.hi[0]>p[0]&&c.lo[2]<p[2]&&c.hi[2]>p[2])
      clearRay(p,at(p,Y,.2),'Lamp above the shelf',c.stream.merged());
  }
  let samples=0;
  // The missing stretch of rim exposes the stone under the ice.
  // Look down through the break, outside the edge of the frozen pool.
  {
    const [x,z]=burntFountain,y=farGround(x,z);
    const cells=[...far.tiles.cells.values()].filter(c=>c.lo[0]<x+1&&c.hi[0]>x-1&&c.lo[2]<z+1&&c.hi[2]>z-1);
    for(const a of [3.27,3.42,3.61,3.72]){
      const p=at([x,y+1.215,z],dir(a),.993);
      assert(cells.some(c=>rayHit(p,at(p,Y,-.056),c.stream.merged())),'Hole under the broken rim');
    }
  }
  // Crossing the treeline should leave both porch lanterns lit.
  for(const o of villageHouses)if(o.open){
    const kit=far.kits.find(k=>k.places.some(p=>p.x===o.x&&p.z===o.z));
    const p=[o.doorAt.a,2.28,o.d/2+.34];
    for(const {stream} of kit.lods)
      assert(rayHit(p,at(p,Z,.1),stream.merged(),LAMP),'Missing '+o.name+' door lamp');
  }
  // The glass stays aligned with the light seen through
  // the lane at the well, the apothecary's stall and the lych-gate.
  for(const [x,z,dx,dz] of [[...villageGreen,0,-.7],[...villageGreen,apothecary.x,apothecary.z+.45],[...villageYard.gate,0,0]]){
    const kit=far.kits.find(k=>k.places.length===1&&k.places[0].x===x&&k.places[0].z===z);
    const lamp=far.lights.find(l=>hypot(l.p[0]-x-dx,l.p[2]-z-dz)<.2);
    const p=sub(lamp.p,[x,kit.places[0].y,z]);
    for(const {stream} of kit.lods)
      assert(rayHit(p,at(p,Z,.15),stream.merged(),LAMP),'Missing hanging lantern');
  }
  // Inspect the assembled nave. A second rug laid over the runner
  // used to bury both borders and fight with their woven pattern.
  {
    const {x,z,F0}=villageChapelHouse;
    const kit=far.kits.find(k=>k.places.some(p=>p.x===x&&p.z===z));
    // Check the pale enamel and both dark hands on the belfry,
    // including the view from the far end of the spire path.
    for(const {stream} of kit.lods){
      const tower=stream.merged(),t=villageSteeple;
      for(const [x,y,m] of [[.146,.223,PAPER],[.219,-.084,IRON],[-.224,-.073,IRON]]){
        const p=[t.cx+x,13.85+y,t.z+.15];
        assert(rayHit(p,at(p,Z,-.121),tower,m),'Missing chapel clock');
      }
    }
    const a=kit.lods[0].stream.merged();
    let brocade=0;
    for(let i=0;i<a.length;i+=12)if(a[i+11]===BROCADE&&abs(a[i+2])<.48&&abs(a[i+1]-F0-.008)<.001)brocade++;
    assert(brocade>=6,'Missing nave runner');
    for(const x of [-5.22,-1.34,1.15])for(const z of [-.343,0,.343])
      clearRay([x,F0+.14,z],[x,F0+.0082,z],'Nave runner',a);
  }
  // The frozen surface sits below the rim of the sink. Nothing should
  // share its plane or fill the bowl under the pump spout.
  {
    const saved=batch;
    try{
      batch=new Stream();
      aside(314,villageSink);
      const a=batch.merged();
      let water=0;
      for(let i=0;i<a.length;i+=12)if(a[i+11]===ICE&&a[i+1]<1){
        assert(a[i+1]>.77&&a[i+1]<.84,'Ice outside sink');
        water=a[i+1];
      }
      assert(water,'Missing sink ice');
      for(let i=0;i<a.length;i+=36)if(a[i+11]!==ICE)
        assert(![1,13,25].every(j=>abs(a[i+j]-water)<.0001),'Slab coincides with sink ice');
      for(const x of [-.363,.34])clearRay([x,1.1,.05],[x,water+.0001,.05],'Sink bowl',a);
    }finally{batch=saved}
  }
  // A rounding error in the lap heights used to omit the course
  // above each sash and lintel. Probe just the weatherboard skin.
  for(const [z,side] of [[-279.6,-1],[-275.6,1]])for(const x of [61.62,63.7,65.8]){
    const y=-2.48+(x===63.7?2.25:2.65);
    const cells=[...far.tiles.cells.values()].filter(c=>c.lo[0]<=x&&c.hi[0]>=x&&c.lo[2]<z+.06&&c.hi[2]>z-.06);
    assert(cells.some(c=>rayHit([x,y,z+side*.05],[x,y,z+side*.03],c.stream.merged())),'Gap in station cladding');
  }
  // The goods van lining stops at the sliding door. Look through
  // both sides of the gap up to the cargo behind the opening.
  {
    const cells=[...far.tiles.cells.values()].filter(c=>c.lo[0]<89.4&&c.hi[0]>89&&c.lo[2]<-286.4&&c.hi[2]>-287.7);
    assert(cells.length);
    for(const c of cells)for(const x of [89.07,89.39])for(const y of [-1.95,-.52])
      clearRay([x,y,-286.4],[x,y,-287.7],'Van door',c.stream.merged());
  }
  // A wooden disk once hid all three dyes. Check through the centres
  // and toward the staves on both sides of each actual yard tub.
  {
    const o=villageHouses.find(h=>h.name==='weaver');
    const yard=far.kits.filter(k=>k.places.some(p=>p.x===o.x&&p.z===o.z)).map(k=>k.lods[0].stream.merged());
    for(const [kind,x,z,,r] of villageYardItems.weaver)if(kind==='tub'){
      for(const u of [-.56,0,.56]){
        const a=[x+r*u,.65,z+.04],b=[a[0],.28,a[2]];
        const ice=yard.map(data=>rayHit(a,b,data,ICE)).find(Boolean);
        assert(ice,'No frozen dye at '+x);
        for(const data of yard)clearRay(a,at(ice,Y,.001),'Lid over the dye',data);
      }
    }
  }
  // Look through the five gaps in the cottage grate. The recess must
  // continue behind the coals, then meet the dark fireback.
  {
    const saved=batch;
    try{
      batch=new Stream();
      aside(74,()=>villageRange(0));
      const data=batch.merged();
      for(let i=-2;i<=2;i++){
        const x=i*.052;
        clearRay([x,.55,.37],[x,.55,.18],'Kitchen grate',data);
        assert(rayHit([x,.55,.18],[x,.55,-.26],data,CHAR),'Missing fireback');
      }
    }finally{batch=saved}
  }
  // Daylight should not show through the masonry when the dry-stone
  // wall crosses a slope. The looser coping is above this test.
  {
    const saved=batch,ground=x=>x*.21;
    try{
      batch=new Stream();
      aside(882,()=>villageDryWall(4,ground,0));
      const wall=batch.merged();
      for(let x=.13;x<4;x+=.21)for(let h=.12;h<1;h+=.16){
        const y=ground(x)+h;
        assert(rayHit([x,y,-.4],[x,y,.4],wall,ROCK),'Daylight in the churchyard wall');
      }
    }finally{batch=saved}
  }
  // Follow the visible side of each outside chimney up from the street.
  // A gap between the breast, its shoulder and the stack used to leave
  // the weaver's stonework hanging six centimetres clear of the base.
  for(const house of villageHouses)for(const {side} of house.chimneys||[]){
    if(!side)continue;
    const spans=[],saved=batch;
    try{
      let tri=[];
      batch={vertex(p,n){
        tri.push([p,n]);
        if(tri.length<3)return;
        if(tri.every(([q,v])=>v[0]*side>.9999&&q[0]*side>house.w/2+.1)){
          const ys=tri.map(([q])=>q[1]);
          spans.push([min(...ys),max(...ys)]);
        }
        tri=[];
      }};
      aside(37,()=>villageChimneys(house,0));
    }finally{batch=saved}
    let h=0;
    for(const [lo,hi] of spans.sort((a,b)=>a[0]-b[0])){
      if(lo>h+.002)break;
      h=max(h,hi);
    }
    assert(h>=villageRoofShape(house).R,house.name+' outside chimney has a gap at '+h);
  }
  // Even on the last step, the spindles must run from solid timber into
  // the sloping grip. Sample the diagonal normals of the round shafts to
  // recover their centre lines, ignoring the rectangular collars.
  for(const house of villageHouses.filter(h=>h.open)){
    const {name,F0,F1}=house;
    const {stairX:x,stairTop:top,stairZ:[z0,z1],risers:n,going:g}=name==='hall'?villageHallPlan:villageCottagePlan;
    const d=Math.sign(top-x),rise=(F1-F0)/n,foot=x-d*.04,pins=new Map(),saved=batch;
    try{
      batch={vertex(p,normal){
        if(abs(normal[1])>.0001||abs(normal[0]*normal[2])<.01)return;
        const [u,y,v]=at(p,normal,-.016),key=Math.round(u*1000);
        const pin=pins.get(key)??{u,v,lo:y,hi:y};
        pin.lo=min(pin.lo,y);pin.hi=max(pin.hi,y);pins.set(key,pin);
      }};
      aside(17,()=>villageStairs(x,d,z0,z1,F0,n,rise,g,villageWood.oak(),z1));
    }finally{batch=saved}
    assert.equal(pins.size,2*(n-1),name+' stair spindle count');
    for(const {u,v,lo,hi} of pins.values()){
      const tread=F0+(1+floor((u-x)*d/g))*rise;
      const grip=mix(F0+1.02,F1+.9,(u-foot)/(top-foot));
      assert(v>z0+.016&&v<z1-.016&&lo<=tread&&lo>tread-.036,name+' spindle off tread');
      assert(abs(hi-grip)<.025,name+' spindle misses handrail');
    }
  }
  // Snow belongs to individual plank ends. Keep the footway and
  // the two exposed breaks in the suspension bridge unobstructed.
  {
    const F=PW_BRIDGE,ends=new Set();
    for(const c of far.tiles.cells.values()){
      if(c.lo[0]>F.c[0]+4||c.hi[0]<F.c[0]-4||c.lo[2]>F.c[1]+4||c.hi[2]<F.c[1]-4)continue;
      const a=c.stream.merged();
      for(let i=0;i<a.length;i+=12){
        if(a[i+11]!==SNOW)continue;
        const [s,l]=pwLocal(F,a[i],a[i+2]);
        if(abs(s)>3||abs(l)>.77)continue;
        const k=Math.round((s+4.79)/.22),centre=.22*k-4.79;
        const deck=farFloorAt(...pwAt(F,centre,0),1e3);
        if(abs(a[i+1]-deck)>.12)continue;
        assert(abs(s-centre)<.101&&abs(l)>.423,'Bridge snow overhang');
        assert(k!==27&&(k!==15||l>0),'Snow spans a broken plank');
        ends.add(Math.sign(l));
      }
    }
    assert.equal(ends.size,2,'Missing snow at the bridge nets');
  }
  // The chapel's deeply recessed joints still have masonry behind
  // them. Probe between the rolls, clear of both edge mouldings.
  {
    const arch=[-104.25,farMere.level+3.16,-97.8],u=dir(-.498),n=cross(u,Y);
    const cells=[...far.tiles.cells.values()].filter(c=>c.lo[0]<-100&&c.hi[0]>-109&&c.lo[2]<-95&&c.hi[2]>-101);
    const radius=4.08+.24;
    for(const side of [-1,1])for(let i=1;i<11;i++){
      const t=i/11*Math.acos(2.04/radius);
      const p=at(at(arch,Y,radius*sin(t)),u,side*(radius*cos(t)-2.04));
      assert(cells.some(c=>rayHit(at(p,n,-.38),at(p,n,.38),c.stream.merged(),ROCK)),'Open joint in the Mere arch');
    }
  }
  // A steep half-metre cell can be dry at one end and too deep
  // to freeze at the other. The shelf between still bears weight.
  {
    const cells=[...far.tiles.cells.values()].filter(c=>c.lo[0]<-88&&c.hi[0]>-109&&c.lo[2]<-59&&c.hi[2]>-108);
    const surface=(x,z,m)=>{
      for(const c of cells){
        if(x<c.lo[0]||x>c.hi[0]||z<c.lo[2]||z>c.hi[2])continue;
        const hit=rayHit([x,farMere.level+.3,z],[x,farMere.level,z],c.stream.merged(),m);
        if(hit)return hit[1];
      }
    };
    for(const [x,z] of [[-92.13,-105.63],[-97.99,-104.77],[-91.65,-95.29]]){
      assert(farMereOnIce(x,z));
      assert(abs(surface(x,z,ICE)-farMere.level-.04)<.003,'Missing shelf of ice round the island');
    }
    // The banks behind the boathouse meet on two different grids.
    assert(abs(surface(-107.001,-62.51,SNOW)-surface(-106.999,-62.51,SNOW))<.002,'Split drift beside the boathouse');
  }

  // Root vertices in the Mere's unshadowed reed and sedge meshes.
  // Test the actual banks under the spread of each clump, since
  // seating its centre alone can leave its downhill blades in air.
  {
    let rooted=0;
    const [x0,x1,z0,z1]=farMere.box;
    const outside=({x,z})=>x<x0-2||x>x1+2||z<z0-2||z>z1+3;
    for(const kit of far.kits){
      if(kit.shadow||!kit.places.length||kit.places.some(outside))continue;
      const a=kit.lods[0].stream.merged();
      for(let i=0;i<a.length;i+=12){
        if(a[i+11]!==GRASS||a[i+7]!==0||a[i+1]>.13)continue;
        for(const {rows:r} of kit.places){
          const world=j=>r[j]*a[i]+r[j+1]*a[i+1]+r[j+2]*a[i+2]+r[j+3];
          assert(world(4)<=max(farMere.level,farGround(world(0),world(8)))+.003,'Floating blade at the Mere');
          rooted++;
        }
      }
    }
    assert(rooted,'No roots at the Mere');
  }
  // The shawl must clear both edges of the back rail. Test the high
  // fold and the hollow beside it from above.
  {
    const [x,,,z]=farMere.jetty,along=dir(.3),across=cross(along,Y);
    const top=[x+.8,farMere.deck+.91,z+2.1],cells=[...far.tiles.cells.values()];
    for(const d of [.14,.21,.28,.327])for(const t of [.184,.2,.216]){
      const p=at(at(top,along,d),across,t);
      assert(cells.some(c=>p[0]>=c.lo[0]&&p[0]<=c.hi[0]&&p[2]>=c.lo[2]&&p[2]<=c.hi[2]&&
        rayHit(at(p,Y,.04),p,c.stream.merged(),BROCADE)),'Shawl clipped by the jetty bench');
    }
  }
  // The compass needle points at the island tree and is visible
  // from the workbench without looking through the hanging lantern.
  {
    const [x,z]=farMere.boathouse,eye=[x-.93,farMere.deck+1.53,z+2.61];
    const centre=[x-.987,farMere.deck+.989,z+3.777];
    const toward=[farMere.island[0]-.5-centre[0],0,farMere.island[1]+.6-centre[2]];
    const tip=at(centre,norm(toward),.114);
    let found=false;
    for(const c of far.tiles.cells.values()){
      if(c.lo[0]>x||c.hi[0]<x-1.3||c.lo[2]>z+4||c.hi[2]<z+2.5)continue;
      const a=c.stream.merged();
      for(let i=0;i<a.length;i+=12)if(a[i+11]===IRON&&a[i+8]>2*a[i+9]&&
        hypot(a[i]-tip[0],a[i+1]-tip[1],a[i+2]-tip[2])<.001)found=true;
      for(const p of [tip,at(centre,Y,.01)])clearRay(eye,at(p,Y,.002),'Compass',a);
    }
    assert(found,'Compass bearing');
  }
  // Follow the moored boat's real heel and trim. A loose floe in
  // the hull used to show through the thwarts above a flooded bilge.
  {
    const {x,z}=farMere.mooring,L=farMere.level;
    const moored=p=>p.x===x&&p.z===z;
    const boat=far.kits.find(k=>k.places.some(moored));
    assert(boat,'Missing boat at the jetty');
    const r=boat.places.find(moored).rows,a=boat.lods[0].stream.merged();
    let ice=0;
    for(let i=0;i<a.length;i+=12)if(a[i+11]===ICE){
      const y=a[i]*r[4]+a[i+1]*r[5]+a[i+2]*r[6]+r[7];
      assert(y>L+.015,'Water showing through the bilge');
      ice++;
    }
    assert(ice,'Missing bilge ice');
    for(const c of far.tiles.cells.values()){
      if(c.lo[0]>x+.3||c.hi[0]<x-.3||c.lo[2]>z+1.55||c.hi[2]<z-1.55)continue;
      for(const d of [-1.45,-.73,0,.73,1.45])
        clearRay([x,L+.101,z+d],[x,L+.003,z+d],'Ice inside the moored boat',c.stream.merged());
    }
  }
  // The two abutment caps must stay under the deck, including at
  // the centre of the track where the rails leave an unobstructed gap.
  for(const x of [114,142]){
    const z=farRail.lineZ(x),y=farRail.bed(x)+.06;
    const cells=[...far.tiles.cells.values()].filter(c=>c.lo[0]<=x&&c.hi[0]>=x&&c.lo[2]<=z&&c.hi[2]>=z);
    assert(cells.length);
    for(const c of cells)clearRay([x,y+.135,z],[x,y+.003,z],'Trestle abutment',c.stream.merged());
  }
  // Walk every nosing in both directions. Check the real mesh as well as
  // the collision ring so a misplaced handrail or lamp cannot span the stair.
  {
    const S=farSpire,F=S.floor,G=S.gallery;
    const cells=[...far.tiles.cells.values()].filter(c=>c.lo[0]<S.x+2&&c.hi[0]>S.x-2&&
      c.lo[2]<S.z+3&&c.hi[2]>S.z-6);
    function shaftRay(a,b,name){
      for(const c of cells)if(min(a[1],b[1])<=c.hi[1]&&max(a[1],b[1])>=c.lo[1])
        clearRay(a,b,name,c.stream.merged());
    }
    for(const up of [true,false]){
      let feet=up?F:G;
      for(let i=0;i<S.steps*3;i++){
        const j=up?i:S.steps*3-1-i;
        const [x,,z]=spirePolar(.887,S.start+(j+.5)*120/S.perTurn,0);
        assert(farStandable(x,z,feet),'Spire stair blocked');
        feet=farFloorAt(x,z,feet);
        assert(abs(feet-F-S.rise*(1+floor(j/3)))<.001,'Spire tread height');
        if(up&&j%3===1)shaftRay([x,feet+.235,z],[x,feet+1.78,z],'Stair headroom');
        samples++;
      }
    }
    for(const k of [2,6])for(const s of [-.309,0,.309]){
      const h=(k===2?F:G)+1.52;
      shaftRay(spireFace(k,1.37,s,h),spireFace(k,2.81,s,h),'Spire passage');
    }
    // Look obliquely through the outer lip of the newel, on the
    // opposite side from each tread. The drums must seat together.
    for(const j of [16,38,72,104]){
      const h=F+j*S.rise,t=S.start+j*360/S.perTurn+180;
      const a=spirePolar(.218,t,h+.006),b=spirePolar(.169,t,h-.006);
      assert(cells.some(c=>rayHit(a,b,c.stream.merged())),'Gap between stair drums');
    }
    const eye=spireFace(6,2.47,0,G+1.6);
    shaftRay(eye,at(eye,farMoon,3.1),'Armillary sight line');
  }
  // Check the ceiling at the eave and ridge separately. A flat volume
  // extending to ridge height darkened the snow above the little window.
  {
    const [x,z]=PW.shelter;
    const roof=far.rooms.find(r=>x>r.lo[0]&&x<r.hi[0]&&z>r.lo[2]&&z<r.hi[2]);
    const ceiling=d=>roof.hi[1]-abs(dot([x,z+d,1],roof.pitch));
    const F=farFloorAt(x,z,1e3);
    assert(abs(ceiling(0)-(F+3.01))<.005);
    for(const side of [-1,1])assert(abs(ceiling(side*1.8)-(F+1.86))<.005);
    // The snow can hide a missing roof. Check that the actual boards
    // follow the room's pitch from the ridge to both eaves.
    const cells=[...far.tiles.cells.values()].filter(c=>c.lo[0]<x+2&&c.hi[0]>x-2&&c.lo[2]<z+2&&c.hi[2]>z-2);
    for(const u of [-1.6,1.6])for(const d of [-1.9,-.8,-.05,.05,.8,1.9]){
      const p=[x+u,ceiling(d),z+d];
      assert(cells.some(c=>rayHit(p,at(p,Y,.044),c.stream.merged(),SHINGLE)),'Missing shelter roof');
    }
    // Both pipe bands turn in and meet the flue at the lower edge.
    for(const h of [1.56,3.21]){
      const p=[x-1.25+.068,F+h,z-1.05];
      assert(cells.some(c=>rayHit(at(p,Y,-.004),at(p,Y,.004),c.stream.merged(),IRON)),'Detached stovepipe band');
    }
    const lip=[x-1.8631,F+1.36,z+.374];
    assert(cells.some(c=>rayHit(lip,at(lip,Y,.004),c.stream.merged(),IRON)),'Detached lid on the middle tin');
    for(const room of far.rooms)assert(room.pitch.length===3&&room.pitch.every(Number.isFinite));
  }
  // Keep the lowest stem in each level of bracken and every grass
  // blade in contact with the soil, including the steeper slopes.
  for(const kit of [PW.plants.bracken,...PW.plants.tussocks])for(const lod of kit.lods){
    const a=lod.stream.merged();
    let roots=0,low=Infinity;
    for(let i=0;i<a.length;i+=12)low=min(low,a[i+1]);
    for(let i=0;i<a.length;i+=12){
      if(a[i+11]!==GRASS||(kit===PW.plants.bracken?a[i+1]!==low:a[i+7]!==0))continue;
      for(const {rows:r} of kit.places){
        const world=j=>r[j]*a[i]+r[j+1]*a[i+1]+r[j+2]*a[i+2]+r[j+3];
        assert(world(4)<=farGround(world(0),world(8))+.003,'Floating blade in the Pale Wood');
        roots++;
      }
    }
    assert(roots,'Missing Pale Wood stem roots');
  }
  // Probe the tilted litter at both distances, including the leaves
  // near the edge of each patch. Keep the heels grounded and the
  // blades above the surface even where the trail changes slope.
  for(const [level,lod] of PW.plants.litter.lods.entries()){
    const a=lod.stream.merged(),stride=36*(level?2:6);
    let leaves=0,show=0;
    for(let i=0;i<a.length&&a[i+11]===GRASS;i+=stride){
      for(const {rows:r} of PW.plants.litter.places){
        const gap=k=>{
          const p=j=>r[j]*a[k]+r[j+1]*a[k+1]+r[j+2]*a[k+2]+r[j+3];
          return p(4)-farGround(p(0),p(8));
        };
        assert(gap(i)<.001,'Loose leaf above the birch trail');
        for(let j=i+12;j<i+stride;j+=12)if(gap(j)>0){show++;break}
        leaves++;
      }
    }
    assert(show>leaves*.92,'Buried leaf litter in the Pale Wood');
  }
  // Dead grass at the ravine hangs from the torn edge of the turf.
  // Probe actual triangles around the bridge because the height field
  // turns under the ledge.
  {
    const near=[...far.tiles.cells.values()].filter(c=>c.lo[0]<9&&c.hi[0]>-9&&c.lo[2]<-192&&c.hi[2]>-217);
    const data=near.map(c=>({lo:c.lo,hi:c.hi,t:c.stream.merged()}));
    let found=0;
    for(const {t:a} of data)for(let i=0;i<a.length;i+=36){
      if(a[i+11]!==GRASS||abs(a[i])>8||abs(a[i+2]+204)>10||a[i+1]-a[i+25]<.07)continue;
      if(a[i+7]!==0||a[i+19]!==0||a[i+31]!==1)continue;
      const p=[0,1,2].map(j=>(a[i+j]+a[i+j+12])*.5);
      assert(data.some(({lo,hi,t})=>p[0]>=lo[0]-.01&&p[0]<=hi[0]+.01&&p[2]>=lo[2]-.01&&p[2]<=hi[2]+.01&&
        (rayHit(at(p,Y,-.003),at(p,Y,.003),t,MOSS)||
        rayHit(at(p,Z,-.003),at(p,Z,.003),t,MOSS))),'Loose tuft on the ravine lip');
      found++;
    }
    assert(found,'No tufts on the ravine lip');
  }
  // At the far west wall, the ice rides over the gravel hump
  // before it disappears beneath the lintel.
  {
    const {x,z,a}=pwCave();
    for(const u of [x-.3,x-a]){
      const p=[u,farGround(u,z)+.01,z];
      assert([...far.tiles.cells.values()].some(c=>c.lo[0]<=u&&c.hi[0]>=u&&c.lo[2]<=z&&c.hi[2]>=z&&
        rayHit(p,at(p,Y,.45),c.stream.merged(),ICE)),'Buried ice at ravine cave');
    }
  }
  // Sample the edge of the spring and confirm that the actual ice lip
  // is exposed all around the pool, including on the bank by the pail.
  {
    const [x,z]=PW.spring,y=farGround(x,z);
    let lip=0;
    for(const c of far.tiles.cells.values()){
      if(c.lo[0]>x+1||c.hi[0]<x-1||c.lo[2]>z+1||c.hi[2]<z-1)continue;
      const a=c.stream.merged();
      for(let j=0;j<a.length;j+=12){
        if(a[j+11]!==ICE||hypot(a[j]-x,a[j+2]-z)>.94||a[j+1]-y>.41)continue;
        assert(a[j+1]>farGround(a[j],a[j+2]),'Buried ice at spring');
        lip++;
      }
    }
    assert(lip>128,'Missing spring lip');
  }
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
    const {o,point,across,front:normal}=vigilFrame(...site);
    assert(farBlocked(o[0],o[2],o[1]),'Missing shrine collision on '+site[0]);
    const [x,,z]=point(0,0,1.65);
    assert(farStandable(x,z,farGround(x,z)),'Cannot approach '+site[0]+' shrine');
    // Keep the enamel visible around the entire device. In the
    // wheel, two fine strokes cross the outer band near the rim.
    const cells=[...far.tiles.cells.values()].filter(c=>c.lo[0]<o[0]+1&&c.hi[0]>o[0]-1&&
      c.lo[2]<o[2]+1&&c.hi[2]>o[2]-1).map(c=>c.stream.merged());
    for(let j=0;j<24;j++){
      const a=(j+.5)*TAU/24,x=.219*cos(a),y=1.794+.219*sin(a);
      assert(cells.some(c=>rayHit(point(x,y,.137),point(x,y,.111),c,LAMP)),'Broken shrine ring at '+site[3]);
    }
    // Both votive flames still use the mist and lamp response of
    // the far country. No light should appear on the spent wicks.
    const burning=new Set();
    for(const a of cells)for(let i=0;i<a.length;i+=12){
      if(a[i+11]!==LAMP)continue;
      const q=sub(a.subarray(i,i+3),o),k=dot(q,normal);
      if(k>.149&&k<.339&&q[1]>1.264&&q[1]<1.53)
        burning.add(Math.round((dot(q,across)+.239)/.112));
    }
    assert.deepEqual([...burning].sort(),[1,4],'Wrong votive flames on '+site[3]);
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
    if(build===boatCradle){
      // The last strake rakes out furthest. The pale caps must
      // still cover the outer corners of both tarred stems.
      const cells=[...far.tiles.cells.values()].filter(c=>c.lo[0]<f.x+3&&c.hi[0]>f.x-3&&
        c.lo[2]<f.z+3&&c.hi[2]>f.z-3).map(c=>c.stream.merged());
      for(const end of [-1,1])for(const edge of [-1,1]){
        const p=f.p(end*(2.678+.09),1.826,edge*.0945);
        assert(cells.some(c=>rayHit(at(p,Y,.01),at(p,Y,.06),c,WOOD)),'Exposed end of the boat stem');
      }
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
