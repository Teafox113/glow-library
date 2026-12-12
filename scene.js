import {createLightBalls} from './light-balls.js?v=11';
import {createFairies} from './fairies.js?v=7';
const $=s=>document.querySelector(s),root='assets/library/';
// Signed axes in the source camera, indexed by drawLayer id.
const normalAxes=[
 [-1,1,1], // hall
 [-1,1,1], // near leaves
 [-1,1,1], // shelves
 [ 1,1,1], // centre case
 [ 1,1,1], // pendant
 [-1,1,1], // floor grass
 [ 1,1,1], // skylight vines
 [-1,1,1]  // moss
];
const defaults={depth:1.1,power:2.2,ambient:.65,radius:1.4,lightZ:1.5,yaw:0,pitch:0,zoom:1,foliageDepth:.8,foliageOffset:.03,groundRoll:26,groundTilt:28,ballColor:"#ffd492",fairyColor:null,lanternLevel:100,lanternKelvin:3000,skyLevel:100,skyKelvin:5500};let state={...defaults},light=[-.25,.35],drag=null;
const fields=[['depth','深度幅度',0,2,.01],['power','光源強度',0,6,.05],['ambient','環境亮度',0,1.5,.01],['radius','光照範圍',.2,4,.05],['lightZ','光源前後',.1,4,.05],['yaw','水平轉角',-12,12,.1],['pitch','垂直轉角',-12,12,.1],['zoom','縮放',.7,1.6,.01],['foliageDepth','近景植被深度幅度',0,1.5,.01],['foliageOffset','近景植被前移量',0,.5,.01],['groundRoll','地面方向 · 畫面傾角',-75,75,1],['groundTilt','地面方向 · 向內傾角',5,85,1]];
$('#controls').innerHTML=fields.map(([id,label,min,max,step])=>`<label for="${id}">${label} <output id="o-${id}">${state[id]}</output></label><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${state[id]}">`).join('');
for(const[id]of fields)$('#'+id).oninput=e=>{state[id]=+e.target.value;$('#o-'+id).value=state[id];};
function sync(){for(const[id]of fields){$('#'+id).value=state[id];$('#o-'+id).value=state[id].toFixed(2);}}
// Approximate white points for the illustrated light layers.
function whitePoint(k){
 const t=k/100;
 const red=t<=66?255:329.699*Math.pow(t-60,-.133205);
 const green=t<=66?99.471*Math.log(t)-161.12:288.122*Math.pow(t-60,-.075515);
 const blue=t>=66?255:t<=19?0:138.518*Math.log(t-10)-305.045;
 return [red,green,blue].map(c=>Math.min(255,Math.max(0,c))/255);
}
const sources=[['lantern','lantern','吊燈'],['sky','window-light','天窗']].map(([key,id,name])=>{
 const panel=document.createElement('section');
 panel.className='fixture';
 panel.innerHTML=`<label><input type="checkbox" id="${id}"> ${name}</label>`;
 $('#fixture-controls').append(panel);
 const toggle=$('#'+id);
 const original=whitePoint(defaults[key+'Kelvin']);
 const sliders=[['Level','亮度',0,200,1,'%'],['Kelvin','色溫',2000,10000,100,' K']].map(([suffix,title,min,max,step,unit])=>{
  const field=key+suffix;
  panel.insertAdjacentHTML('beforeend',`<div class="level"><label for="${field}">${title}</label><output for="${field}"></output></div>
   <input id="${field}" aria-label="${name}${title}" type="range" min="${min}" max="${max}" step="${step}" class="${suffix==='Kelvin'?'temperature':''}">`);
  const input=$('#'+field),output=input.previousElementSibling.querySelector('output');
  function syncSlider(){
   input.value=state[field];
   output.value=state[field]+unit;
   input.setAttribute('aria-valuetext',output.value);
  }
  input.oninput=()=>{state[field]=+input.value;if(suffix==='Level')toggle.checked=state[field]>0;syncSlider();};
  syncSlider();
  if(suffix==='Level')toggle.addEventListener('change',()=>{
   if(toggle.checked&&state[field]===0){state[field]=100;syncSlider();}
  });
  return syncSlider;
 });
 return {toggle,name,
  get level(){return state[key+'Level']},
  setLevel(value){
   state[key+'Level']=Math.round(value);
   toggle.checked=value>=.5;
   sliders[0]();
  },
  reset(){toggle.checked=false;sliders.forEach(syncSlider=>syncSlider());},
  light(){
   const level=toggle.checked?state[key+'Level']/100:0;
   const color=whitePoint(state[key+'Kelvin']);
   return [...color.map((c,i)=>c/original[i]),level];
  }};
});
$('#reset').onclick=()=>{ui.reset();$('#color').value='#ffd9a1';state={...defaults};light=[-.25,.35];sync();ui.paint();sources.forEach(source=>source.reset());};
$('#export').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify({state,light,normalAxes,lantern:$('#lantern').checked,skylight:$('#window-light').checked,interaction:tool,ballPower:+$('#ball-power').value,gravity:+$('#ball-gravity').value,bounce:+$('#ball-bounce').value,fairyPower:+$('#fairy-power').value,speed:+$('#speed').value,normalSource:$('#normals').value,flipY:$('#flip').checked,foliageVisible:$('#foliage').checked,foliageNormalSource:$('#foliage-normals').value,foliageFlipY:$('#foliage-flip').checked,apiCalls:0,apiTokens:0},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='library-webgl-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),500);};
const assets=['background-night-unlit-color','background-day-window-color','background-night-lantern-color','sky-hall-day','hall-normal','shelves-color','shelves-normal','aisle-depth','leaves-depth','plants-front-color','plants-front-normal','fairy-flight-color','fairy-flight-normal','fairy-flight-depth'].map(n=>['library-'+n+'.webp']);
import {interfaceFor} from './ui.js?v=7';
assets.push(['library-sky-hall-night.webp','室內・星夜'],['library-sky-center-night.webp','中間書櫃・星夜']);
assets.push(...[["library-plants-floor-color.webp","地面雜草彩色"],["library-plants-floor-normal.webp","地面雜草法線"],["library-plants-skylight-color.webp","天窗垂藤彩色"],["library-plants-skylight-normal.webp","天窗垂藤法線"],["library-plants-moss-color.webp","蘑菇苔蘚彩色"],["library-plants-moss-normal.webp","蘑菇苔蘚法線"]]);
assets.push(...[["library-sky-center-day.webp","中間書櫃・白天"],["library-center-normal.webp","中間書櫃・法線"],["library-center-depth.webp","中間書櫃・深度"],["library-pendant-color.webp","吊燈・彩色"],["library-pendant-normal.webp","吊燈・法線"],["library-pendant-depth.webp","吊燈・深度"],["library-crystal-color.webp","水晶球・彩色"],["library-crystal-normal.webp","水晶球・法線"],["library-crystal-depth.webp","水晶球・深度"]]);
let tool='summon';
const ui=interfaceFor($,()=>state,mode=>tool=mode);
const canvas=$('#gl'),gl=canvas.getContext('webgl2',{antialias:true,preserveDrawingBuffer:false});
try{if(!gl)throw Error('瀏覽器未提供 WebGL2，請啟用硬體加速');
const vs=`#version 300 es
precision highp float;
in vec2 uv;in vec3 bary;uniform sampler2D depthMap,backgroundDepth;uniform float depthScale,aspect,zoom,dolly,layer,foliageScale,foliageOffset;uniform float swing;uniform vec2 angles;out vec2 tex;out vec3 pos;out vec3 bc;
void main(){tex=uv;bc=bary;
 // R stores visible collision depth. G and B continue across occluded boundaries.
 vec3 fields=texture(backgroundDepth,uv).rgb;
 float z=((layer<.5?fields.g:fields.b)-.5)*depthScale;
 if(layer==1.)z=max(z+.008,(texture(depthMap,uv).r-.5)*foliageScale)+foliageOffset;
 // Reuse the support surface so each patch follows its anchor under tilt.
 if(layer==5.||layer==6.)z=(fields.g-.5)*depthScale+(layer==5.?.001:.015);
 if(layer==7.)z=(fields.b-.5)*depthScale+.001;
 vec2 at=uv;
 if(layer==3.){
  vec4 relief=texture(depthMap,uv);
  float bracket=smoothstep(.436,.462,uv.x)*smoothstep(.696,.72,uv.y);
  z=mix(.01+.046*(mix(.85,relief.r,relief.a)-.85),.048,bracket)*depthScale;
 }
 if(layer==4.){
  vec2 q=(uv*vec2(256.)-vec2(86.,210.));
  at=vec2(838.,1696.)/vec2(1752.,2336.)+mat2(cos(swing),sin(swing),-sin(swing),cos(swing))*q/vec2(1752.,2336.);
  z=(.048+.009*texture(depthMap,uv).r)*depthScale;
 }
 float distance=3.-z;vec3 p=vec3((at.x*2.-1.)*.75*distance/3.,(at.y*2.-1.)*distance/3.,z);float a=angles.x,b=angles.y;p=vec3(cos(a)*p.x+sin(a)*p.z,p.y,-sin(a)*p.x+cos(a)*p.z);p=vec3(p.x,cos(b)*p.y-sin(b)*p.z,sin(b)*p.y+cos(b)*p.z);float w=3.-dolly*p.z;
 vec2 travel=smoothstep(vec2(0.),vec2(.22),min(at,1.-at));
 p.xy=mix((at*2.-1.)*vec2(.75,1.)*w/3.,p.xy,travel);
 pos=p;float fit=min(1.,aspect/.75);gl_Position=vec4(p.x*3.*zoom*fit/aspect,p.y*3.*zoom*fit,(w-3.)*.2,w);}`;
const fs=`#version 300 es
precision highp float;
in vec2 tex;in vec3 pos;in vec3 bc;out vec4 outColor;uniform sampler2D colorMap,normalMap,depthMap,dayMap,lanternMap,unlit,nightMap;
uniform float layer;
uniform vec4 lanternLight,skyLight;uniform vec2 lanternUV;
vec3 illuminate(vec3 light,vec4 setting){
 // Retain the painted gradients and normalize luminance independently of hue.
 vec3 weights=vec3(.2126,.7152,.0722);
 vec3 tinted=light*setting.rgb;
 float luma=dot(light,weights);
 return tinted*setting.a*luma/max(dot(tinted,weights),.00001);
}
uniform vec3 mapAxes;uniform float swing;uniform vec3 lamp,tint;uniform int lightCount;uniform vec3 positions[16];uniform vec4 radiance[16];uniform float power,ambient,radius,normalMode,flipY,viewMode;uniform vec2 angles;
void main(){vec4 sampleColor=texture(colorMap,tex);float alpha=sampleColor.a;if(alpha<.015)discard;vec3 base=sampleColor.rgb;
vec2 ld=(tex-lanternUV)*vec2(.75,1.);
 float distance2=dot(ld,ld);
// The off state is an independent starry-night plate. All layers share the same daylight level.
 float daylight=min(skyLight.a,1.);
 float localLamp=exp(-22.*distance2);
 vec3 material=base;
 if(layer==0.||layer==3.){
  vec3 night=texture(nightMap,tex).rgb;
  vec3 day=base;
  // Preserve stars only at night. The daylight plate replaces the night colours at 100%.
  vec3 daylightColor=illuminate(day,vec4(skyLight.rgb,1.));
  base=mix(night,daylightColor,daylight);
  vec2 beam=(tex-vec2(.26,.96))*vec2(.75,1.);
  vec2 shaft=(tex-vec2(.39,.73))*vec2(.75,1.);
  shaft.x+=.37*shaft.y;
  float sun=exp(-12.*dot(beam,beam))+.64*exp(-58.*shaft.x*shaft.x-5.*shaft.y*shaft.y);
  base+=illuminate(day*vec3(.23,.20,.14)*sun,skyLight);
  base+=daylightColor*.42*max(0.,skyLight.a-1.);
  base+=illuminate(day*vec3(.86,.55,.20)*localLamp+vec3(.32,.17,.04)*exp(-530.*distance2),lanternLight);
 }else if(layer==4.){
  float glass=smoothstep(.54,.87,base.r)*smoothstep(.4,.72,base.g);
  base=mix(base*mix(.35,.65,daylight),mix(vec3(.075,.10,.15),vec3(.34,.26,.21),daylight)+illuminate(base*1.2,lanternLight),glass);
  material=base;
 }else if(layer==2.){
  vec3 reference=texture(unlit,tex).rgb;
  vec3 warm=illuminate(max(texture(lanternMap,tex).rgb-reference,vec3(0.)),lanternLight);
  vec3 sun=illuminate(max(texture(dayMap,tex).rgb-reference,vec3(0.)),skyLight);
  base*=mix(vec3(.50,.57,.68),vec3(.89),daylight);
  base+=max(warm,sun)+.24*min(warm,sun);
 }else{
  float beam=length((tex-vec2(.26,.96))*vec2(.75,1.));
  base*=mix(vec3(.39,.48,.62),vec3(.94),daylight);
  base+=material*(illuminate(vec3(.47,.42,.32),skyLight)*exp(-beam*3.)+illuminate(vec3(.95,.64,.26)*localLamp,lanternLight));
 }
vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
if(n.z<0.)n=-n;
if(normalMode>.5){
 vec4 detail=texture(normalMap,tex);
 float weight=detail.a*(layer==1.||layer>=5.?1.:.58);
 // Position derivatives already include camera rotation. Transform only the source map.
 vec3 m=(detail.rgb*2.-1.)*mapAxes*vec3(1.,flipY,1.);
 if(layer==4.)m.xy=mat2(cos(swing),sin(swing),-sin(swing),cos(swing))*m.xy;
 float a=angles.x,b=angles.y;
 m.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*m.xz;
 m.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*m.yz;
 if(dot(m,m)>.0001){
  vec3 blended=mix(n,normalize(m),weight);
  if(dot(blended,blended)>.0001)n=normalize(blended);
 }
}
vec3 delta=lamp-pos;float dist=length(delta);float diffuse=max(dot(n,normalize(delta)),0.);float falloff=1./(1.+dist*dist/(radius*radius));vec3 linear=pow(base,vec3(2.2))*(ambient+power*diffuse*falloff*tint);for(int i=0;i<16;i++){
 if(i>=lightCount)break;
 vec3 ray=positions[i]-pos;
 float d2=max(dot(ray,ray),.000001);
 float lambert=max(dot(n,ray)*inversesqrt(d2),0.);
 linear+=pow(material,vec3(2.2))*radiance[i].rgb*lambert/(1.+d2*radiance[i].a);
}
vec3 color=pow(max(linear,vec3(0.)),vec3(1./2.2));if(layer==0.||layer==3.||layer==5.||layer==6.){
  float peak=max(color.r,max(color.g,color.b));
  if(peak>.76)color*=(.76+.24*(1.-exp(-4.17*(peak-.76))))/peak;
 }
 if(viewMode==1.)color=base;if(viewMode==2.){vec3 depths=texture(depthMap,tex).rgb;color=vec3(layer==1.||layer==3.||layer==4.?depths.r:layer==2.||layer==7.?depths.b:depths.g);}if(viewMode==3.)color=n*.5+.5;if(viewMode==4.){vec3 edge=smoothstep(vec3(0.),fwidth(bc)*1.1,bc);color=mix(vec3(.2,.9,.7),base*.3,min(edge.x,min(edge.y,edge.z)));}outColor=vec4(color,alpha);}`;
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
const verts=[],nx=108,ny=144;function tri(a,b,c){[a,b,c].forEach((v,i)=>verts.push(...v,...[0,1,2].map(j=>+(i===j))));}for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const a=[x/nx,y/ny],b=[(x+1)/nx,y/ny],c=[x/nx,(y+1)/ny],d=[(x+1)/nx,(y+1)/ny];tri(a,b,c);tri(b,d,c);}
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);for(const[name,size,offset]of[['uv',2,0],['bary',3,8]]){const a=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,20,offset);}
const uniforms={};const loc=n=>uniforms[n]??(uniforms[n]=gl.getUniformLocation(program,n));const textures=new Map();
const collisionMaps={};
async function texture(file){const im=new Image();im.src=root+file;await im.decode();if(file.includes('-depth.')||file==='library-plants-front-color.webp')collisionMaps[file]=im;const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);if(file.endsWith('-color.webp')||file.includes('fairy-flight-')){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);}gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);textures.set(file,t);}
await Promise.all(assets.map(([file])=>texture(file)));gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(.03,.05,.08,1);
const fairies=createFairies(gl,['color','normal','depth'].map(k=>textures.get('library-fairy-flight-'+k+'.webp')),collisionMaps,shader);
const balls=createLightBalls(gl,canvas,()=>state,collisionMaps,['color','normal','depth'].map(k=>textures.get('library-crystal-'+k+'.webp')));
let paused=false;
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'繼續飛行':'暫停飛行';};
$('#clear').onclick=fairies.clear;
$('#regroup').onclick=()=>fairies.reset(ui.fairy());
let swing=0,omega=0,prevTime=performance.now(),lampU=.506,lampV=.327;
 function pendulum(now){
  const dt=Math.min(.05,Math.max(0,(now-prevTime)/1000));prevTime=now;
  const target=((state.viewYaw??state.yaw)*.026-(state.viewPitch??state.pitch)*.006);
  omega+=(49*Math.sin(target-swing)-3.5*omega)*dt;
  swing=Math.max(-.55,Math.min(.55,swing+omega*dt));
  lampU=(838+49*Math.cos(swing)+124*Math.sin(swing))/1752;
  lampV=(640+124*Math.cos(swing)-49*Math.sin(swing))/2336;
  gl.uniform1f(loc('swing'),swing);gl.uniform2f(loc('lanternUV'),lampU,1-lampV);
 }
 const fixtures=[['#lantern',.505,.327,.036,.043],['#window-light',.258,.04,.067,.047]];
