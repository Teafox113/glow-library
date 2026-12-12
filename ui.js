export function interfaceFor($,getState,setTool){
 const names={throw:'水晶球',summon:'小精靈',light:'拖曳打光'};
 const tools=[...document.querySelectorAll('[data-tool]')];
 const colors=['#ffb342','#fff1cc','#fc587f','#c892ff','#689aff','#4bdfff','#5cffae','#ffffff'];
 const labels=['琥珀','暖白','玫紅','淡紫','藍','冰青','薄荷','白'];
 let mode='summon';
 const value=()=>mode==='light'?$('#color').value:mode==='throw'?getState().ballColor:getState().fairyColor;
 function paint(){
  const color=value();
  $('#palette').style.setProperty('--paint',color||'conic-gradient(#ff9978,#ffdf68,#73ffff,#bd88ff,#ff9978)');
  $('#color-title').textContent=names[mode]+'光色';
  $('#picker').value=color||'#4bdfff';
  $('#rainbow').hidden=mode!=='summon';
  for(const b of tools)b.setAttribute('aria-pressed',b.dataset.tool===mode);
  for(const b of $('#swatches').children)b.setAttribute('aria-pressed',b.dataset.color===color);
 }
 function choose(color){
  if(mode==='light')$('#color').value=color;
  else if(mode==='throw')getState().ballColor=color;
  else getState().fairyColor=color;
  paint();
 }
 function show(id,on){
  $('#'+id).hidden=!on;
  $(id==='colors'?'#palette':'#open').setAttribute('aria-expanded',on);
  if(id==='settings')$('#open').hidden=on;
 }
 function close(){show('colors',false);show('settings',false)}
 for(const b of tools)b.onclick=()=>{close();mode=b.dataset.tool;setTool(mode);paint()};
 colors.forEach((color,i)=>{
  const b=document.createElement('button');b.style.background=color;b.dataset.color=color;
  b.setAttribute('aria-label',labels[i]);b.onclick=()=>{choose(color);close()};$('#swatches').append(b);
 });
 $('#picker').oninput=e=>choose(e.target.value);
 $('#picker').onchange=close;
 $('#color').oninput=paint;
 $('#rainbow').onclick=()=>{choose(null);close()};
 $('#palette').onclick=()=>{show('settings',false);show('colors',$('#colors').hidden)};
 $('#open').onclick=()=>{show('colors',false);show('settings',true);$('#close').focus()};
 $('#close').onclick=()=>{close();$('#open').focus()};
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 document.querySelector('main').addEventListener('pointerdown',e=>{
  if(!$('#settings').hidden||!$('#colors').hidden){close();e.stopPropagation()}
 },true);
 paint();
 function fairy(){
  const c=getState().fairyColor;
  return c?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255):null;
 }
 const tilt=$('#tilt'),msg=$('#motion'),sensor=window.DeviceOrientationEvent;
 let active=false,origin=null,tx=0,ty=0,offsetX=0,offsetY=0,timer;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const diff=(x,y)=>(x-y+540)%360-180;
 function center(){origin=null;tx=ty=0}
 function orientation(e){
  if(!active||!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;
  if(!origin){origin=e;clearTimeout(timer);msg.textContent='輕輕傾斜手機改變視角。雙指可旋轉、縮放。'}
  const a=(screen.orientation?.angle??window.orientation??0)*Math.PI/180;
  const x=diff(e.gamma,origin.gamma),y=diff(e.beta,origin.beta);
  tx=clamp((x*Math.cos(a)+y*Math.sin(a))*.38,-8,8);
  ty=clamp((y*Math.cos(a)-x*Math.sin(a))*.32,-7,7);
 }
 function stop(){
  clearTimeout(timer);active=false;window.removeEventListener('deviceorientation',orientation);center();
  tilt.textContent='啟用手機傾斜';msg.textContent='雙指拖曳調整視角，張開推近，捏合拉遠。';
 }
 async function start(){
  if(active){stop();return}
  try{
   if(!sensor||!window.isSecureContext)throw Error();
   if(sensor.requestPermission&&await sensor.requestPermission()!=='granted')throw Error();
   active=true;center();tilt.textContent='關閉手機傾斜';msg.textContent='請保持手機在舒適的觀看角度。';
   window.addEventListener('deviceorientation',orientation);
   timer=setTimeout(()=>{if(!origin){stop();msg.textContent='未收到方向資料，可改用雙指拖曳。'}},3500);
  }catch{stop();msg.textContent='無法取得方向感測器權限，可改用雙指拖曳。'}
 }
 if(sensor?.requestPermission&&navigator.maxTouchPoints){
  const allow=document.createElement('button');allow.id='allow';allow.textContent='啟用傾斜';
  allow.onclick=async()=>{await start();allow.remove();if(!active)show('settings',true)};
  document.body.append(allow);
 }
 tilt.onclick=()=>{document.querySelector('#allow')?.remove();start()};$('#center').onclick=()=>{center();getState().yaw=getState().pitch=0;syncAxes()};
 window.addEventListener('orientationchange',center);
 if(sensor&&!sensor.requestPermission&&navigator.maxTouchPoints&&!matchMedia('(prefers-reduced-motion: reduce)').matches)start();
 function syncAxes(){
  for(const k of ['yaw','pitch','zoom']){
   $('#'+k).value=getState()[k];$('#o-'+k).value=getState()[k].toFixed(2);
  }
 }
 // Camera offsets are added after the manual controls, never accumulated into them.
 function update(){
  offsetX+=(tx-offsetX)*.12;offsetY+=(ty-offsetY)*.12;
  const s=getState();
  // Blend optical zoom with a modest forward camera move, preserving the neutral view.
  s.dolly=1+.45*Math.max(0,s.zoom-1);
  s.viewYaw=clamp(s.yaw+offsetX,-12,12);s.viewPitch=clamp(s.pitch+offsetY,-12,12);
 }
 const fingers=new Map(),moved=new Set();
 let previous=null,pending=null,gesture=null;
 function pair(){
  const [a,b]=fingers.values();
  return [(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))];
 }
 function down(e){
  if(e.pointerType!=='touch')return false;
  fingers.set(e.pointerId,e);e.target.setPointerCapture(e.pointerId);
  if(fingers.size>1){pending=null;gesture=null;moved.clear();previous=pair();return true}
  return false;
 }
 function tap(e,fn){if(e.pointerType==='touch')pending=fn;else fn()}
 function move(e){
  if(!fingers.has(e.pointerId))return false;
  fingers.set(e.pointerId,e);
  if(fingers.size<2)return false;
  const next=pair(),s=getState();
  if(!gesture){
   const spread=Math.abs(next[2]-previous[2]);
   const pan=Math.hypot(next[0]-previous[0],next[1]-previous[1]);
   moved.add(e.pointerId);
   if(Math.max(spread,pan)<(moved.size<2?16:5))return true;
   gesture=spread>pan?'zoom':'orbit';
  }
  if(gesture==='zoom'){
   s.zoom=clamp(s.zoom*Math.pow(next[2]/previous[2],.65),.7,1.6);
   previous=next;
   return true;
  }
  s.yaw=clamp(s.yaw+(next[0]-previous[0])*.1,-12,12);
  s.pitch=clamp(s.pitch+(next[1]-previous[1])*.1,-12,12);
  previous=next;
  return true;
 }
 function up(e){
  fingers.delete(e.pointerId);
  if(e.type==='pointerup'&&pending)pending();
  pending=null;gesture=null;moved.clear();previous=fingers.size>=2?pair():null;
 }
 return {update,paint,fairy,down,tap,move,up,reset:center};
}
