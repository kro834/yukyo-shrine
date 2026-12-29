import * as THREE from 'three';
import {Figure,cast,type Being,type Design} from '../app/figures/figure.ts';
import {freshManner,type Manner} from '../app/enemy-manner.ts';

/** The scenes every body is put through, and what is measured while it plays them. Used by `figure-kinds.test.ts`. */
/** Walking and hunting speed in m/s. */
const SPEED:Record<string,[number,number]>={normal:[3.15,8.7],danger:[3.6,8.9],listener:[3.5,8.3],watcher:[2.6,8],stalker:[4,8.9],mire:[2.4,7.6],fox:[3.06,8.8],pilgrim:[2.79,8.9],warden:[2.6,7.3],parallax:[2.97,8.7],crusher:[3.06,3],errorWatch:[2.61,8.6],errorWeep:[2.79,8.9],hatred:[6,11],wrath:[5.4,16.2],hotelStaff:[1.05,2.3],hotelGuest:[.85,2.05]};
export const speedOf=(kind:string)=>SPEED[kind.replace(/^(hatred|wrath)Hotel$/,'$1')]??[3,8];
export type Scene={name:string;seconds:number;speed?:number;set?:(e:Being,s:number)=>void;/** No vertex may move once this many seconds have passed. */still?:number;/** Metres a vertex may move in one frame after that. */most?:number};
export type Played={name:string;wide:number;high:number;low:number;stir:number;/** Longest way of a vertex in one picture, and the picture in which it happened. */jump:number;at:number;slip:number};
const being=(kind:string):Being=>({id:3,kind,position:{x:0,z:0},home:{x:0,z:0},homeFloor:0,floor:0,destinationFloor:0,lastSeenFloor:0,facing:0,traitTime:0,searchTime:0,alert:0,investigate:null,suspect:null,hunting:0,dormant:false,gaze:0,manner:freshManner(),brain:{mode:'patrol',lastSeen:null,lostFor:0,stunRemaining:0}} as unknown as Being);
const ahead=(e:Being,d:number)=>({x:e.position.x+Math.sin(e.facing)*d,z:e.position.z+Math.cos(e.facing)*d}),phase=(e:Being,p:Manner['phase'],left:number)=>{e.manner!.phase=p;e.manner!.left=left;};
const calm=(e:Being)=>{e.brain.mode='patrol';e.brain.lastSeen=null;e.brain.stunRemaining=0;e.alert=0;e.suspect=null;e.searchTime=0;e.gaze=0;phase(e,'none',0);},hunt=(e:Being,d:number)=>{e.brain.mode='chase';e.alert=1;e.brain.lastSeen=ahead(e,d);phase(e,'none',0);};
const suspect=(e:Being)=>{e.alert=.35;e.suspect=ahead(e,7);};
export const scenes=(walk:number,run:number,kind:string):Scene[]=>[
 {name:'asleep',seconds:1.2,set:e=>{e.dormant=true;},still:.6,most:1e-6},{name:'waking',seconds:1.7,set:e=>{e.dormant=false;e.wakeTurn=.6;}},
 {name:'patrol',seconds:3,speed:walk,set:e=>{calm(e);}},{name:'corner',seconds:1.2,speed:walk,set:(e,s)=>{if(!s)e.facing+=Math.PI/2;}},
 {name:'suspect',seconds:1,set:suspect,still:.5,most:4e-4},{name:'opening',seconds:1,set:(e,s)=>{e.alert=Math.min(.999,.35+s*.65);}},
 {name:'startle',seconds:.6,set:e=>{hunt(e,7);phase(e,'startle',.4);},still:.35,most:4e-4},
 {name:'chase',seconds:4.2,speed:run,set:(e,s)=>{hunt(e,8);e.traitTime=s;}},{name:'chase round a corner',seconds:.8,speed:run,set:(e,s)=>{if(!s)e.facing-=Math.PI/2;hunt(e,8);}},
 {name:'near',seconds:.6,speed:run*.5,set:e=>{hunt(e,1);}},{name:'near and low',seconds:.6,speed:run*.5,set:e=>{hunt(e,1);e.seenLow=true;}},
 {name:'trace',seconds:.8,speed:run*.8,set:e=>{calm(e);e.seenLow=false;phase(e,'trace',3);}},{name:'look',seconds:1.4,set:(e,s)=>{phase(e,'look',1.4-s);e.gaze=50*Math.PI/180*Math.sin(s/1.4*Math.PI*2);}},
 {name:'search',seconds:1.6,speed:walk*1.15,set:e=>{calm(e);e.searchTime=6;}},{name:'giving up',seconds:1,set:(e,s)=>{calm(e);phase(e,'giveup',2-s);}},
 {name:'struck in the run',seconds:.4,speed:run,set:e=>{hunt(e,6);}},{name:'stunned',seconds:.8,set:e=>{e.brain.mode='stunned';e.brain.lastSeen=null;e.brain.stunRemaining=9;},still:.3,most:1e-6},{name:'up again',seconds:1,speed:kind.startsWith('hotel')?walk:walk*.6,set:calm},
];
/** A body on a clock of its own, with every `share`-th of its vertices watched. */
class Stage{
 readonly figure:Figure;readonly e:Being;t=1;cost=0;frames=0;private picks:number[]=[];private now:THREE.Vector3[];private old:THREE.Vector3[];private met=false;private kind:string;private fps:number;
 constructor(kind:string,design:Design,count:number,fps:number,watched=260){
  this.kind=kind;this.fps=fps;this.figure=new Figure(kind,design,cast(kind,design,1,count),count);this.e=being(kind.replace(/Hotel$/,''));
  const all=this.figure.mesh.geometry.getAttribute('position').count,every=Math.max(1,Math.floor(all/watched));for(let i=0;i<all;i+=every)this.picks.push(i);this.now=this.picks.map(()=>new THREE.Vector3());this.old=this.picks.map(()=>new THREE.Vector3());
 }
 /** One picture. Returns how far any watched vertex went, in metres; `see` gets each of them relative to the figure. */
 step(speed:number,bend=0,see?:(v:THREE.Vector3)=>void){
  const {e,figure}=this,d=speed/this.fps;e.position.x+=Math.sin(e.facing)*d;e.position.z+=Math.cos(e.facing)*d;this.t+=1/this.fps;
  const a=performance.now();figure.animate(e,this.t*1000,true,undefined,bend);this.cost+=performance.now()-a;this.frames++;figure.root.updateMatrixWorld(true);
  let most=0;this.picks.forEach((p,k)=>{const v=figure.mesh.getVertexPosition(p,this.now[k]).multiplyScalar(figure.size);if(!Number.isFinite(v.x+v.y+v.z))throw new Error(this.kind+': a vertex is lost after '+this.frames+' pictures');see?.(v);if(this.met)most=Math.max(most,v.distanceTo(this.old[k]));this.old[k].copy(v);});
  this.met=true;return most*this.fps/60;
 }
 dispose(){this.figure.dispose();}
}
/** How far a foot that bears weight slides. It counts wherever the being is, but only while the foot is really down: loaded, flat, and its ankle no higher than in rest. */
function slips(figure:Figure){
 const planted=new Map<string,THREE.Vector3>(),v=new THREE.Vector3(),foot=new THREE.Vector3(),legs=['footL','footR'],has=legs.every(n=>figure.rig.has(n));
 return ()=>{let worst=0;if(has)figure.stride.feet.forEach(f=>{
  let best=9,k='';for(const name of legs){figure.rig.at(name,v);const off=Math.hypot(v.x-f.x,v.z-f.z);if(off<best){best=off;k=name;foot.copy(v);}}
  if(!f.load||f.pitch>.01||f.pitch<-.01||foot.y>figure.rig.joint('footL').y+f.y+.008){planted.delete(k);return;}
  foot.multiplyScalar(figure.size).applyAxisAngle(THREE.Object3D.DEFAULT_UP,figure.root.rotation.y).add(figure.root.position);const was=planted.get(k);if(was)worst=Math.max(worst,was.distanceTo(foot));planted.set(k,(was??new THREE.Vector3()).copy(foot));
 });return worst;};
}
/** Plays all scenes and reports what the body did, in metres. */
export function play(kind:string,design:Design,count:number,fps=60){
 const [walk,run]=speedOf(kind),stage=new Stage(kind,design,count,fps),{e,figure}=stage,slip=slips(figure),out:Played[]=[];
 for(const s of scenes(walk,run,kind)){
  const r:Played={name:s.name,wide:0,high:0,low:9,stir:0,jump:0,at:0,slip:0},n=Math.round(s.seconds*fps);
  for(let i=0;i<n;i++){
   s.set?.(e,i/fps);const jump=stage.step(s.speed??0,0,v=>{r.wide=Math.max(r.wide,Math.hypot(v.x,v.z));r.high=Math.max(r.high,v.y);r.low=Math.min(r.low,v.y);});
   if(jump>r.jump){r.jump=jump;r.at=i;}if(s.still!==undefined&&i/fps>s.still)r.stir=Math.max(r.stir,jump);r.slip=Math.max(r.slip,slip());
  }
  out.push(r);
 }
 stage.dispose();return {scenes:out,cost:stage.cost/stage.frames};
}
/** Halts out of the walk at many moments of the step. How long until the feet, and until everything, stands still; and the longest leap of the first pictures. */
export function halts(kind:string,design:Design,times=12){
 const [walk]=speedOf(kind),stage=new Stage(kind,design,0,60,160),{e,figure}=stage;let feet=0,all=0,jump=0,slide=0;const slip=slips(figure),now=new THREE.Vector3(),/* The feet as they are drawn: a body may have a mind of its own about the footfalls it is given. */soles=['footL','footR'].every(n=>figure.rig.has(n))?['footL','footR'].map(n=>(out:THREE.Vector3)=>{figure.rig.at(n,out);}):figure.stride.feet.map(f=>(out:THREE.Vector3)=>{out.set(f.x,f.y,f.z);}),was=soles.map(()=>new THREE.Vector3());
 for(let i=0;i<40;i++){calm(e);stage.step(walk);}
 for(let k=0;k<times;k++){
  for(let i=0;i<31+(k*7)%13;i++){calm(e);stage.step(walk);slip();}let last=0,quiet=0;
  for(let i=1;i<=48;i++){suspect(e);const d=stage.step(0);if(i>1)jump=Math.max(jump,d);slide=Math.max(slide,slip());if(d>4e-4)last=i;soles.forEach((sole,n)=>{sole(now);if(i>1&&now.distanceTo(was[n])>1e-3)quiet=i;was[n].copy(now);});}
  feet=Math.max(feet,quiet/60);all=Math.max(all,last/60);
 }
 stage.dispose();return {feet,all,jump,slide};
}
/** Bows, passes under something low and rises again. `high` and `low` are of the way under it, `flow` is the fastest way of a vertex but for the first picture of each part, `rise` that of the first picture after a blow. */
export function bows(kind:string,design:Design,count=0){
 const [walk,run]=speedOf(kind),stage=new Stage(kind,design,count,60,900),{e,figure}=stage,r={high:0,low:9,jump:0,flow:0,rise:0,slip:0,wide:0,where:''},slip=slips(figure);let bend=0;
 const pass=(name:string,seconds:number,speed:number,goal:number,set:(e:Being)=>void)=>{for(let i=0;i<seconds*60;i++){set(e);bend=goal+(bend-goal)*Math.exp(-8/60);const under=goal===1&&bend>.995;let high=0;
  const jump=stage.step(speed,bend,v=>{if(!under)return;high=Math.max(high,v.y);r.low=Math.min(r.low,v.y);r.wide=Math.max(r.wide,Math.hypot(v.x,v.z));});if(high>r.high){r.high=high;r.where=name;}r.jump=Math.max(r.jump,jump);if(i)r.flow=Math.max(r.flow,jump);else if(name==='up again')r.rise=jump;const s=slip();if(under)r.slip=Math.max(r.slip,s);}};
 pass('walk',.6,walk,0,calm);pass('walk',1.6,walk,1,calm);pass('halt',.7,0,1,suspect);pass('chase',1.2,run,1,x=>hunt(x,8));pass('near',.5,run*.5,1,x=>hunt(x,1));pass('stunned',.5,0,1,x=>{x.brain.mode='stunned';x.brain.lastSeen=null;x.alert=0;x.brain.stunRemaining=1;});pass('up again',.8,walk,0,x=>{x.brain.stunRemaining=0;calm(x);});
 stage.dispose();return r;
}
