const palette=[[.12,.83,1],[1,.57,.08],[.75,.38,1],[.14,1,.58],[1,.28,.55],[.4,.58,1]];
const homes=[[.18,.32],[.65,.21],[.78,.54],[.34,.64],[.64,.78],[.38,.42],[.81,.74],[.24,.83]];
const random=(low,high)=>low+Math.random()*(high-low);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function createFairies(gl,atlases,images,shader){
 const map=document.createElement('canvas');
 map.width=432;map.height=576;
 const ctx=map.getContext('2d',{willReadFrequently:true});
 function pixels(name){
  ctx.clearRect(0,0,map.width,map.height);
  ctx.drawImage(images['library-'+name],0,0,map.width,map.height);
  return ctx.getImageData(0,0,map.width,map.height).data;
 }
 const data=pixels('aisle-depth.webp'),leaves=pixels('leaves-depth.webp'),mask=pixels('plants-front-color.webp');
 function ground(u,v,state){
  const index=Math.floor(v*map.height)*map.width+Math.floor(u*map.width);
  return (data[index*4]/255-.5)*state.depth;
 }
 // Use the silhouette, including the wings, to approach raised surfaces early.
 function clearance(u,v,size,state,foliage){
  const cx=Math.floor(u*map.width),cy=Math.floor(v*map.height);
  const r=Math.ceil(31*size),reach=Math.ceil(r*1.45);
  let z=-Infinity;
  for(let y=Math.max(0,cy-reach);y<=Math.min(map.height-1,cy+r);y++){
   for(let x=Math.max(0,cx-reach);x<=Math.min(map.width-1,cx+reach);x++){
    const d2=(x-cx)**2+(y-cy)**2;
    if(d2>reach*reach)continue;
    const i=(y*map.width+x)*4;
    let h=(data[i]/255-.5)*state.depth;
    if(foliage&&mask[i+3]>4&&leaves[i+3]>8)
     h=Math.max((data[i+2]/255-.5)*state.depth+.008,(leaves[i]/255-.5)*state.foliageDepth)+state.foliageOffset;
    z=Math.max(z,h-.25*Math.max(0,d2/(r*r)-1));
   }
  }
  return z+.045*size;
 }
 function point(u,v,state,z=ground(u,v,state)){
  const a=(state.viewYaw??state.yaw)*Math.PI/180,b=(state.viewPitch??state.pitch)*Math.PI/180;
  const x=(u-.5)*1.5*(3-z)/3,y=(.5-v)*2*(3-z)/3;
  const rz=z*Math.cos(a)-x*Math.sin(a);
  return [x*Math.cos(a)+z*Math.sin(a),y*Math.cos(b)-rz*Math.sin(b),y*Math.sin(b)+rz*Math.cos(b)];
 }
 function project(u,v,state,rect,z0){
  const [x,y,z]=point(u,v,state,z0);
  const scale=Math.min(rect.width/.75,rect.height)*.5*state.zoom*3/(3-(state.dolly??1)*z);
  const edge=q=>smooth(Math.min(q,1-q)/.22);
  const flat=(3-z)/3;
  const px=(u-.5)*1.5*flat,py=(.5-v)*2*flat;
  return [rect.left+rect.width/2+(px+(x-px)*edge(u))*scale,rect.top+rect.height/2-(py+(y-py)*edge(v))*scale];
 }
 const program=gl.createProgram();
 gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 uniform vec3 center;
 uniform vec2 extent;
 uniform float bank,size,dolly;
 out vec2 local;
 void main(){
  local=vec2(float(gl_VertexID%2),float(gl_VertexID/2))*2.-1.;
  vec2 offset=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*local;
  float w=3.-dolly*center.z;
  gl_Position=vec4((center.xy+offset*.137*size)*extent,(w-3.)*.2,w);
 }`));
 gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 uniform sampler2D atlas,normalAtlas,depthAtlas;
 uniform vec3 hue,center,lamp,tint,pendant;
 uniform vec4 lantern,sky;
 uniform vec2 tile,tilt;
 uniform float pulse,opacity,bank,size,flip,dolly;
 in vec2 local;
 out vec4 frag;
 vec2 coords(vec2 p){
  return (tile+clamp(.5+.5*p*vec2(flip,1.),.018,.982))/vec2(4.,3.);
 }
 void main(){
  mat2 rot=mat2(cos(bank),sin(bank),-sin(bank),cos(bank));
  vec4 depth=texture(depthAtlas,coords(local));
  float relief=(depth.r-.8)*depth.a;
  vec2 q=local-transpose(rot)*tilt*relief*.42;
  vec2 uv=coords(q);
  vec4 s=texture(atlas,uv),nm=texture(normalAtlas,uv);
  vec3 n=nm.rgb*2.-1.;
  n.xy=rot*vec2(-n.x*flip,n.y);
  n=normalize(mix(vec3(0.,0.,1.),n,nm.a)+vec3(tilt,0.));
  vec3 pos=center+vec3(rot*q*.137,relief*.058)*size;
  vec3 d=lamp-pos;
  vec3 lit=tint*max(dot(n,normalize(d)),0.)/(1.+dot(d,d));
  lit+=sky.rgb*sky.a*max(dot(n,normalize(vec3(-.5,1.,.4))),0.);
  lit+=lantern.rgb*lantern.a*vec3(1.,.6,.21)*max(dot(n,normalize(pendant-pos)),0.);
  float r=length(local)*2.72;
  float alpha=s.a*(1.-smoothstep(.88,.98,max(abs(q.x),abs(q.y))));
  float value=max(s.r,max(s.g,s.b));
  vec3 paint=mix(hue,vec3(1.),smoothstep(.18,.91,s.r)*.9)*min(1.,value*1.12);
  paint*=.83+.17*n.z+.35*lit;
  paint+=.24*lit*pow(1.-max(n.z,0.),2.)*nm.a;
  float halo=exp(-.37*r*r)*.57*pulse*(1.-alpha)*(1.-smoothstep(2.,2.7,r));
  frag=opacity*vec4(paint*alpha+hue*halo,alpha+halo*.65);
  gl_FragDepth=.5-.1*dolly*pos.z/(3.-dolly*pos.z);
 }`));
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 const loc=Object.fromEntries(['center','extent','bank','size','opacity','atlas','normalAtlas','depthAtlas','tile','tilt','lamp','tint','lantern','sky','flip','hue','pulse'].map(k=>[k,gl.getUniformLocation(program,k)]));
 let time=0,last=performance.now(),serial=0;
 const flock=[];
 // Keep particle positions in scene coordinates so the trail follows camera tilt.
 const dust=[],capacity=480,vertices=new Float32Array(capacity*7);
 const dustProgram=gl.createProgram();
 gl.attachShader(dustProgram,shader(gl.VERTEX_SHADER,`#version 300 es
 layout(location=0) in vec3 xyz;
 layout(location=1) in vec3 energy;
 layout(location=2) in float radius;
 uniform float dolly;uniform vec2 projection;
 out vec3 glow;
 void main(){
  float w=3.-dolly*xyz.z;
  gl_Position=vec4(xyz.xy*projection,(w-3.)*.2,w);
  gl_PointSize=max(1.,radius*3./w);
  glow=energy;
 }`));
 gl.attachShader(dustProgram,shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec3 glow;
 out vec4 pixel;
 void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float d=dot(q,q);
  float spark=exp(-d*22.)+.21*exp(-d*4.)+.32*exp(-min(q.x*q.x,q.y*q.y)*180.-d*5.);
  pixel=vec4(glow*spark,0.);
 }`));
 gl.linkProgram(dustProgram);
 if(!gl.getProgramParameter(dustProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(dustProgram));
 const projection=gl.getUniformLocation(dustProgram,'projection');
 const vao=gl.createVertexArray(),buffer=gl.createBuffer();
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
 for(let i=0;i<3;i++){
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?1:3,gl.FLOAT,false,28,i*12);
 }
 gl.bindVertexArray(null);
 function emit(f,u,v,dt){
  const last=f.anchor??[u,v,f.z];
  f.anchor=[u,v,f.z];
  if(f.opacity<.08||!dt)return;
  f.remainder=(f.remainder??0)+dt;
  const step=1/32;
  while(f.remainder>=step){
   f.remainder-=step;
   const t=1-f.remainder/dt;
   if(dust.length>=capacity)dust.shift();
   dust.push({birth:time-f.remainder,life:random(.62,1.52),hue:f.hue,
    u:last[0]+(u-last[0])*t+random(-.016,.016)*f.size,
    v:last[1]+(v-last[1])*t+random(-.009,.014)*f.size,
    z:last[2]+(f.z-last[2])*t,dx:random(-.026,.026),dy:random(-.02,.018),
    radius:random(.008,.020)*f.size,opacity:f.opacity,phase:random(0,6.28)});
  }
 }
 let dustCount=0;
 function updateDust(state){
  dustCount=0;
  for(let i=dust.length-1;i>=0;i--){
   const d=dust[i],age=time-d.birth,t=age/d.life;
   if(t>=1){dust.splice(i,1);continue;}
   const p=point(d.u+d.dx*age,d.v+age*(d.dy+.032*age),state,d.z);
   const fade=(1-t*t)*d.opacity*(1.06+.35*Math.sin(age*10+d.phase));
   const k=dustCount++*7;
   vertices.set(p,k);
   for(let j=0;j<3;j++)vertices[k+3+j]=(.14+.86*d.hue[j])*fade;
   vertices[k+6]=d.radius*(1-.65*t);
  }
 }
 function drawDust(aspect,scale,dolly){
  if(!dustCount)return;
  gl.useProgram(dustProgram);gl.uniform1f(gl.getUniformLocation(dustProgram,'dolly'),dolly);
  gl.uniform2f(projection,scale/aspect,scale);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(let k=6;k<dustCount*7;k+=7)vertices[k]*=gl.drawingBufferHeight*scale/3;
  gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices,0,dustCount*7);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);
  gl.drawArrays(gl.POINTS,0,dustCount);
  gl.bindVertexArray(null);gl.depthMask(true);gl.disable(gl.BLEND);
 }
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 function add(u,v,initial=false,chosen=null){
  if(flock.length===8)flock.shift();
  const i=serial++;
  flock.push({u,v,fps:random(10,13),offset:Math.floor(random(0,12)),direction:1,hue:chosen??palette[i%palette.length],
   phase:random(0,6.28),rate:random(.65,1.1)*(Math.random()<.5?-1:1),
   rx:random(.055,.11),ry:random(.03,.065),lift:random(.18,.32),start:time,
   hover:initial?2+i*2.1:random(.8,1.7),duration:random(6,8),lane:random(-.012,.012),
   initial,dx:0,dy:0});
 }
 function reset(chosen=null){
  flock.length=0;dust.length=dustCount=0;serial=0;
  for(const [u,v] of homes.slice(0,5))add(u,v,true,chosen);
 }
 reset();
 function tick(now,state,speed,foliage){
  const dt=clamp((now-last)/1000,0,.1)*speed;
  time+=dt;last=now;
  for(let i=flock.length-1;i>=0;i--){
   const f=flock[i],age=time-f.start,t=age*f.rate+f.phase;
   const progress=clamp((age-f.hover)/f.duration,0,1);
   if(progress>=1){flock.splice(i,1);continue;}
   const travel=smooth(progress),drift=(f.initial?1:smooth(age/1.2))*(1-travel);
   // Bend into the aisle, then pass left of the lantern toward the stairs.
   const join=smooth(progress/.66),back=smooth((progress-.48)/.52);
   const u=f.u+(.539-f.u)*join-.103*back+f.lane*travel;
   const v=f.v+(.406-f.v)*join-.21*back;
   f.size=1-.94*travel;
   f.opacity=(1-smooth((progress-.69)/.31))*(f.initial?1:.35+.65*smooth(age/.32));
   f.t=t;
   f.dx*=Math.exp(-3*dt);f.dy*=Math.exp(-3*dt);
   f.x=u+drift*f.rx*Math.cos(t+.32*Math.sin(1.37*t));
   f.y=v+drift*(f.ry*Math.sin(t*1.31)+.012*Math.sin(t*4.1));

  }
  // Resolve overlapping flight paths in image units, retaining the deflection
  // between frames so two fairies can steer around one another without snapping.
  const crop=.5*(1-Math.min(1,innerWidth/(innerHeight*.75*state.zoom)));
  function constrain(f){
   const m=.066*f.size;
   const mx=Math.min(.46,m+crop);
   f.dx=clamp(f.x+f.dx,mx,1-mx)-f.x;
   f.dy=clamp(f.y+f.dy,m,1-m)-f.y;
  }
  for(const f of flock)constrain(f);
  for(let pass=0;pass<12;pass++)for(let i=0;i<flock.length;i++){
   const a=flock[i];
   for(let j=i+1;j<flock.length;j++){
    const b=flock[j];
    const x=(a.x+a.dx-b.x-b.dx)*.75,y=a.y+a.dy-b.y-b.dy;
    const dist=Math.hypot(x,y),gap=.043*(a.size+b.size)-dist;
    if(gap<=0)continue;
    const dx=(dist?x/dist:Math.cos(a.phase))*gap/1.5,dy=(dist?y/dist:Math.sin(a.phase))*gap/2;
    a.dx+=dx;a.dy+=dy;b.dx-=dx;b.dy-=dy;
    constrain(a);constrain(b);
   }
  }
  const items=flock.map(f=>{
   const u=f.x+f.dx,v=f.y+f.dy,t=f.t;
   const limit=clearance(u,v,f.size,state,foliage);
   const target=ground(u,v,state)+.04+f.size*(f.lift+.055*Math.sin(t*1.7));
   const desired=Math.max(limit,target);
   f.z=Math.max(limit,desired+((f.z??desired)-desired)*Math.exp(-6*dt));
   emit(f,u,v,dt);
   const p=point(u,v,state,f.z);
   const pulse=.93+.14*Math.sin(t*3.2);
   const power=pulse*f.opacity*f.size*f.size;
   // The second row and first two frames in row three face left.
   const frame=(Math.floor((time-f.start)*f.fps)+f.offset)%12;
   if(dt>0 && f.prevX!==undefined && Math.abs(p[0]-f.prevX)>.018*dt)f.direction=Math.sign(p[0]-f.prevX);
   f.prevX=p[0];
   const flip=f.direction*(frame>=4&&frame<10?-1:1);
   const world=[(u-.5)*1.5*(3-f.z)/3,(.5-v)*2*(3-f.z)/3,f.z];
   const velocity=world.map((x,i)=>dt&&f.world?clamp((x-f.world[i])/dt,-.8,.8):0);
   f.world=world;
   function kick(n){
    if(!speed)return;
    f.dx+=n[0]*.053;f.dy-=n[1]*.04;f.z+=n[2]*.07;constrain(f);
   }
   return {world,velocity,kick,id:f,p,frame,flip,hue:f.hue,color:f.hue.map(c=>c*power),bank:.18*Math.sin(t*2.1),pulse,size:f.size,opacity:f.opacity};
  });
  updateDust(state);
  return items;
 }
 function draw(items,aspect,zoom,lighting){
  const dolly=lighting.dolly;
  drawDust(aspect,3*zoom*Math.min(1,aspect/.75),dolly);
  gl.useProgram(program);gl.uniform1f(gl.getUniformLocation(program,'dolly'),dolly);
  ['atlas','normalAtlas','depthAtlas'].forEach((key,i)=>{
   gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,atlases[i]);gl.uniform1i(loc[key],i);
  });
  gl.uniform3fv(gl.getUniformLocation(program,'pendant'),lighting.pendant);gl.uniform2fv(loc.tilt,lighting.tilt);
  gl.uniform3fv(loc.lamp,lighting.lamp);gl.uniform3fv(loc.tint,lighting.tint);
  gl.uniform4fv(loc.sky,lighting.sky);gl.uniform4fv(loc.lantern,lighting.lantern);
  const scale=3*zoom*Math.min(1,aspect/.75)*1;
  gl.uniform2f(loc.extent,scale/aspect,scale);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  for(const f of items.sort((a,b)=>a.p[2]-b.p[2])){
   gl.uniform3fv(loc.center,f.p);gl.uniform2f(loc.tile,f.frame%4,2-Math.floor(f.frame/4));gl.uniform1f(loc.flip,f.flip);gl.uniform3fv(loc.hue,f.hue);
   gl.uniform1f(loc.size,f.size);gl.uniform1f(loc.opacity,f.opacity);
   gl.uniform1f(loc.bank,f.bank);gl.uniform1f(loc.pulse,f.pulse);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  gl.depthMask(true);gl.disable(gl.BLEND);
 }
 return {tick,draw,point,project,reset,add,clear:()=>{flock.length=0;dust.length=dustCount=0;}};
}