function fixture(e){
 const r=canvas.getBoundingClientRect(),scale=Math.min(r.width/.75,r.height)*1*state.zoom;
 for(const [id,u,v,rx,ry] of fixtures){
  const [x,y]=id==='#lantern'?fairies.project(lampU,lampV,state,r,.048*state.depth):fairies.project(u,v,state,r);
  if(Math.hypot((e.clientX-x)/Math.max(17,rx*.75*scale),(e.clientY-y)/Math.max(19,ry*scale))<=1)return $(id);
 }
}
function summon(e){
 const r=canvas.getBoundingClientRect(),scale=Math.min(r.width/.75,r.height)*1*state.zoom;
 let u=.5,v=.5;
 for(let i=0;i<4;i++){
  const [x,y]=fairies.project(u,v,state,r);
  u=Math.max(0,Math.min(.999,u+(e.clientX-x)/(.75*scale)));
  v=Math.max(0,Math.min(.999,v+(e.clientY-y)/scale));
 }
 const [x,y]=fairies.project(u,v,state,r);
 if(Math.hypot(x-e.clientX,y-e.clientY)<scale*.045)fairies.add(u,v,false,ui.fairy());
}
const meter=$('#dimmer');
function endDrag(){
 drag=null;
 meter.hidden=true;
}
function dim(e){
 if(e.pointerId!==drag.id)return;
 const dy=drag.y-e.clientY;
 if(!drag.moved){
  if(Math.abs(dy)<6)return;
  drag.moved=true;
 }
 // Leave enough travel to reach full brightness near the top bezel.
 const gain=dy>0?Math.max(1,(200-drag.level)/Math.max(18,drag.y-3)):1;
 drag.level=Math.max(0,Math.min(200,drag.level+dy*gain));
 drag.y=e.clientY;
 drag.source.setLevel(drag.level);
 meter.value=drag.source.name+'　'+drag.source.level+'%';
 meter.hidden=false;
}
canvas.onpointerdown=e=>{
 if(ui.down(e)){endDrag();return;}
 if(e.button!==0)return;
 const target=fixture(e);if(target===$('#lantern'))omega+=swing>0?-1.65:1.65;
 if(target){
  const source=sources.find(s=>s.toggle===target);
  drag={source,id:e.pointerId,y:e.clientY,level:source.toggle.checked?source.level:0,moved:false};
  canvas.setPointerCapture(e.pointerId);
  return;
 }
 if(tool==='throw'||tool==='summon'){ui.tap(e,()=>{if(tool==='throw')balls.throwBall(e);else summon(e);});return;}

 drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);if(tool==='light')moveLight(e);};function moveLight(e){const r=canvas.getBoundingClientRect();const fit=Math.min(1,(r.width/r.height)/.75)*1;light=[((e.clientX-r.left)/r.width*2-1)*r.width/r.height/state.zoom/fit,(1-(e.clientY-r.top)/r.height*2)/state.zoom/fit];}
