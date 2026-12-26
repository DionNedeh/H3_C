'use strict';
// Each foliage layer is grown on a blank alpha mask. UV origin is the stem.
function foliageMaps(gl){
  const canvas=document.createElement('canvas'),s=512;
  canvas.width=canvas.height=s;
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY,10,gl.RGBA8,s,s,4);
  seed=463;
  // Averaged alone, the smaller sizes of a picture close the gaps between its needles until
  // a far bough is one flat patch. Each size is thinned to the share of level 0 that passes
  // the shaders' cutoff (plant() in lighting.js). That means reading the canvas, which some
  // browsers answer with made-up pixels for privacy. There even a blank one reads as painted,
  // and the driver's own averages have to do.
  const legible=!ctx.getImageData(0,0,16,16).data.some(v=>v);
  // The first mip is half the canvas width, and later levels fit in the same scratch space.
  const averages=legible?new Uint8Array((s/2)**2*4):null;
  const upload=averages&&new Uint8Array(averages.length);
  const tally=legible?new Uint32Array(256):null;
  const coverage=legible?new Uint8Array(256):null;
  function save(layer){
    const cutoff=255*(layer?.35:.222),put=(level,n,texels)=>
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,level,0,0,layer,n,n,1,gl.RGBA,gl.UNSIGNED_BYTE,texels);
    put(0,s,canvas);
    if(!legible){ctx.clearRect(0,0,s,s);return}
    let from=ctx.getImageData(0,0,s,s).data,share=0;
    for(let i=3;i<from.length;i+=4)if(from[i]>=cutoff)share++;
    share/=s*s;
    for(let level=1,n=s/2;n;level++,n>>=1){
      const bytes=n*n*4,row=n*8;
      tally.fill(0);
      // Compact the preceding mip in place. Each output pixel lies at or before
      // the first input pixel it samples, so no future samples are overwritten.
      for(let y=0,k=0;y<n;y++)for(let x=0,i=y*2*row;x<n;x++,i+=8,k+=4){
        for(let c=0;c<4;c++){
          const j=i+c;
          averages[k+c]=(from[j]+from[j+4]+from[j+row]+from[j+row+4]+2)>>2;
        }
        tally[averages[k+3]]++;
      }
      let at=255,passed=0;
      while(at>1&&(passed+=tally[at])<share*n*n)at--;
      const thin=min(1.3,cutoff/at);
      for(let a=0;a<256;a++)coverage[a]=min(255,Math.ceil(a*thin));
      const mip=averages.subarray(0,bytes);
      upload.set(mip);
      for(let k=3;k<bytes;k+=4)upload[k]=coverage[mip[k]];
      put(level,n,upload.subarray(0,bytes));from=averages;
    }
    ctx.clearRect(0,0,s,s);
  }
  function stroke(x,y,a,b,w,g){
    ctx.strokeStyle='rgb('+g+','+g+','+g+')';ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
  }
  function frond(x,y,X1,Y1,w,deep){
    const a=atan2(Y1-y,X1-x),l=hypot(X1-x,Y1-y);
    stroke(x,y,X1,Y1,w,deep>0?83:126);
    let K=deep===2?11:deep===1?7:floor(l*.34);
    for(let j=0;j<K;j++)for(let d of [1,-1]){
      let t=(j+rnd(.2,.967))/K,f=a+d*rnd(.38,1.49),u=mix(x,X1,t),v=mix(y,Y1,t);
      // Leave air between the sprays. A dense fringe of opaque needles
      // used to merge into a flat straight edge in the smaller mip levels.
      let r=deep===2?rnd(73,208)*pow(1-t,.66):deep===1?rnd(22,58)*(1-.714*t):rnd(5,17);
      if(deep)frond(u,v,u+r*cos(f),v+r*sin(f),w*.42,deep-1);
      else stroke(u,v,u+r*cos(f),v+r*sin(f),rnd(.83,1.74),rnd(111,255));
    }
  }
  frond(256,0,253,487,9,2);save(0);
  function leaf(x,y,t,h,w){
    ctx.save();ctx.translate(x,y);ctx.rotate(t);
    // A pinched tip, asymmetric teeth, a dark midrib and six pairs
    // of veins. These are drawn once in the same cutout texture.
    const g=floor(rnd(94,245));
    const arc=(s,f)=>w*s*pow(max(0,sin(f*PI)),.81)*(.49+.18*(.5-f)*s);
    const bow=f=>sin(f*PI)*w*.16*cos(t*13);
    for(const s of [-1,1]){
      ctx.beginPath();ctx.moveTo(0,0);
      for(let j=1;j<=12;j++){
        const f=j/12;
        ctx.lineTo(bow(f)+arc(s,f)*(j%2?1:.87),f*h);
      }
      for(let j=5;j>=0;j--)ctx.lineTo(bow(j/6),h*j/6);
      const c=floor(g*(s>0?1:.77));
      ctx.fillStyle='rgb('+c+','+c+','+c+')';
      ctx.fill();
      if(h>48)for(let j=1;j<=6;j++){
        const f=j*.12,k=f+.132;
        stroke(bow(f),h*f,bow(k)+arc(s,k)*.83,h*k,.96,floor(g*.59));
      }
    }
    for(let j=0;j<6;j++)
      stroke(bow(j/6),j*h/6,bow((j+1)/6),(j+1)*h/6,1.7-.17*j,79);
    ctx.restore();
  }
  for(let k=0;k<5;k++){
    let end=rnd(96,405),ht=rnd(304,494);
    for(let i=0;i<19;i++){
      let t=i/19,u=mix(256,end,t*t),v=ht*t,q=(i+1)/19;
      stroke(u,v,mix(256,end,q*q),ht*q,4*(1-t)+1,182);
      // Narrow leaves with daylight between them: broad ones closed into one green shield.
      if(i>2)for(let d of [-1,1])leaf(u,v,d*rnd(.63,1.45),rnd(58,136)*(1.22-.93*t),rnd(8,19)*(1.21-.861*t));
    }
  }
  save(1);
  for(let i=-1;i<=1;i++){
    let x=259+i*81,y=rnd(314,449)-abs(i)*36;stroke(256,0,x,y,6,98);
    for(let j=0;j<8;j++){
      let t=rnd(.172,.97),f=atan2(y,x-256)+rnd(-1.34,1.34),a=mix(256,x,t),b=t*y;
      let e=a+cos(f)*98,h=b+sin(f)*91;stroke(a,b,e,h,2,119);
      for(let u=0;u<5;u++){
        let q=rnd(.238,1);
        leaf(mix(a,e,q),mix(b,h,q),f-PI*.5+rnd(-1.3,1.3),rnd(21,44),rnd(13,36));
      }
    }
  }
  save(2);
  // A pine far off in the mist: tiers of drooping limbs with air between them, shorter
  // toward the top, a few long since broken away. The card it is shown on is about a third
  // as wide as it is high, so every upright measure here is drawn that much smaller.
  const low=.31;
  for(let j=0;j<16;j++)stroke(256,j*32,256,min(511,j*32+33),15-.8*j,87);
  for(let v=rnd(28,44);v<504;v+=rnd(13,31)*(1.1-.0014*v)){
    const t=v/511,spread=(12+236*pow(1-t,.8))*rnd(.55,1);
    for(const a of [-1,1])for(let k=0;k<3;k++){
      if(rnd()<.16)continue;
      const L=spread*rnd(.35,1),sag=rnd(.1,.5)*L*low,y=v+rnd(-4,4),bow=q=>y-sag*q*(1.45-.62*q);
      for(let j=0;j<6;j++)stroke(256+a*L*j/6,bow(j/6),256+a*L*(j+1)/6,bow((j+1)/6),1.7-.2*j,92);
      // Sprays hang in clumps along the limb, each a shaggy tuft of its own.
      for(let j=0,n=3+floor(L/26);j<n;j++){
        const q=(j+rnd(.2,1))/n,x=256+a*L*q,w=bow(q),r=(13+27*(1-t))*rnd(.55,1.1)*(1.2-.5*q);
        for(let i=0;i<13;i++){
          const f=rnd(-.3,1.8),l=r*rnd(.35,1),u=x+a*rnd(-.35,.35)*r;
          stroke(u,w,u+a*l*cos(f)*.9,w-l*sin(f)*low,rnd(1,2.3),rnd(103,216));
        }
      }
    }
  }
  save(3);
  if(!legible)gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return tex;
}

