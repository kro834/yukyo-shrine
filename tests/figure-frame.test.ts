import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Figure,cast,castInSlices,type Being,type Design,type Frame} from '../app/figures/figure.ts';
import {gait} from '../app/figures/gait.ts';
import {MOMEN,SUMI,hem} from '../app/figures/palette.ts';
import {Sculpt} from '../app/figures/sculpt.ts';
import {figureShadow} from '../app/figures/skin.ts';
import {Stride} from '../app/figures/stride.ts';
import {freshManner,type Manner} from '../app/enemy-manner.ts';

const seen:Frame[]=[];
const POST:Design={variants:2,build(s,variant){s.bone('hips',null,[0,1,0]);s.loft([{at:[0,0,0],rx:.2},{at:[0,1.6+variant*.1,0],rx:.2}],{level:true,stuff:SUMI,bind:'hips'});},pose(f){seen.push({...f,quarry:f.quarry?.clone()??null});f.rig.solve();},beat:()=>({beat:'windup',into:.1})};
const being=(more:Partial<Being>={}):Being=>({id:3,kind:'normal',position:{x:0,z:0},home:{x:0,z:0},homeFloor:0,floor:0,facing:0,traitTime:0,searchTime:0,alert:0,investigate:null,suspect:null,hunting:0,dormant:false,brain:{mode:'patrol',lastSeen:null,lostFor:0,stunRemaining:0},...more} as unknown as Being);
/** Plays `seconds` and returns what the pose was told at the end. */
function play(fig:Figure,e:Being,from:number,seconds:number,each?:(t:number)=>void){for(let i=1;i<=Math.round(seconds*60);i++){each?.(i/60);fig.animate(e,(from+i/60)*1000);}return seen.at(-1)!;}
const figure=(count=0)=>new Figure('post',POST,cast('post',POST,1,count),count);

