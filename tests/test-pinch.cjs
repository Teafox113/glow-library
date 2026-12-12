const fs=require('fs'),assert=require('node:assert');
const src=fs.readFileSync('./ui.js','utf8');
const state={yaw:0,pitch:0,zoom:1};
const ui=Function('getState','let tx=0,ty=0,offsetX=0,offsetY=0;const paint=null,fairy=null,center=null,clamp=(v,l,h)=>Math.min(h,Math.max(l,v));'+src.slice(src.indexOf('function update()'),src.lastIndexOf('}')))(()=>state);
const touch=(pointerId,clientX)=>({pointerType:'touch',pointerId,clientX,clientY:100,target:{setPointerCapture(){}},type:'pointerup'});
let taps=0;
function gesture(x,y){
 const a=touch(1,100),b=touch(2,200);
 ui.down(a);ui.tap(a,()=>taps++);ui.down(b);
 ui.move(touch(1,x));ui.move(touch(2,y));ui.update();ui.up(a);ui.up(b);
 assert.equal(taps,0);console.log(state.zoom,state.dolly,state.yaw);
}
gesture(80,220);assert(state.zoom>1&&state.dolly>1&&state.yaw===0);
gesture(132,168);assert(state.zoom===.7&&state.dolly===1);
gesture(110,210);assert(state.yaw===1&&state.zoom===.7);
gesture(-100,400);assert.equal(state.zoom,1.6);
