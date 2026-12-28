import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import * as THREE from 'three';
import {Figure,cast,type Being,type Design} from '../app/figures/figure.ts';
import {freshManner,type Manner} from '../app/enemy-manner.ts';

/** Every body is put through the same scenes: asleep, waking, walking, suspecting, opening, startle, chase, trace, look, search, giving up, struck.
 * Run one of them with KIND=fox. */
const HERE=new URL('../app/figures/kinds/',import.meta.url),only=process.env.KIND?.split(','),
 kinds=readdirSync(HERE).filter(f=>f.endsWith('.ts')&&f!=='sample.ts'&&!f.startsWith('_')).map(f=>f.slice(0,-3)).filter(k=>!only||only.includes(k));
/** Walking and hunting speed in m/s. */
const SPEED:Record<string,[number,number]>={normal:[3.15,8.7],danger:[3.6,8.9],listener:[3.5,8.3],watcher:[2.6,8],stalker:[4,8.9],mire:[2.4,7.6],fox:[3.06,8.8],pilgrim:[2.79,8.9],warden:[2.6,7.3],parallax:[2.97,8.7],crusher:[3.06,3],errorWatch:[2.61,8.6],errorWeep:[2.79,8.9],hatred:[6,11],wrath:[5.4,16.2],hotelStaff:[1.05,2.3],hotelGuest:[.85,2.05]};
/** Farthest any thread may be from the axis: a corridor is narrow and nobody may be touched by what is not there. */
const REACH:Record<string,number>={stalker:.8,mire:.8},FINALE=new Set(['hatred','wrath','hatredHotel','wrathHotel']);
type Scene={name:string;seconds:number;speed?:number;set?:(e:Being,s:number)=>void;/** No vertex may move once this many seconds have passed. */still?:number;/** Metres a vertex may move in one frame after that. */most?:number};
const being=(kind:string):Being=>({id:3,kind,position:{x:0,z:0},home:{x:0,z:0},homeFloor:0,floor:0,destinationFloor:0,lastSeenFloor:0,facing:0,traitTime:0,searchTime:0,alert:0,investigate:null,suspect:null,hunting:0,dormant:false,gaze:0,manner:freshManner(),brain:{mode:'patrol',lastSeen:null,lostFor:0,stunRemaining:0}} as unknown as Being);
const ahead=(e:Being,d:number)=>({x:e.position.x+Math.sin(e.facing)*d,z:e.position.z+Math.cos(e.facing)*d}),phase=(e:Being,p:Manner['phase'],left:number)=>{e.manner!.phase=p;e.manner!.left=left;};
const calm=(e:Being)=>{e.brain.mode='patrol';e.brain.lastSeen=null;e.brain.stunRemaining=0;e.alert=0;e.suspect=null;e.searchTime=0;e.gaze=0;phase(e,'none',0);},hunt=(e:Being,d:number)=>{e.brain.mode='chase';e.alert=1;e.brain.lastSeen=ahead(e,d);phase(e,'none',0);};
const scenes=(walk:number,run:number,kind:string):Scene[]=>[
 {name:'asleep',seconds:1.2,set:e=>{e.dormant=true;},still:.6,most:1e-6},{name:'waking',seconds:1.7,set:e=>{e.dormant=false;e.wakeTurn=.6;}},
 {name:'patrol',seconds:3,speed:walk,set:e=>{calm(e);}},{name:'corner',seconds:1.2,speed:walk,set:(e,s)=>{if(!s)e.facing+=Math.PI/2;}},
 {name:'suspect',seconds:1,set:e=>{e.alert=.35;e.suspect=ahead(e,7);},still:.5,most:4e-4},{name:'opening',seconds:1,set:(e,s)=>{e.alert=Math.min(.999,.35+s*.65);}},
 {name:'startle',seconds:.6,set:e=>{hunt(e,7);phase(e,'startle',.4);},still:.35,most:4e-4},
 {name:'chase',seconds:4.2,speed:run,set:(e,s)=>{hunt(e,8);e.traitTime=s;}},{name:'chase round a corner',seconds:.8,speed:run,set:(e,s)=>{if(!s)e.facing-=Math.PI/2;hunt(e,8);}},
 {name:'near',seconds:.6,speed:run*.5,set:e=>{hunt(e,1);}},{name:'near and low',seconds:.6,speed:run*.5,set:e=>{hunt(e,1);e.seenLow=true;}},
 {name:'trace',seconds:.8,speed:run*.8,set:e=>{calm(e);e.seenLow=false;phase(e,'trace',3);}},{name:'look',seconds:1.4,set:(e,s)=>{phase(e,'look',1.4-s);e.gaze=50*Math.PI/180*Math.sin(s/1.4*Math.PI*2);}},
 {name:'search',seconds:1.6,speed:walk*1.15,set:e=>{calm(e);e.searchTime=6;}},{name:'giving up',seconds:1,set:(e,s)=>{calm(e);phase(e,'giveup',2-s);}},
 {name:'struck in the run',seconds:.4,speed:run,set:e=>{hunt(e,6);}},{name:'stunned',seconds:.8,set:e=>{e.brain.mode='stunned';e.brain.lastSeen=null;e.brain.stunRemaining=9;},still:.3,most:1e-6},{name:'up again',seconds:1,speed:kind.startsWith('hotel')?walk:walk*.6,set:calm},
];
/** Plays all scenes and reports what the body did, in metres. */
function play(kind:string,design:Design,count:number,fps=60){
 const [walk,run]=SPEED[kind.replace(/^(hatred|wrath)Hotel$/,'$1')]??[3,8],figure=new Figure(kind,design,cast(kind,design,1,count),count),e=being(kind.replace(/Hotel$/,'')),g=figure.mesh.geometry.getAttribute('position'),every=Math.max(1,Math.floor(g.count/260)),picks:number[]=[];for(let i=0;i<g.count;i+=every)picks.push(i);
 const now=picks.map(()=>new THREE.Vector3()),old=picks.map(()=>new THREE.Vector3()),v=new THREE.Vector3(),foot=new THREE.Vector3(),planted=new Map<number,THREE.Vector3>(),out=[] as {name:string;wide:number;high:number;low:number;stir:number;jump:number;slip:number}[];let t=1,cost=0,frames=0;
 for(const s of scenes(walk,run,kind)){
  const r={name:s.name,wide:0,high:0,low:9,stir:0,jump:0,slip:0},n=Math.round(s.seconds*fps);
  for(let i=0;i<n;i++){
   s.set?.(e,i/fps);const d=(s.speed??0)/fps;e.position.x+=Math.sin(e.facing)*d;e.position.z+=Math.cos(e.facing)*d;t+=1/fps;
   const a=performance.now();figure.animate(e,t*1000);cost+=performance.now()-a;frames++;figure.root.updateMatrixWorld(true);
   picks.forEach((p,k)=>{figure.mesh.getVertexPosition(p,v).multiplyScalar(figure.size);if(!Number.isFinite(v.x+v.y+v.z))throw new Error(kind+' '+s.name+': a vertex is lost at '+(i/fps).toFixed(2)+' s');
    r.wide=Math.max(r.wide,Math.hypot(v.x,v.z));r.high=Math.max(r.high,v.y);r.low=Math.min(r.low,v.y);now[k].copy(v);
    if(frames>1){const step=v.distanceTo(old[k]);if(i>0)r.jump=Math.max(r.jump,step*fps/60);if(s.still!==undefined&&i/fps>s.still)r.stir=Math.max(r.stir,step*fps/60);}old[k].copy(v);});
   if(figure.rig.has('footL')&&figure.rig.has('footR'))figure.stride.feet.forEach((f,k)=>{
    if(!f.load||f.pitch>.01||f.pitch<-.01){planted.delete(k);return;}
    // The foot of the body that belongs to this footfall, as it is drawn in the world.
    let best=9;for(const name of ['footL','footR']){figure.rig.at(name,v);const off=Math.hypot(v.x-f.x,v.z-f.z);if(off<best){best=off;foot.copy(v);}}
    foot.multiplyScalar(figure.size).applyAxisAngle(THREE.Object3D.DEFAULT_UP,figure.root.rotation.y).add(figure.root.position);const was=planted.get(k);if(was&&s.speed)r.slip=Math.max(r.slip,was.distanceTo(foot));planted.set(k,(was??new THREE.Vector3()).copy(foot));});
  }
  out.push(r);
 }
 figure.dispose();return {scenes:out,cost:cost/frames};
}
const mm=(x:number)=>(x*1000).toFixed(x<.01?2:0)+' mm';
for(const kind of kinds)void test(kind+' keeps its measures, its stillness and its feet through every state',async t=>{
 const mod=await import(new URL(kind+'.ts',HERE).href) as Record<string,Design>,design=mod[kind];assert.ok(design,'the module exports a design named '+kind);
 const variants=design.variants??1,most=FINALE.has(kind)?22000:14000,wide=REACH[kind]??.6,triangles:number[]=[],faults:string[]=[],check=(ok:boolean,text:string)=>{if(!ok)faults.push(text);};
 for(let n=0;n<variants;n++){
  const a=performance.now(),{geometry:g,sculpt}=cast(kind,design,1,n),ms=performance.now()-a,tri=g.index!.count/3;triangles.push(tri);
  check(sculpt.names.length<=48,`${sculpt.names.length} bones`);check(tri<=most,`variant ${n}: ${tri} triangles`);
  for(const [name,attribute] of Object.entries(g.attributes))for(const x of (attribute as THREE.BufferAttribute).array as Float32Array)if(!Number.isFinite(x)){faults.push(name+' holds something that is no number');break;}
  const run=play(kind,design,n);
  t.diagnostic(`variant ${n}: ${sculpt.names.length} bones, ${tri} triangles, built in ${ms.toFixed(0)} ms, ${run.cost.toFixed(2)} ms a frame`);
  for(const s of run.scenes){
   t.diagnostic(`  ${s.name.padEnd(22)} reach ${s.wide.toFixed(2)}  height ${s.low.toFixed(2)}…${s.high.toFixed(2)}  fastest ${mm(s.jump)}  stir ${mm(s.stir)}  foot slip ${mm(s.slip)}`);
   check(s.wide<=wide+.01,`${s.name}: ${s.wide.toFixed(3)} m from the axis`);check(s.high<=2.76,`${s.name}: ${s.high.toFixed(2)} m high`);check(s.low>=-.045,`${s.name}: ${s.low.toFixed(3)} m under the floor`);
   const still=scenes(1,1,kind).find(x=>x.name===s.name)!;if(still.still!==undefined)check(s.stir<=still.most!,`${s.name}: still moves ${mm(s.stir)} in a frame`);
   check(s.jump<=.34,`${s.name}: something jumps ${mm(s.jump)} in one frame`);check(s.slip<=(s.name.includes('corner')?.045:.012),`${s.name}: a loaded foot slips ${mm(s.slip)}`);
  }
 }
 const phone=cast(kind,design,.58,0).geometry,full=cast(kind,design,1,0).geometry;phone.computeBoundingBox();full.computeBoundingBox();
 const share=phone.index!.count/full.index!.count;t.diagnostic(`on phones ${phone.index!.count/3} triangles, ${(share*100).toFixed(0)} %`);check(share<.5,`the phone version keeps ${(share*100).toFixed(0)} % of the triangles`);
 for(const c of ['x','y','z'] as const)check(Math.abs(phone.boundingBox!.min[c]-full.boundingBox!.min[c])<.04&&Math.abs(phone.boundingBox!.max[c]-full.boundingBox!.max[c])<.04,'a part is missing on phones along '+c);
 // Slow and fast machines show the same being.
 for(const fps of [20,144])for(const s of play(kind,design,0,fps).scenes)check(s.wide<=wide+.04&&s.high<=2.79,`${s.name} at ${fps} pictures a second: ${s.wide.toFixed(2)} m wide, ${s.high.toFixed(2)} m high`);
 assert.deepEqual(faults,[],faults.join('\n'));
});
if(!kinds.length)void test('no bodies yet',()=>{});