// Draw cracks only once in the spare red channel of the pane grime. The
// blue channel holds separate pockets of trapped air under the surface.
function paintIce(ctx,h){
  ctx.save();ctx.translate(h,h);
  ctx.beginPath();ctx.rect(0,0,h,h);ctx.clip();
  ctx.globalCompositeOperation='lighter';
  ctx.lineCap='round';
  function vein(x,y,angle,len,width,branches){
    const steps=Math.ceil(len/11);
    for(let i=0;i<steps;i++){
      angle+=rnd(-.23,.23);
      const a=angle+rnd(-.29,.29),s=rnd(7,14);
      ctx.lineWidth=width*(1-i/steps*.76);
      ctx.strokeStyle='rgba(255,0,0,'+rnd(.39,.78)+')';
      ctx.beginPath();ctx.moveTo(x,y);x+=cos(a)*s;y+=sin(a)*s;ctx.lineTo(x,y);ctx.stroke();
      if(branches&&rnd()<.17)vein(x,y,a+pick([-1,1])*rnd(.48,1.32),len*rnd(.16,.34),width*.56,branches-1);
    }
  }
  for(const [x,y,count,size] of [[161,172,6,185],[355,326,5,148],[378,68,3,83]]){
    for(let i=0;i<count;i++)vein(x,y,i*TAU/count+rnd(-.3,.3),size*rnd(.58,1.36),rnd(1.6,3.2),2);
  }
  for(let i=0;i<46;i++){
    const x=rnd(32,480),y=rnd(32,480);
    for(let j=0;j<14;j++){
      const r=rnd(.5,3.2);
      ctx.fillStyle='rgba(0,0,255,'+rnd(.17,.54)+')';
      ctx.beginPath();ctx.ellipse(x+rnd(-9,9),y+rnd(-26,26),r,r*.68,-.51,0,TAU);ctx.fill();
    }
  }
  ctx.restore();
}