void test('stillness comes before the opening: secondary motion is dead before the gesture begins',()=>{
 const fig=figure(),e=being();let f=play(fig,e,1,1);assert.equal(f.read,'patrol');assert.ok(f.idle>.99&&f.open<.01);
 e.alert=.34;f=play(fig,e,2,.4);assert.ok(f.idle<.02,'idle at alert .34 '+f.idle);assert.ok(f.open<.01);
 e.alert=.675;f=play(fig,e,3,.6);assert.equal(f.read,'suspect');assert.ok(Math.abs(f.open-.5)<.02,'half open '+f.open);assert.ok(f.idle<.01);
 e.brain.mode='chase';e.brain.lastSeen={x:0,z:9};e.manner={...freshManner(),phase:'startle',left:.4} as Manner;f=play(fig,e,4,.35);assert.equal(f.read,'startle');assert.ok(f.open>.98&&f.idle<.01&&f.beat===null&&f.left===.4);
 e.manner=freshManner();f=play(fig,e,5,.3);assert.equal(f.read,'chase');assert.ok(f.idle>.9&&f.beat==='windup');
 e.brain.mode='stunned';f=play(fig,e,6,.18);assert.ok(f.open<.02&&f.idle<.05,'strings cut by .18 s: '+f.open);
});
void test('what a pose knows is what the being knows',()=>{
 const fig=figure(),e=being();e.brain.mode='chase';e.brain.lastSeen={x:0,z:2};let f=play(fig,e,1,.6);
 assert.ok(f.quarry&&Math.abs(f.quarry.y-1.6)<.01&&Math.abs(f.quarry.z-2)<.01);assert.ok(f.near>.6);assert.equal(f.lost,false);
 e.seenLow=true;e.brain.lostFor=.2;f=play(fig,e,2,1.2);assert.ok(Math.abs(f.quarry!.y-1)<.02,'a crouching visitor is looked for low');assert.equal(f.lost,true);
 e.brain.mode='patrol';e.brain.lastSeen=null;e.manner={...freshManner(),phase:'trace',left:3} as Manner;f=play(fig,e,4,1);assert.equal(f.read,'trace');assert.equal(f.quarry,null);assert.ok(f.near<.01&&f.open>.99&&f.lost);
});
void test('attention that falls is as good as none: it has lost what it had half noticed',()=>{
 const fig=figure(),e=being();e.alert=.4;let f=play(fig,e,1,.2);assert.equal(f.read,'suspect');assert.equal(f.lost,false);f=play(fig,e,1.2,.2,t=>{e.alert=.4+t*.4;});assert.equal(f.lost,false);
 f=play(fig,e,1.4,.2,t=>{e.alert=.48-t*.3;});assert.equal(f.lost,true);f=play(fig,e,1.6,.1);assert.equal(f.lost,true,'and stays so while nothing changes');f=play(fig,e,1.7,.1,t=>{e.alert=.42+t*.3;});assert.equal(f.lost,false);
});
void test('a guest turns the head first: the body may hold back its turning, and the head is not kept near it then',()=>{
 let back=1;const guest:Design={...POST,heights:[1],hold:()=>back},fig=new Figure('guest',guest,cast('guest',guest,1,0),4),e=being();assert.equal(fig.size,1);play(fig,e,1,.5);
 e.facing=2.6;const f=play(fig,e,1.5,1);assert.ok(Math.abs(fig.root.rotation.y)<1e-6,'the body stands as it stood');assert.ok(Math.abs(f.lead-2.6)<1e-6);
 back=0;play(fig,e,2.5,1);assert.ok(Math.abs(fig.root.rotation.y-2.6)<.01);assert.ok(Math.abs(seen.at(-1)!.lead)<.01);
});
void test('waking takes a second and a half and the sleeper holds perfectly still',()=>{
 const fig=figure(),e=being({dormant:true});let f=play(fig,e,1,2);assert.equal(f.sleep,1);assert.equal(f.read,'sleep');assert.ok(f.idle<.01);
 e.dormant=false;e.wakeTurn=.6;f=play(fig,e,3,.75);assert.ok(Math.abs(f.sleep-.5)<.03,'half way '+f.sleep);f=play(fig,e,3.75,.8);assert.equal(f.sleep,0);
 // It also wakes where nobody looks.
 const far=figure(),g=being({dormant:true});for(let i=0;i<60;i++)far.animate(g,1000+i*16,false);g.dormant=false;for(let i=60;i<240;i++)far.animate(g,1000+i*16,false);far.animate(g,1000+240*16,true);assert.equal(seen.at(-1)!.sleep,0);
});
void test('corners become turns, teleports do not',()=>{
 const fig=figure(),e=being();play(fig,e,1,.5);e.facing=Math.PI/2;let last=fig.root.rotation.y,most=0,over=0;
 play(fig,e,1.5,.6,()=>{most=Math.max(most,Math.abs(fig.root.rotation.y-last)*60);last=fig.root.rotation.y;over=Math.max(over,fig.root.rotation.y-Math.PI/2);});
 assert.ok(most<=8.01,'turn rate '+most);assert.ok(over<.01,'no overshoot '+over);assert.ok(Math.abs(fig.root.rotation.y-Math.PI/2)<.01);
 e.facing=-Math.PI/2;fig.animate(e,2110);const snap=seen.at(-1)!;assert.ok(snap.lead<0&&snap.lead>-.3,'no neck turns by a right angle in one picture: '+snap.lead);
 assert.equal(snap.yaw,fig.root.rotation.y,'a pose knows its true heading');for(let i=1;i<=7;i++)fig.animate(e,2110+i*16);assert.ok(seen.at(-1)!.lead<-1.1,'but soon the head is ahead of the body');
 e.position.x=30;fig.animate(e,2240);assert.ok(Math.abs(fig.root.rotation.y+Math.PI/2)<1e-6,'after a jump it simply stands there');
});
void test('struck down it is soon still, and a photograph does not turn: what is left of a corner is turned afterwards',()=>{
 const fig=figure(),e=being();e.brain.mode='chase';e.brain.lastSeen={x:0,z:9};play(fig,e,1,.5);e.facing=1.5;fig.animate(e,1517);e.brain.mode='stunned';e.brain.lastSeen=null;let last=0;
 play(fig,e,1.517,2,t=>{if(seen.at(-1)!.t>=1.517+t-1/60-1e-6&&t>1/60)last=t-1/60;});assert.ok(last>.05&&last<=.22,'the last pose came after '+last);
 const held=fig.root.rotation.y;assert.ok(held<1.4,'struck in the middle of a turn');e.brain.mode='patrol';fig.animate(e,3534);assert.ok(Math.abs(fig.root.rotation.y-held)<=.137,'it turns on from there: '+(fig.root.rotation.y-held));play(fig,e,3.534,.6);assert.ok(Math.abs(fig.root.rotation.y-1.5)<.01);
});
void test('struck while it is bent double a body goes on from where the blow has found it: nothing has changed behind the photograph',()=>{
 const fig=figure(),e=being();let now=1;const go=(seconds:number)=>{for(let i=0;i<Math.round(seconds*60);i++){now+=1/60;fig.animate(e,now*1000,true,undefined,1);}return seen.at(-1)!;};
 e.brain.mode='chase';e.brain.lastSeen={x:.4,z:1.5};go(.8);e.gaze=.5;const was=go(1);assert.ok(was.chase>.98&&was.open>.98&&was.near>.5&&was.quarry);const poses=seen.length;
 e.brain.mode='stunned';e.brain.lastSeen=null;e.gaze=0;go(3);assert.equal(seen.length,poses,'held as it was');
 e.brain.mode='patrol';const up=go(1/60);assert.equal(up.fresh,false,'a stun is no absence');for(const k of ['chase','open','near','lead'] as const)assert.ok(Math.abs(up[k]-was[k])<.35,k+' leaps from '+was[k]+' to '+up[k]);assert.ok(up.quarry&&up.quarry.distanceTo(was.quarry!)<.01,'and the arm still knows its place');
 const soon=go(1.5);assert.ok(soon.chase<.01&&soon.open<.02&&soon.quarry===null);
 fig.animate(e,(now+=1/60)*1000,false);assert.equal(go(1/60).fresh,true,'out of sight is an absence');assert.equal(go(1/60).fresh,false);e.position.x+=9;assert.equal(go(1/60).fresh,true,'so is a leap of place');
});
void test('a number that is none spoils no more than the picture it came in',()=>{
 const HUNG:Design={build(s){s.bone('hips',null,[0,1,0]);s.bone('tail','hips',[0,.9,.1]);s.ball([0,.6,.1],[.1,.3,.1],{stuff:SUMI,bind:'tail'});},joints(r){r.spring(['tail'],[0,.3,.1],{stiff:5,keep:.9,gravity:7,limit:1});},pose(f){f.rig.solve();}},fig=new Figure('hung',HUNG,cast('hung',HUNG),0),e=being();play(fig,e,1,.3);
 for(const spoil of [()=>{e.facing=NaN;},()=>{e.floor=NaN;},()=>{e.position.x=NaN;},()=>{e.gaze=Infinity;},()=>{e.alert=NaN;}]){spoil();fig.animate(e,1310);Object.assign(e,{facing:.2,floor:0,position:{x:0,z:0},gaze:0,alert:0});fig.animate(e,1330);
  for(const b of fig.rig.bones)assert.ok(Number.isFinite(b.position.lengthSq()+b.quaternion.lengthSq()));assert.ok(Number.isFinite(fig.root.position.lengthSq()+fig.root.rotation.y));fig.stride.feet.forEach(f=>assert.ok(Number.isFinite(f.x+f.y+f.z)));}
});
void test('two of a kind differ in height and shape, and a smaller one still plants its feet',()=>{
 assert.equal(cast('post',POST,1,0),cast('post',POST,1,2));assert.notEqual(cast('post',POST,1,0),cast('post',POST,1,1));assert.ok(figure(1).size<1&&figure(0).size===1);
 const s=new Stride([{x:-.1,z:0,phase:0},{x:.1,z:0,phase:.5}],gait(1.7,.054,.5,.035),.94),e={position:{x:0,z:0},facing:.4,floor:0,brain:{mode:'patrol'}};let worst=0;const old=[{x:0,z:0,load:0},{x:0,z:0,load:0}];
 for(let i=1;i<240;i++){e.position.x+=Math.sin(.4)*3/60;e.position.z+=Math.cos(.4)*3/60;s.sample(e,i*1000/60);const c=Math.cos(.4),n=Math.sin(.4);s.feet.forEach((f,k)=>{const x=e.position.x+(f.x*c+f.z*n)*.94,z=e.position.z+(-f.x*n+f.z*c)*.94,o=old[k];if(i>20&&f.load&&o.load)worst=Math.max(worst,Math.hypot(x-o.x,z-o.z));old[k]={x,z,load:f.load};});}
 assert.ok(worst<1e-6,'slid '+worst);
});
void test('feet stand on the slope beneath them and ignore walls and drops',()=>{
 const ground=(x:number,z:number)=>x>5?4:z*.25,s=new Stride([{x:-.1,z:0,phase:0},{x:.1,z:0,phase:.5}]),e={position:{x:0,z:0},facing:0,floor:0,brain:{mode:'patrol'}};
 for(let i=1;i<240;i++){e.position.z+=2/60;e.floor=e.position.z*.25;s.sample(e,i*1000/60,ground);for(const f of s.feet)if(f.load)assert.ok(Math.abs(f.y-f.z*.25)<1e-6,'foot '+f.y+' on '+f.z*.25);}
 e.position.x=4.95;e.position.z=0;e.floor=0;for(let i=300;i<340;i++)s.sample(e,i*1000/60,ground);assert.ok(s.feet.every(f=>f.y<.5));
});
void test('flurry and glide: five footfalls, then both feet trail above the floor',()=>{
 const walk=gait(3.3,.3,.5,.05,{plant:.33,roll:0,flurry:5,glide:()=>.55}),s=new Stride([{x:-.13,z:-.22,phase:0},{x:.13,z:-.22,phase:.5}],walk),e={position:{x:0,z:0},facing:0,floor:0,brain:{mode:'patrol'}};
 let falls=0,held=0,runs=0,gliding=false;const counts:number[]=[],old=[1,1];
 for(let i=1;i<600;i++){e.position.z+=4/60;s.sample(e,i*1000/60);s.feet.forEach((f,k)=>{if(f.load&&!old[k])falls++;old[k]=f.load;});
  const up=s.gliding>0;if(up&&!gliding){counts.push(falls);falls=0;runs++;}gliding=up;if(up){held++;if(s.gliding<.35)for(const f of s.feet)assert.ok(f.load===0&&f.z<-.36&&f.y>.01&&f.y<.04,'trailing at '+f.z+', '+f.y);}}
 assert.ok(runs>=5,'glides '+runs);assert.ok(counts.slice(1).every(n=>n===5),counts.join());assert.ok(held/60/runs>.45&&held/60/runs<.62);
 // It never glides on the spot.
 for(let i=600;i<700;i++)s.sample(e,i*1000/60);assert.equal(s.gliding,0);assert.ok(s.feet.every(f=>f.load===1));
});
void test('slips of paper carry the share at which they fall, in every corner alike, and nothing else reads as paper',()=>{
 const s=new Sculpt();s.bone('b',null,[0,0,0]);s.ball([0,0,0],[.1,.1,.1],{stuff:SUMI,bind:'b'});const plain=s.vertices;
 for(const slip of [0,.5,1])s.net({nu:1,nv:2,exact:true,at:(u,v,out)=>out.set(u*.055,-v*.16,.2),stuff:{...MOMEN,weave:0,slip},bind:'b'});
 const uv=s.geometry().getAttribute('uv');for(let i=0;i<plain;i++)assert.ok(uv.getX(i)<99);
 for(let k=0;k<3;k++)for(let i=0;i<6;i++){const x=uv.getX(plain+k*6+i),y=uv.getY(plain+k*6+i);assert.equal(Math.floor(x-100),[0,32,63][k]);assert.equal(Math.floor(y),Math.floor(uv.getY(plain+k*6)));assert.ok(Math.abs(x%1-(i%2?.99:.01))<1e-3);}
});
void test('a dragged hem is wet below, has a dried line above, and nobody but the white is pale',()=>{
 const s=new Sculpt();s.bone('b',null,[0,0,0]);s.loft([{at:[0,0,0],rx:.2},{at:[0,1.2,0],rx:.2}],{around:40,steps:120,level:true,exact:true,stuff:{...SUMI,mottle:0},blend:hem({...SUMI,mottle:0},{top:.3}),bind:'b'} as Parameters<Sculpt['loft']>[1]);
 const g=s.geometry(),p=g.getAttribute('position'),tone=g.getAttribute('tone').array as Uint8Array,trait=g.getAttribute('trait').array as Uint8Array;
 const mean=(a:number,b:number,read:(i:number)=>number)=>{let t=0,n=0;for(let i=0;i<p.count;i++)if(p.getY(i)>=a&&p.getY(i)<b){t+=read(i);n++;}return t/n;},light=(i:number)=>(tone[i*4]/255)**2,rough=(i:number)=>trait[i*4]/255;
 assert.ok(rough(0)<.4,'wet at the floor');assert.ok(mean(.9,1.2,rough)>.85,'dry above');assert.ok(mean(.02,.08,light)<mean(.9,1.2,light)*.85,'wet is darker');let line=0;for(let i=0;i<p.count;i++)line=Math.max(line,light(i));assert.ok(line>mean(.9,1.2,light)*1.6,'a tide line');
 const cotton=new Sculpt();cotton.bone('b',null,[0,0,0]);cotton.ball([0,0,0],[.1,.1,.1],{stuff:{...MOMEN,mottle:0},bind:'b'});const c=cotton.geometry().getAttribute('tone').array as Uint8Array;assert.ok((c[1]/255)**2>.5);
});
void test('a shape made in slices is the shape made at once, and is shared by all who ask for the same design',()=>{
 const shape=(plain:boolean):Design=>({build:plain?s=>{for(const _ of parts(s));}:s=>parts(s),pose(){}}),parts=function*(s:Sculpt){s.bone('hips',null,[0,1,0]);s.bone('head','hips',[0,1.5,0]);s.loft([{at:[0,0,0],rx:.2},{at:[0,1.6,0],rx:.2}],{level:true,around:40,steps:40,stuff:{...SUMI,weave:1},bind:p=>[['hips',1-p.y/2],['head',p.y/2]]});yield;s.ball([0,1.7,0],[.1,.1,.1],{stuff:MOMEN,bind:'head'});};
 const one=shape(true),two=shape(false),whole=cast('whole',one),work=castInSlices('sliced',two);let pauses=0,step=work.next();while(!step.done){pauses++;step=work.next();}
 assert.ok(pauses>4,'it pauses: '+pauses);for(const [name,a] of Object.entries(whole.geometry.attributes))assert.deepEqual(step.value.geometry.getAttribute(name).array,a.array,name);
 assert.deepEqual(step.value.geometry.index!.array,whole.geometry.index!.array);assert.equal(cast('another name',two),step.value);assert.notEqual(cast('whole',two),whole,'two designs of one name are two shapes');
});
void test('shadows know what has fallen off and who is not there yet, with one program for everybody',()=>{
 const fig=figure(),other=figure(1),depth=fig.mesh.customDepthMaterial as THREE.MeshDepthMaterial,shader={...THREE.ShaderLib.depth} as unknown as THREE.WebGLProgramParametersWithUniforms;shader.uniforms={};
 assert.notEqual(depth,other.mesh.customDepthMaterial);assert.equal(depth.customProgramCacheKey(),figureShadow(fig.uniforms).customProgramCacheKey());depth.onBeforeCompile(shader,null as unknown as THREE.WebGLRenderer);
 assert.equal(shader.uniforms.figurePresence,fig.uniforms.presence);assert.equal(shader.uniforms.figureShed,fig.uniforms.shed);assert.match(shader.fragmentShader,/figureHere\*1\.12\)discard/);assert.match(shader.vertexShader,/skinning_vertex>\s+if\(uv\.x>99\.5\)/);
 const e=being();play(fig,e,1,.1);assert.ok(fig.mesh.castShadow);
});