canvas.onpointermove=e=>{
 if(ui.move(e)){endDrag();sync();return;}
 if(drag?.source){dim(e);return;}
 if(!drag){canvas.style.cursor=fixture(e)?'ns-resize':tool==='orbit'?'grab':'crosshair';return;}
 if(tool==='light')moveLight(e);
 else{
  state.yaw=Math.max(-12,Math.min(12,state.yaw+(e.clientX-drag.x)*.08));
  state.pitch=Math.max(-12,Math.min(12,state.pitch+(e.clientY-drag.y)*.08));
  sync();
 }
 drag={x:e.clientX,y:e.clientY};
};
canvas.onpointerup=canvas.onpointercancel=e=>{
 ui.up(e);
 if(drag?.source && drag.id===e.pointerId && e.type==='pointerup'){
  dim(e);
  if(!drag.moved){
   if(!drag.source.level)drag.source.setLevel(100);
   else drag.source.toggle.click();
  }
 }
 endDrag();
};
canvas.addEventListener('wheel',e=>{e.preventDefault();state.zoom=Math.max(.7,Math.min(1.6,state.zoom-e.deltaY*.001));sync();},{passive:false});
function frame(now=performance.now()){ui.update();gl.useProgram(program);gl.bindVertexArray(null);const activeFairies=fairies.tick(now,state,paused?0:+$('#speed').value,$('#foliage').checked);
pendulum(now);balls.tick(now,activeFairies);
const movingLights=[...activeFairies,...balls.lights()];
gl.uniform1i(loc('lightCount'),movingLights.length);
if(movingLights.length){
 const fairyPower=+$('#fairy-power').value,ballPower=+$('#ball-power').value;
 gl.uniform3fv(loc('positions[0]'),new Float32Array(movingLights.flatMap(b=>b.p)));
 gl.uniform4fv(loc('radiance[0]'),new Float32Array(movingLights.flatMap((b,i)=>{
  const fairy=i<activeFairies.length;
  return [...b.color.map(c=>c*(fairy?fairyPower:ballPower)),fairy?42:b.falloff];
 })));
}
const r=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio,2,1800/r.height);const w=Math.round(r.width*ratio),h=Math.round(r.height*ratio);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1f(loc('layer'),0);
gl.uniform4fv(loc('lanternLight'),sources[0].light());
gl.uniform4fv(loc('skyLight'),sources[1].light());
for(const [unit,name,file] of [[6,'unlit','library-background-night-unlit-color.webp'],[4,'dayMap','library-background-day-window-color.webp'],[5,'lanternMap','library-background-night-lantern-color.webp']]){
 gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,textures.get(file));gl.uniform1i(loc(name),unit);
}
gl.uniform1f(loc('foliageScale'),state.foliageDepth);gl.uniform1f(loc('foliageOffset'),state.foliageOffset);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,textures.get('library-aisle-depth.webp'));gl.uniform1i(loc('backgroundDepth'),3);
function drawLayer(layer,color,depth,normal){
 gl.uniform1f(loc('layer'),layer);
 if(layer===0||layer===3){
  gl.activeTexture(gl.TEXTURE7);
  gl.bindTexture(gl.TEXTURE_2D,textures.get(layer===0?'library-sky-hall-night.webp':'library-sky-center-night.webp'));
  gl.uniform1i(loc('nightMap'),7);
 }
 gl.uniform3fv(loc('mapAxes'),normalAxes[layer]);
 const foliage=layer===1||layer>=5;
 gl.uniform1f(loc('normalMode'),+$(foliage?'#foliage-normals':'#normals').value);
 gl.uniform1f(loc('flipY'),$(foliage?'#foliage-flip':'#flip').checked?-1:1);
 [['colorMap',color],['depthMap',depth],['normalMap',normal]].forEach(([key,file],i)=>{
  gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,textures.get(file));gl.uniform1i(loc(key),i);
 });
 gl.drawArrays(gl.TRIANGLES,0,verts.length/5);
}
for(const[n,v]of Object.entries({depthScale:state.depth,aspect:w/h,zoom:state.zoom,dolly:state.dolly,power:state.power,ambient:state.ambient,radius:state.radius,normalMode:+$('#normals').value,flipY:$('#flip').checked?-1:1,viewMode:+$('#view').value}))gl.uniform1f(loc(n),v);gl.uniform2f(loc('angles'),(state.viewYaw??state.yaw)*Math.PI/180,(state.viewPitch??state.pitch)*Math.PI/180);gl.uniform3f(loc('lamp'),...light,state.lightZ);const hex=$('#color').value;gl.uniform3f(loc('tint'),...([1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)));
drawLayer(0,'library-sky-hall-day.webp','library-aisle-depth.webp','library-hall-normal.webp');
gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
if($('#foliage').checked){
 drawLayer(5,'library-plants-floor-color.webp','library-aisle-depth.webp','library-plants-floor-normal.webp');
 drawLayer(6,'library-plants-skylight-color.webp','library-aisle-depth.webp','library-plants-skylight-normal.webp');
}
drawLayer(3,'library-sky-center-day.webp','library-center-depth.webp','library-center-normal.webp');
drawLayer(4,'library-pendant-color.webp','library-pendant-depth.webp','library-pendant-normal.webp');
drawLayer(2,'library-shelves-color.webp','library-aisle-depth.webp','library-shelves-normal.webp');
if($('#foliage').checked)drawLayer(7,'library-plants-moss-color.webp','library-aisle-depth.webp','library-plants-moss-normal.webp');
if($('#foliage').checked)drawLayer(1,'library-plants-front-color.webp','library-leaves-depth.webp','library-plants-front-normal.webp');
gl.disable(gl.BLEND);
if($('#view').value==='0'){balls.draw();fairies.draw(activeFairies,w/h,state.zoom,{dolly:state.dolly,
  lamp:[...light,state.lightZ],tint:[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255*state.power),
  pendant:fairies.point(lampU,lampV,state,.052*state.depth),lantern:sources[0].light(),sky:sources[1].light(),
  tilt:[state.viewYaw??state.yaw,-(state.viewPitch??state.pitch)].map(a=>a*Math.PI/180)
 });}
$('#fairy-status').textContent=activeFairies.length+' / 8 隻 · 滿額時替換最早的一隻';
$('#status').hidden=true;
requestAnimationFrame(frame);}
frame();canvas.dataset.ready='true';
}catch(e){$('#status').hidden=false;$('#status').textContent='無法啟動：'+e.message;console.error(e);}
