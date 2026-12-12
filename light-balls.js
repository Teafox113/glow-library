import {sceneGravity} from './scene-gravity.js?v=1';
// Local, fixed-step 2.5D physics. Depth is an inferred front surface, not a closed room.
export function createLightBalls(gl,canvas,getState,images,atlas){
 const $=s=>document.querySelector(s),balls=[],maxBalls=8;
 // Compensate for compressed room depth. Keep the launch diameter unchanged.
 function ramp(lo,hi,v){
  const t=Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
  return t*t*(3-2*t);
 }
 // Use continuous room coordinates so crossing a silhouette in flight cannot resize the ball abruptly.
 function ballRadius([x,y,z]){
  const down=.5-y*1.5/(3-z),side=Math.abs(x*2/(3-z));
  const t=Math.max(0,Math.min(1.15,(z+.25)/1.2));
  const base=.19+.81*Math.pow(t,.8);
  const floor=.34*ramp(.425,.54,down)+.21*ramp(.69,.86,down);
  const edges=.18*ramp(.18,.39,side);
  return .06*Math.min(1.10,base+(floor+edges)*(1-ramp(.22,.79,z)));
 }
 const axis=(i,sign)=>[0,1,2].map(k=>k===i?sign:0);
 function impactDirection(ball){
  if(!ball.impact)return [0,-1];
  const [x,y,z]=rotate(ball.p),distance=3/(getState().dolly??1);
  // Derivative of perspective projection at the centre of this sphere.
  for(const v of [ball.impact,ball.incoming,sceneGravity(getState())]){
   const [a,b,c]=rotate(v),u=a+x*c/(distance-z),w=b+y*c/(distance-z),len=Math.hypot(u,w);
   if(len>.045*Math.hypot(...v))return [u/len,w/len];
  }
  return [0,-1];
 }
 let paused=false,accumulator=0,previous=performance.now(),hits=0;
 const maps={};
 for(const name of ['library-aisle-depth.webp','library-leaves-depth.webp','library-plants-front-color.webp']){
  const im=images[name];
  const c=document.createElement('canvas');c.width=438;c.height=584;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,c.width,c.height);maps[name]={data:ctx.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height};
 }
 function sample(name,u,v,channel=0){const m=maps[name],x=Math.max(0,Math.min(m.w-1,Math.round(u*(m.w-1)))),y=Math.max(0,Math.min(m.h-1,Math.round((1-v)*(m.h-1))));return m.data[(y*m.w+x)*4+channel]/255;}
 function surface(x,y,z){const s=getState(),u=x*3/(3-z)/1.5+.5,v=y*3/(3-z)/2+.5;let d=(sample('library-aisle-depth.webp',u,v)-.5)*s.depth;
  if($('#foliage').checked&&sample('library-plants-front-color.webp',u,v,3)>.6&&sample('library-leaves-depth.webp',u,v,3)>.6)d=Math.max((sample('library-aisle-depth.webp',u,v,2)-.5)*s.depth+.008,(sample('library-leaves-depth.webp',u,v)-.5)*s.foliageDepth)+s.foliageOffset;return d;
 }
 function rotate(p,inverse=false){const s=getState(),a=(s.viewYaw??s.yaw)*Math.PI/180,b=(s.viewPitch??s.pitch)*Math.PI/180;let[x,y,z]=p;if(inverse){[y,z]=[Math.cos(b)*y+Math.sin(b)*z,-Math.sin(b)*y+Math.cos(b)*z];return[Math.cos(a)*x-Math.sin(a)*z,y,Math.sin(a)*x+Math.cos(a)*z];} [x,z]=[Math.cos(a)*x+Math.sin(a)*z,-Math.sin(a)*x+Math.cos(a)*z];return[x,Math.cos(b)*y-Math.sin(b)*z,Math.sin(b)*y+Math.cos(b)*z];}
 function throwBall(e){const s=getState(),rect=canvas.getBoundingClientRect(),aspect=rect.width/rect.height,fit=Math.min(1,aspect/.75);const sx=((e.clientX-rect.left)/rect.width*2-1)*aspect/(s.zoom*fit),sy=(1-(e.clientY-rect.top)/rect.height*2)/(s.zoom*fit);
  const distance=3/(s.dolly??1),origin=rotate([0,0,distance],true),direction=rotate([sx/distance,sy/distance,-1],true),t=(.95-origin[2])/direction[2],p=origin.map((v,i)=>v+direction[i]*t);
  if(Math.abs(p[0])>.68||Math.abs(p[1])>.9){$('#ball-status').textContent='請點擊場景內部投擲';return;}
  p[2]=Math.max(p[2],surface(...p)+ballRadius(p)+.03);
  const hex=s.ballColor,color=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  const down=sceneGravity(s),velocity=[direction[0]*.65,direction[1]*.65,-1.25].map((v,i)=>v-down[i]*.45);
  if(balls.length===maxBalls)balls.shift();balls.push({p,v:velocity,color,strength:3+Math.floor(Math.random()*4),count:0,broken:null,contacts:new Set()});updateStatus();
 }
 function updateStatus(){ $('#ball-status').textContent=`${balls.length} / ${maxBalls} 顆 · 碰撞 ${hits} 次${paused?' · 已暫停':''}`; }
 $('#clear-balls').onclick=()=>{balls.length=0;hits=0;accumulator=0;updateStatus();};
 $('#pause-balls').onclick=()=>{paused=!paused;$('#pause-balls').textContent=paused?'繼續彈跳':'暫停彈跳';updateStatus();};
 function contact(ball,key,speed,direction){
  ball.next.add(key);
  if(ball.broken!==null||ball.contacts.has(key)||speed<.055)return;
  ball.impact=direction;
  ball.incoming=ball.v.slice();
  hits++;
  if(++ball.count>=ball.strength)ball.broken=0;
 }
 function collide(ball,other,spirit){
  const q=spirit?other.world:other.p,w=spirit?other.velocity:other.v;
  const delta=q.map((v,i)=>v-ball.p[i]),d=Math.hypot(...delta);
  const gap=ballRadius(ball.p)+(spirit?.058*other.size:ballRadius(q))-d;
  if(gap<=0)return;
  const n=d>1e-6?delta.map(v=>v/d):[1,0,0];
  const speed=n.reduce((a,x,i)=>a+x*(ball.v[i]-w[i]),0);
  const first=!ball.contacts.has(spirit?other.id:other);
  contact(ball,spirit?other.id:other,speed,n);
  if(!spirit)contact(other,ball,speed,n.map(c=>-c));
  for(let i=0;i<3;i++){
   ball.p[i]-=gap*n[i]*(spirit?1:.5);
   if(!spirit)other.p[i]+=gap*n[i]*.5;
   if(speed>0){
    ball.v[i]-=n[i]*speed*(spirit?1.35:.91);
    if(!spirit)w[i]+=n[i]*speed*.91;
   }
  }
  if(spirit&&first)other.kick(n);
 }
 function tick(now,spirits=[]){let dt=Math.min((now-previous)/1000,.05);previous=now;if(paused||document.hidden||!balls.length)return;accumulator+=dt;
  const step=1/120,bounce=+$('#ball-bounce').value,gravity=+$('#ball-gravity').value,down=sceneGravity(getState());
  while(accumulator>=step){accumulator-=step;for(let j=balls.length-1;j>=0;j--){
     const ball=balls[j];ball.next=new Set();
     if(ball.broken!==null&&(ball.broken+=step)>.82)balls.splice(j,1);
    }
    for(const ball of balls){if(ball.broken!==null)continue;const{p,v}=ball;
    const travel=step*(.62+.38*Math.min(1,ballRadius(p)/.06));
    for(let i=0;i<3;i++){v[i]+=down[i]*gravity*travel;p[i]+=v[i]*travel;}
    const radius=ballRadius(p);
    for(const[i,lo,hi]of [[0,-.68,.68],[1,-.9,.9],[2,-1.2,1.55]]){if(p[i]-radius<lo){p[i]=lo+radius;if(v[i]<0){contact(ball,i,Math.abs(v[i]),axis(i,-1));v[i]=-v[i]*bounce;}}if(p[i]+radius>hi){p[i]=hi-radius;if(v[i]>0){contact(ball,i,Math.abs(v[i]),axis(i,1));v[i]=-v[i]*bounce;}}}
    const z=surface(...p)+radius;
    if(p[2]<z){ball.next.add("room");const eps=.015;let n=[-(surface(p[0]+eps,p[1],p[2])-surface(p[0]-eps,p[1],p[2]))/(2*eps),-(surface(p[0],p[1]+eps,p[2])-surface(p[0],p[1]-eps,p[2]))/(2*eps),1];const length=Math.hypot(...n);n=n.map(c=>c/length);p[2]=Math.min(1.5,z);const vn=v.reduce((sum,c,i)=>sum+c*n[i],0);if(vn<0){contact(ball,"room",-vn,n.map(c=>-c));for(let i=0;i<3;i++)v[i]-=(1+bounce)*vn*n[i];} }
    // Keep the sphere inside the image frustum as it moves toward the viewer.
    const bounds=[Math.min(.75,innerWidth/(innerHeight*getState().zoom))*(3-p[2])/3,(3-p[2])/3];for(let i=0;i<2;i++){const limit=Math.max(radius,bounds[i]-radius);if(Math.abs(p[i])>limit){const sign=Math.sign(p[i]);p[i]=sign*limit;if(v[i]*sign>0){contact(ball,i,Math.abs(v[i]),axis(i,sign));v[i]*=-bounce;}}}
    const speed=Math.hypot(...v);if(speed>3)for(let i=0;i<3;i++)v[i]*=3/speed;
   }
   for(let j=0;j<balls.length;j++){
    const a=balls[j];if(a.broken!==null)continue;
    for(const f of spirits)if(a.broken===null&&f.opacity>.2)collide(a,f,true);
    for(let k=j+1;k<balls.length;k++)if(a.broken===null&&balls[k].broken===null)collide(a,balls[k],false);
   }
   for(const a of balls)a.contacts=a.next;
  }updateStatus();
 }
 const vs=`#version 300 es
 precision highp float;in vec3 impactSize;out vec2 localUV;flat out vec2 hit;in vec2 phase;flat out vec2 stage;in vec3 position;in vec3 color;uniform float aspect,zoom,dolly;out vec3 tint;out float centerW;out float visualRadius;
 void main(){stage=phase;tint=color;centerW=3.-dolly*position.z;float fit=min(1.,aspect/.75);gl_Position=vec4(position.x*3.*zoom*fit/aspect,position.y*3.*zoom*fit,(centerW-3.)*.2,centerW);
  // Rotate the whole atlas tile, including the debris beyond the sphere.
  hit=impactSize.xy;visualRadius=impactSize.z*dolly;
  localUV=vec2(gl_VertexID&1,gl_VertexID>>1);
  mat2 turn=mat2(-hit.y,hit.x,-hit.x,-hit.y);
  vec2 offset=turn*(localUV*2.-1.)*1.22*impactSize.z;
  gl_Position.xy+=offset*3.*zoom*fit/vec2(aspect,1.);
 }`;
 const fs=`#version 300 es
 precision highp float;in vec3 tint;in float centerW;in float visualRadius;out vec4 outColor;
 uniform sampler2D diffuseMap,normalMap,reliefMap;
 flat in vec2 stage;in vec2 localUV;flat in vec2 hit;
 void main(){
  vec2 uv=(vec2(stage.x,0.)+clamp(localUV,.005,.995))/vec2(8.,1.);
  vec4 glass=texture(diffuseMap,uv),normal=texture(normalMap,uv);
  float h=texture(reliefMap,uv).r;
  float coverage=normal.a*stage.y;
  if(coverage<.04)discard;
  vec3 N=normalize(normal.xyz*2.-1.);
  N.xy=mat2(-hit.y,hit.x,-hit.x,-hit.y)*N.xy;
  float spec=pow(max(dot(N,normalize(vec3(-.43,.58,.76))),0.),19.);
  float rim=pow(1.-max(0.,N.z),2.);
  float w=centerW-visualRadius*clamp(1.45-h,0.,1.);
  gl_FragDepth=.5+.1*(w-3.)/w;
  vec3 c=glass.rgb*mix(vec3(1.),tint,.78)*1.22+vec3(spec*.64+rim*.17+smoothstep(.76,.98,glass.r)*.47);
  outColor=vec4(c,coverage*(.56+.42*smoothstep(.48,.93,h)));
 }`;
 function shader(type,source){const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;}
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 const vao=gl.createVertexArray(),buffer=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);for(const[name,offset]of [['position',0],['color',12],['phase',24],['impactSize',32]]){const a=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,offset===24?2:3,gl.FLOAT,false,44,offset);gl.vertexAttribDivisor(a,1);}gl.bindVertexArray(null);
 function lights(){return balls.map(b=>({p:rotate(b.p),falloff:18/Math.pow(ballRadius(b.p)/.06,2),color:b.color.map(c=>c*(b.broken===null?1:Math.max(0,1-b.broken*1.8)))}));}
 function draw(){if(!balls.length)return;gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(balls.flatMap(b=>[...rotate(b.p),...b.color,b.broken===null?Math.ceil(b.count*2/b.strength):Math.min(7,2+Math.floor(b.broken*10)),b.broken===null?1:Math.min(1,(.82-b.broken)*4),...impactDirection(b),ballRadius(b.p)])),gl.DYNAMIC_DRAW);const s=getState();for(const[k,v]of Object.entries({aspect:canvas.width/canvas.height,zoom:s.zoom,dolly:s.dolly??1}))gl.uniform1f(gl.getUniformLocation(program,k),v);['diffuseMap','normalMap','reliefMap'].forEach((key,i)=>{
   gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,atlas[i]);gl.uniform1i(gl.getUniformLocation(program,key),i);
  });
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,balls.length);gl.disable(gl.BLEND);gl.bindVertexArray(null);}
 updateStatus();return{throwBall,tick,lights,draw};
}