// Four painted quarters of one atlas. The sketch, clock and mirror share
// their texture with window grime, enamel, damask and frozen water.
function propAtlas(gl){
  const canvas=document.createElement('canvas'),s=1024,h=512;
  canvas.width=canvas.height=s;
  const ctx=canvas.getContext('2d');
  const ink=(a,w=2)=>{ctx.strokeStyle='rgba(38,30,24,'+a+')';ctx.lineWidth=w};
  const line=pts=>{ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()};
  aside(9013,()=>{
    // Paper: the pond, a ring of trees, the cabin as a square, and a path that stops at a cross.
    ctx.save();ctx.beginPath();ctx.rect(0,0,h,h);ctx.clip();
    ctx.fillStyle='rgb(236,226,204)';ctx.fillRect(0,0,h,h);
    for(let i=0;i<60;i++){
      const fade=rnd(.03,.09),x=rnd(0,h),y=rnd(0,h),r=rnd(10,90);
      const wash=ctx.createRadialGradient(x,y,0,x,y,r);
      wash.addColorStop(0,'rgba(120,82,47,'+fade+')');wash.addColorStop(.86,'rgba(120,82,47,'+fade*.55+')');
      wash.addColorStop(1,'rgba(120,82,47,0)');ctx.fillStyle=wash;ctx.fillRect(x-r,y-r,2*r,2*r);
    }
    // The surveyor's folded plate. Toned edges, ruling and faded pinholes.
    const border=ctx.createRadialGradient(247,252,138,256,256,335);
    border.addColorStop(0,'rgba(87,34,12,0)');border.addColorStop(1,'rgba(87,34,12,.32)');
    ctx.fillStyle=border;ctx.fillRect(0,0,h,h);
    ink(.52,2);ctx.strokeRect(12,12,488,488);ink(.5,.8);ctx.strokeRect(17,17,478,478);
    for(const x of [24,488])for(const y of [24,488]){
      ctx.beginPath();ctx.arc(x,y,7,0,TAU);ctx.stroke();
      ctx.fillStyle='#5c3b2b';ctx.beginPath();ctx.arc(x,y,2.5,0,TAU);ctx.fill();
    }
    ink(.85,3);ctx.strokeRect(214,236,70,56);line([[208,238],[249,201],[290,238]]);
    ink(.75,1.5);line([[264,213],[264,202],[273,202],[273,223]]);
    ctx.strokeRect(242,259,14,33);
    for(const x of [220,262]){
      ctx.strokeRect(x,247,15,17);line([[x,255],[x+15,255]]);line([[x+7,247],[x+7,264]]);
    }
    ink(.62,1);
    for(let i=0;i<10;i++)line([[249+i*3.8,202+i*3.36],[244+i*3.8,235]]);
    for(let i=0;i<4;i++)line([[232-i*2,295+i*3],[266+i*2,295+i*3]]);
    ink(.7,2);ctx.beginPath();ctx.ellipse(132,358,58,34,.3,0,TAU);ctx.stroke();
    for(let i=0;i<5;i++){ink(.35,1);ctx.beginPath();ctx.ellipse(132,358,50-i*9,27-i*5,.3,0,TAU);ctx.stroke()}
    const trees=[];
    for(let i=0;i<46;i++){
      const a=rnd(0,TAU),r=rnd(150,232),x=256+cos(a)*r,y=262+sin(a)*r*.9,dark=rnd(.5,.9);
      if((x>403&&y<160)||(x<318&&y<167)||(x<194&&y>302)||trees.some(([u,v])=>hypot(x-u,y-v)<14))continue;
      trees.push([x,y]);ink(dark,1.65);line([[x,y+13],[x,y-15]]);
      for(let j=0;j<6;j++){
        const w=4+j,k=y-13+j*3.6;
        line([[x-w,k+6],[x,k],[x+w,k+5]]);
      }
    }
    ink(.75,2);ctx.setLineDash([9,7]);
    line([[249,292],[262,330],[300,352],[318,398],[360,420],[388,452]]);ctx.setLineDash([]);
    ink(.95,4);line([[376,440],[400,464]]);line([[400,440],[376,464]]);
    ink(.6,2);ctx.beginPath();ctx.arc(388,452,22,0,TAU);ctx.stroke();
    // Beyond the trees, a tall arched spire, drawn over and over. No rnd() here: the
    // rest of the sketch keeps the numbers it always had.
    for(let i=0;i<4;i++){
      ink(.5+.12*i,i<3?1.2:2.4);
      line([[421+i*.6,152],[424+i*.4,70],[428,40],[431.5,22-i],[435,40],[439-i*.3,70],[442-i*.5,152]]);
    }
    ink(.8,1.6);ctx.beginPath();ctx.arc(431.5,96,6,PI,0);ctx.lineTo(437.5,118);ctx.lineTo(425.5,118);ctx.closePath();ctx.stroke();
    // A vertical hairline fracture through the paper: a dark crease and its pale lip.
    const crack=d=>{const pts=[];for(let y=0;y<=h;y+=4)pts.push([300+d+6*sin(y*.05)+3*sin(y*.21)+1.5*sin(y*.83),y]);line(pts)};
    ctx.strokeStyle='rgba(22,16,12,.7)';ctx.lineWidth=.9;crack(0);
    ctx.strokeStyle='rgba(250,244,230,.55)';ctx.lineWidth=.7;crack(1.3);
    // A compass rose points to the door. Preserve the seed of the clock and panes.
    skip(21);
    ctx.save();ctx.translate(64,439);ink(.76,1.4);
    for(const r of [18,24,27]){ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke()}
    for(let i=0;i<8;i++){
      const r=i%2?22:37;
      line([[-5,-5],[0,-r],[5,-5]]);
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-r);ctx.lineTo(5,-5);ctx.fill();
      ctx.rotate(PI/4);
    }
    ctx.restore();
    ctx.font='italic 18px Georgia,serif';ctx.fillStyle='#532e24';
    ctx.fillText('Do not',43,67);ctx.fillText('follow the',47,90);ctx.fillText('second bell.',49,113);
    ctx.font='italic 16px Georgia,serif';ctx.fillText('Black Mere',104,414);
    // A second hand has gone back over the drawing in red ink.
    ctx.save();ctx.translate(245,125);ctx.rotate(-.09);
    ctx.strokeStyle='rgba(104,22,26,.89)';ctx.lineWidth=3;
    for(const d of [-1,1]){
      ctx.beginPath();ctx.moveTo(-62,0);ctx.quadraticCurveTo(0,d*60,62,0);ctx.stroke();
    }
    ctx.beginPath();ctx.arc(0,0,25,0,TAU);ctx.stroke();
    ctx.fillStyle='#531a1c';ctx.beginPath();ctx.arc(0,0,13,0,TAU);ctx.fill();
    for(let i=-3;i<=3;i++)line([[i*15,29-i*i*1.7],[i*15,42-i*i*2.5+5*cos(3*i)]]);
    ctx.font='18px Georgia, serif';ctx.textAlign='center';ctx.fillText('V O E L O R I',0,-42);
    ctx.restore();
    ctx.restore();
    // The dial: an aged face with a ring and twelve marks.
    ctx.save();ctx.beginPath();ctx.rect(h,0,h,h);ctx.clip();
    ctx.fillStyle='rgb(228,216,190)';ctx.fillRect(h,0,h,h);
    ctx.fillStyle='rgba(110,80,40,.18)';ctx.beginPath();ctx.arc(h+256,256,250,0,TAU);ctx.fill();
    ctx.fillStyle='rgb(232,222,198)';ctx.beginPath();ctx.arc(h+256,256,236,0,TAU);ctx.fill();
    ink(.9,5);ctx.beginPath();ctx.arc(h+256,256,226,0,TAU);ctx.stroke();
    for(let i=0;i<60;i++){
      const a=i/60*TAU,big=i%5===0,r0=big?178:204;
      ink(.9,big?9:2.5);line([[h+256+cos(a)*r0,256+sin(a)*r0],[h+256+cos(a)*220,256+sin(a)*220]]);
    }
    for(let i=0;i<30;i++){ctx.fillStyle='rgba(90,70,40,'+rnd(.03,.1)+')';ctx.beginPath();ctx.arc(h+rnd(0,h),rnd(0,h),rnd(8,40),0,TAU);ctx.fill()}
    paintDial(ctx,h);
    ctx.restore();
    // Lost silvering in red, scratches in green. Corrosion creeps in from the edges.
    ctx.save();ctx.beginPath();ctx.rect(0,h,h,h);ctx.clip();
    ctx.fillStyle='rgb(0,0,0)';ctx.fillRect(0,h,h,h);
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<220;i++){
      const edge=rnd()<.6,x=edge?(rnd()<.5?rnd(0,70):rnd(442,h)):rnd(0,h),y=h+(edge&&rnd()<.5?rnd(0,h):rnd()<.5?rnd(0,60):rnd(450,h));
      ctx.fillStyle='rgba(255,0,0,'+rnd(.05,.2)+')';ctx.beginPath();ctx.arc(x,y,rnd(4,46),0,TAU);ctx.fill();
    }
    for(let i=0;i<70;i++){
      ctx.strokeStyle='rgba(0,255,0,'+rnd(.15,.5)+')';ctx.lineWidth=rnd(.6,1.6);
      const x=rnd(0,h),y=h+rnd(0,h),a=rnd(0,TAU),l=rnd(10,120);
      line([[x,y],[x+cos(a)*l,y+sin(a)*l]]);
    }
    // Silvering uses R and G. Add a fabric tile into the spare blue channel.
    paintDamask(ctx,h);
    ctx.restore();
    // Pane grime in green: soot that settles low, runs left by old rain, and fingermarks.
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle='rgb(0,40,0)';ctx.fillRect(h,h,h,h);
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<160;i++){
      const x=h+rnd(0,h),y=h+rnd(0,h),w=rnd(2,9);
      const g=ctx.createLinearGradient(0,y,0,y+rnd(40,260));
      g.addColorStop(0,'rgba(0,255,0,'+rnd(.03,.12)+')');g.addColorStop(1,'rgba(0,255,0,0)');
      ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
    }
    const low=ctx.createLinearGradient(0,s,0,h);
    low.addColorStop(0,'rgba(0,255,0,.0)');low.addColorStop(1,'rgba(0,255,0,.35)');
    ctx.fillStyle=low;ctx.fillRect(h,h,h,h);
    for(let i=0;i<9;i++){ctx.fillStyle='rgba(0,255,0,'+rnd(.05,.12)+')';ctx.beginPath();ctx.ellipse(h+rnd(60,450),h+rnd(150,420),rnd(9,16),rnd(12,22),rnd(0,3),0,TAU);ctx.fill()}
    ctx.globalCompositeOperation='source-over';
    aside(67313,()=>paintIce(ctx,h));
  });
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return tex;
}

