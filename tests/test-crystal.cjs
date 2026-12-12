const fs=require('fs'),sharp=require('sharp'),assert=require('node:assert');
(async()=>{
const root='./',read=f=>fs.readFileSync(root+f,'utf8');
const images={};
for(const f of ['aisle-depth','leaves-depth','plants-front-color']){
 images['library-'+f+'.webp']=await sharp(root+'assets/library/library-'+f+'.webp').resize(438,584).ensureAlpha().raw().toBuffer();
}
const src=read('scene-gravity.js').replace('export ','')+read('light-balls.js').replace(/import.*;/,'').replace('export ','').split(' const vs=')[0]+'return {impactDirection,surface,ballRadius,balls,tick,throwBall,getHits:()=>hits};}return createLightBalls;';
let image;
const ctx={drawImage(im){image=im},getImageData(){return {data:image}}};
const elements={},document={createElement:()=>({getContext:()=>ctx}),querySelector:id=>elements[id]??={checked:true,value:id==='#ball-bounce'?.88:.65}};
const create=Function('document','innerWidth','innerHeight','performance',src)(document,390,844,{now:()=>0});
const state={yaw:0,pitch:0,depth:1.1,zoom:1,ballColor:'#ffba99',foliageDepth:.8,foliageOffset:.03};
const canvas={getBoundingClientRect:()=>({left:0,top:0,width:390,height:844})};
function launch(x=195,y=422){
 const sim=create(null,canvas,()=>state,images);
 sim.throwBall({clientX:x,clientY:y});return sim;
}
const s=launch(),b=s.balls[0];let kicks=0;
s.tick(10,[{id:1,world:[0,0,.85],velocity:[0,0,0],size:1,opacity:1,kick:()=>kicks++}]);
assert(kicks===1&&b.v[2]>0&&b.count===1);
const pair=launch();pair.throwBall({clientX:220,clientY:422});pair.balls[0].v[0]=1;
pair.tick(10);assert.equal(pair.getHits(),2);

assert.equal(s.ballRadius([0,0,.95]),.06);
for(const [x,y,lo,hi] of [[725,520,.1,.15],[850,720,.15,.2],[725,790,.25,.35],[950,1400,.45,.6],[900,2000,.75,.85]]){
 let z=0;
 const pos=()=>[(x/1752-.5)*1.5*(3-z)/3,(.5-y/2336)*2*(3-z)/3,z];
 for(let i=0;i<8;i++)z=s.surface(...pos())+s.ballRadius(pos());
 const size=s.ballRadius(pos())/(3-z)/(.06/2.05);
 console.log(x,y,z,size);assert(size>=lo&&size<=hi);
}
assert(pair.impactDirection(pair.balls[0])[0]>.99);
assert(pair.impactDirection(pair.balls[1])[0]<-.99);
for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[.6,.8],[-.8,.6]]){
 const sim=launch(),a=sim.balls[0];a.strength=1;a.v=[dx,dy,0];
 sim.tick(10,[{id:4,world:[dx*.10,dy*.10,.95],velocity:[0,0,0],size:1,opacity:1,kick(){}}]);
 const [x,y]=sim.impactDirection(a);assert(a.broken===0&&x*dx+y*dy>.999);
 sim.tick(42);assert.deepStrictEqual(sim.impactDirection(a),[x,y]);
}
const straight=s.impactDirection({impact:[0,0,-1],incoming:[1,0,-1],p:[0,0,0]});
assert(straight[0]>.99);
state.viewYaw=12;state.viewPitch=-12;
assert(s.impactDirection({impact:[0,0,-1],incoming:[1,0,-1],p:[0,0,0]})[0]<0);
state.viewYaw=state.viewPitch=0;
const results=[];
for(let k=0;k<32;k++){
 const sim=launch(55+90*(k%4),200+60*(k>>2)),a=sim.balls[0];a.strength=3+k%4;
 let t=0;for(;t<30000&&sim.balls.length;t+=16)sim.tick(t);
 assert(a.count===a.strength&&t<30000);results.push([t,a.count,a.strength]);
}
console.log('fairy and pair OK. max ms',Math.max(...results.map(a=>a[0])),'remaining',results.filter(([t])=>t>=30000));
})();