const quadVS=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const noiseGLSL=`
uniform sampler2D randomMap,fbmMap;
float hash(vec2 q){return fract(52.982*(fract(dot(floor(q),vec2(.06711056,.00583715)))));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec4 nt(vec2 p){return textureLod(randomMap,(p+.5)/256.,0.);}
vec4 valueNoise(vec2 p){
  vec2 f=fract(p);
  return nt(floor(p)+f*f*(3.-2.*f));
}
float N(vec2 p){return valueNoise(p).x;}
// Mipmapped 4-octave FBM in two texture fetches (irrational octave ratio avoids tiling),
// plus a single-fetch 4-octave FBM for smooth mist and sky gradients.
float fb(vec2 p){return texture(fbmMap,p*.0625).r*.791+texture(fbmMap,p*.2600625+vec2(-.32,.51)).g*.209;}
float fb1(vec2 p){return texture(fbmMap,p*.125).b;}
`;
const startupNoiseGLSL=`
uniform sampler2D randomMap;
vec4 nt(vec2 p){return textureLod(randomMap,(p+.5)/256.,0.);}
vec4 tile(vec2 p,vec2 period){
  vec2 f=fract(p*period),i=floor(p*period);f=f*f*(3.-2.*f);
  return mix(mix(nt(mod(i,period)),nt(mod(i+vec2(1,0),period)),f.x),mix(nt(mod(i+vec2(0,1),period)),nt(mod(i+1.,period)),f.x),f.y);
}
`;
// Bake a seamless 512x512 mipmapped FBM lookup texture once at startup:
// .r = octaves 1+2 (period 16, 32), .g = decorrelated octaves 3+4 (period 16, 32),
// .b = 4-octave smooth FBM (period 8, 16, 32, 64), .a = decorrelated smooth noise.
const fbmBakeFS=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
`+startupNoiseGLSL+`
void main(){
  float o12=tile(uv,vec2(16.)).x*.64475+tile(uv+vec2(.179,.317),vec2(32.)).x*.35525;
  float o34=tile(uv+vec2(.413,.719),vec2(16.)).y*.69378+tile(uv+vec2(.831,.147),vec2(32.)).y*.30622;
  float f4=tile(uv,vec2(8.)).z*.51+tile(uv+vec2(.21,.63),vec2(16.)).z*.281
          +tile(uv+vec2(.57,.19),vec2(32.)).z*.145+tile(uv+vec2(.89,.41),vec2(64.)).z*.064;
  float s=tile(uv,vec2(16.)).w;
  color=vec4(o12,o34,f4,s);
}`;
// Generate seamless relief and pigment maps once at startup.
const surfaceFS=`#version 300 es
precision highp float;
in vec2 uv;
uniform int layer;
out vec4 color;
`+startupNoiseGLSL+`
vec4 field(vec2 p,float k){return tile(p,vec2(k));}
void main(){
  vec2 p=uv;
  vec4 dust=nt(p*1024.);
  vec4 broad=field(p,4.)*.44+field(p,8.)*.28+field(p,16.)*.18+field(p,32.)*.1;
  vec4 grain=field(p,64.)*.41+field(p,128.)*.33+field(p,256.)*.26;
  if(layer==0){
    // Wood fibres bend around each branch socket. Fade the displacement
    // before reaching the next cell so even a large knot tiles cleanly.
    vec2 board=p*vec2(4,5);
    vec4 whorl=nt(floor(board));
    vec2 knot=fract(board)-.5+(whorl.rg-.5)*.44;
    float size=.037+.067*whorl.b;
    vec2 core=vec2(knot.x*(2.65+.48*whorl.r),knot.y+knot.x*(whorl.a-.5)*.86);
    float r=length(core)*(1.+.143*(grain.b-.5));
    float bend=1.-smoothstep(.82*size,size+.145,length(core*vec2(.39,1.)));
    float weight=smoothstep(.18,.81,whorl.a+.21*whorl.r);
    bend*=weight;
    p.y+=.062*broad.x+.004*grain.y-.201*core.y*bend;
    // Integer cycles keep the growth rings continuous across the repeat.
    float rings=sin(p.y*263.89378+broad.g*24.+tile(p,vec2(7.,24.)).r*4.);
    float lines=sin(p.y*923.62824+rings*3.+tile(p,vec2(9.,53.)).r*6.);
    vec4 fibres=tile(p,vec2(13,286))*.55+tile(p,vec2(26,543))*.45;
    // Long, tapered shakes follow the same warped grain as the fibres.
    vec2 split=tile(p,vec2(6.,97.)).ba;
    float checks=smoothstep(.58,.81,split.x)*(1.-smoothstep(.012,.084,abs(split.y-.5)));
    float cracks=smoothstep(.66,.84,fibres.g)*smoothstep(.19,.58,broad.g)+checks*.68;
    float a=tile(p,vec2(4,77)).r*.217+rings*.056+lines*.037+fibres.r*.286+grain.r*.123+dust.a*.117;
    // A dark seam around a tight knot. The branch has its own growth
    // rings, with a lighter strip of compressed sapwood just outside.
    float heart=1.-smoothstep(size*.55,size*1.14,r);
    float edge=1.-smoothstep(.003,.018,abs(r-size));
    float strip=1.-smoothstep(.0,.036,abs(r-size-.026));
    float branch=sin(r*201.+4.*grain.g+whorl.a*24.);
    float cut=abs(core.y*1.8+core.x*(whorl.g-.5)+.034*(grain.b-.5));
    float splitKnot=1.-smoothstep(.0,.017,cut);
    a=mix(a,.126+.134*grain.r+.098*branch-.229*splitKnot,heart*weight);
    a+=weight*(.046*strip-.205*edge)-.507*cracks;
    // Flecks of silvered grain between the softer, eroded fibres.
    float threads=smoothstep(.65,.86,fibres.b)*smoothstep(.32,.62,broad.r);
    float wash=smoothstep(.46,.69,.73*broad.b+.27*grain.a);
    float trough=smoothstep(.45,.75,split.r)*(1.-smoothstep(.12,.37,fibres.a));
    a+=.123*threads-.14*trough+.035*wash;
    color=vec4(.114+a,.32+a*.37-cracks*.198-.11*edge*weight-.056*trough,
               broad.b*.6+grain.a*.4-.24*heart*weight+.095*wash-.15*threads,1.);
  }else if(layer==1){
    // The edges of the plates are longer along the trunk. Stagger
    // their joins and let long splits run across several courses.
    vec2 p0=p+vec2(.049*broad.g+.016*grain.r,.065*broad.r+.0105*grain.b);
    vec2 q=p0*vec2(24.,46.);
    // Bound the jitter so neighbours outside the 3x3 search can never
    // affect either the nearest plate or the highlight at its rim.
    float first=3.,second=3.,plate=0.;
    for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){
      vec2 off=vec2(i,j);vec4 a=nt(mod(floor(q)+off,vec2(24.,46.)));
      vec2 delta=off+.216+.568*a.rg-fract(q);
      float d=dot(delta,delta);
      if(d<first){second=first;first=d;plate=a.b;}
      else second=min(second,d);
    }
    vec4 scale=tile(p0,vec2(13.,64.));
    vec4 line=tile(p0,vec2(27.,142.));
    float join=second-first;
    float stress=smoothstep(.24,.64,broad.b+.36*(grain.b-.51));
    float crack=stress*(1.-smoothstep(.015,.127,join));
    float peel=stress*smoothstep(.05,.12,join)*(1.-smoothstep(.124,.22,join));
    float split=abs(.72*scale.g+.19*line.g+.09*grain.b-.485);
    float fissure=1.-smoothstep(.008,.096,split);
    float furrow=smoothstep(.49,.79,line.b+.133*fissure)*smoothstep(.24,.63,broad.r);
    plate=mix(.5,plate,smoothstep(.0,.168,join));
    float bark=smoothstep(.16,.73,plate*.24+scale.r*.34+line.r*.16+grain.r*.26);
    float l=.166+.314*bark+.11*grain.a+.137*dust.g+.25*broad.b+.093*line.r;
    l-=.231*fissure+.13*furrow+.185*crack;
    float colony=smoothstep(.54,.73,broad.a*.53+grain.r*.24+scale.r*.23);
    float lichen=colony*(1.-crack)*(1.-fissure);
    color=vec4(l*.87-.068*furrow+.094*peel+.109*lichen,
               l*.77-.094*furrow-.071*crack+.083*peel+.044*lichen-.061*fissure,
               grain.g*.315+broad.a*.685+.15*lichen-.085*furrow,1.);
  }else{
    // A fractured stone surface and packed soil with embedded grit.
    float ridge=abs(field(p,22.).g*.68+grain.r*.32-.5);
    float crack=1.-smoothstep(.012,.052,ridge);
    float rough=broad.a*.7+grain.b*.3;
    float l=broad.r*.406+grain.r*.35+dust.b*.244;
    if(layer==2){
      // Weathered bedding, bright mineral inclusions and chipped pores.
      float bed=tile(p+vec2(0.,.084*broad.b+.023*grain.b),vec2(8.,47.)).r;
      float pits=smoothstep(.76,.93,grain.g+.17*crack);
      float seam=smoothstep(.72,.89,bed)*smoothstep(.28,.63,broad.a);
      float fault=abs(broad.a-.48+.062*(grain.y-.5));
      float cleft=(1.-smoothstep(.001,.013,fault))*smoothstep(.21,.49,broad.b);
      float lip=(1.-smoothstep(.008,.028,fault))*smoothstep(.42,.65,bed);
      l+=.158*(bed-.5)+.14*seam-.27*pits+.11*lip-.29*cleft;
      // Secondary quartz vein with a dark undercut on the lower edge.
      float quartz=abs(broad.a+.14*bed+.038*grain.r-.62);
      float vein=(1.-smoothstep(.007,.019,quartz))*smoothstep(.37,.61,broad.r);
      float hem=(1.-smoothstep(.004,.011,abs(quartz-.021)))*smoothstep(.31,.57,bed);
      float score=seam*.052+vein*.164-hem*.082;
      color=vec4(l-crack*.098+score,l*.86-crack*.15-.12*cleft+score*.39,
                 rough+.15*pits-.19*seam-.106*vein,1.);
      return;
    }
    // Each chip sits at a different angle in the mud. Break the corners
    // off one end and leave a thin dark joint where two chips meet.
    vec2 q=p*43.+.28*(grain.rg-.5);
    float nearest=3.,second=3.,pebbles=0.;
    for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){
      vec2 off=vec2(i,j);vec4 a=nt(mod(floor(q)+off,43.));
      vec2 delta=off+.09+.82*a.rg-fract(q);
      vec2 axis=vec2(a.a,fract(13.3*a.g))-.5;
      axis*=inversesqrt(max(.00001,dot(axis,axis)));
      vec2 v=vec2(dot(delta,axis),dot(delta,vec2(-axis.y,axis.x)));
      v.y*=.81+1.16*fract(7.71*a.r);
      float corner=max(abs(v.y),max(-v.x,.79*v.x+.62*abs(v.y)));
      float d=mix(length(v),corner,.23+.54*a.g)/(.104+.435*a.b);
      if(d<nearest){second=nearest;nearest=d;pebbles=fract(a.a*17.23);}
      else second=min(second,d);
    }
    float bedding=smoothstep(.24,.57,broad.b+.13*grain.a);
    float gap=second-nearest;
    float chip=(1.-smoothstep(.51,.87,nearest))*bedding*smoothstep(.02,.19,gap);
    float rim=(1.-smoothstep(.01,.22,min(abs(nearest-.82),gap)))*bedding*(1.-smoothstep(.84,1.06,nearest));
    float grit=smoothstep(.69,.84,grain.g+.108*dust.r);
    float flakes=smoothstep(.78,.91,grain.a+min(.16,dust.g*.18));
    float silt=(1.-chip)*smoothstep(.51,.71,broad.b*.6+grain.b*.4);
    float seam=abs(broad.r-.49+.13*(grain.g-.5));
    float trench=(1.-smoothstep(.0,.024,seam))*(1.-bedding);
    color=vec4(l*.915+chip*(pebbles-.29)*.812-.13*rim+.14*grit+.12*flakes-.123*trench,
               l*.54+.11*broad.b+(.191+.053*pebbles)*chip-.049*rim+.10*grit-.079*trench+.048*silt,
               rough+.09*chip+.081*flakes-.086*silt,1.);
  }
}`;
// Convert raw relief layer (r=albedo, g=height, b=rough) into normal-derivative packed
// layer (r=albedo, g=encoded dH/du, b=rough, a=encoded dH/dv) via a seamless 3x3 Sobel filter.
const normalBakeFS=`#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D rawLayer;
out vec4 color;
void main(){
  const float t=1./1024.;
  vec4 c=texture(rawLayer,uv);
  float tl=texture(rawLayer,uv+vec2(-t,-t)).g,tc=texture(rawLayer,uv+vec2(0.,-t)).g,tr=texture(rawLayer,uv+vec2(t,-t)).g;
  float ml=texture(rawLayer,uv+vec2(-t,0.)).g,mr=texture(rawLayer,uv+vec2(t,0.)).g;
  float bl=texture(rawLayer,uv+vec2(-t,t)).g,bc=texture(rawLayer,uv+vec2(0.,t)).g,br=texture(rawLayer,uv+vec2(t,t)).g;
  // Average difference across 2 texels, packed with scale 2.5 into [0,1] (unpack: (x-.5)*.8).
  float du=((tr+2.*mr+br)-(tl+2.*ml+bl))*.25;
  float dv=((bl+2.*bc+br)-(tl+2.*tc+tr))*.25;
  color=vec4(c.r,clamp(.5+du*1.25,0.,1.),c.b,clamp(.5+dv*1.25,0.,1.));
}`;
