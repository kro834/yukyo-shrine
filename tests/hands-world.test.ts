import test from 'node:test';import assert from 'node:assert/strict';
import type * as THREE from 'three';
import {createWorld} from '../app/shrine-world.ts';import {Enemies} from '../app/shrine-gameplay.ts';
import {Locomotion} from '../app/locomotion.ts';import {RADIUS} from '../app/movement.ts';import {pointHits} from '../app/spatial.ts';
const g=globalThis as unknown as Record<string,unknown>;g.innerWidth=1280;g.innerHeight=720;g.devicePixelRatio=1;
const canvas={getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})};
g.document={addEventListener(){},removeEventListener(){},createElement:()=>canvas,createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(_v:string){}})};
const renderer=()=>({setPixelRatio(){},setSize(){},shadowMap:{},capabilities:{getMaxAnisotropy:()=>1},dispose(){}}) as unknown as THREE.WebGLRenderer;
test('ten doors in the real world',t=>{
 const heard:unknown[]=[];t.mock.method(Enemies.prototype,'update',()=>false);t.mock.method(Enemies.prototype,'hear',(_p:unknown,_f:unknown,o:unknown)=>{heard.push(o);return 0;});
 const w=createWorld(canvas as unknown as HTMLCanvasElement,renderer(),1);w.setMode('normal');let n=0;const cost:number[]=[];
 for(const d of w.layout.doors){
  if(n>=10)break;const l=new Locomotion(),yaw=d.alongX?0:-Math.PI/2; // −z, or +x
  const s=d.alongX?{x:d.x,z:d.z+3.2}:{x:d.x-3.2,z:d.z},go=()=>d.alongX?d.z-w.camera.position.z:w.camera.position.x-d.x;
  w.camera.position.set(s.x,1.68,s.z);w.camera.rotation.y=yaw;w.resetHands();w.drainCues();heard.length=0;const cues:string[]=[];let t=0,saw='';
  const f0=w.focus();assert.equal(f0?.kind,'door',d.id);
  while(go()<2.2&&t<1.2){const v=l.step(0,-1,true,w.canRun(),1/60),a=performance.now(),p=w.travel(v,yaw,v.sprint,1/60);cost.push(performance.now()-a);w.camera.position.set(p.x,p.y,p.z);if(go()>.1&&go()<.5){w.hold(true);saw=w.focus()?.kind??'';}w.step(1/60);t+=1/60;for(const c of w.drainCues())if(c.kind==='door')cues.push(c.force+':'+c.open);}
  if(t>=1.2||go()<2.2){console.log('skip',d.id,go(),cues);continue;}
  n++;assert.deepEqual(cues,['shoulder:true','slam:false'],d.id);assert.equal(saw,'behind');assert.ok(heard.some(o=>(o as {scale:number})?.scale===1.35));w.hold(false);
 }
 assert.equal(n,10);cost.sort((a,b)=>a-b);console.log('travel median',cost[cost.length>>1].toFixed(3),'p99',cost[Math.floor(cost.length*.99)].toFixed(3),'ms');
 // press, walk through, press behind
 const d=w.layout.doors[0];w.dispose();void d;
});
test('the hotel keeps its button',()=>{
 const w=createWorld(canvas as unknown as HTMLCanvasElement,renderer(),1,'ultrareal');w.setMode('gallery');const d=w.layout.doors[0];
 w.camera.position.set(d.alongX?d.x:d.x-1.5,1.68,d.alongX?d.z+1.5:d.z);w.camera.rotation.y=d.alongX?0:-Math.PI/2;
 assert.equal(w.focus()?.verb,'開ける');assert.equal(w.press(),"door");assert.equal(w.focus()?.verb,'閉める');w.press();assert.equal(w.focus()?.verb,'開ける');
 // The leaf swings into the room, toward +z or +x. Whoever stands there, on the side of the hinge, is pushed aside and can walk on.
 for(const [out,along] of [[.7,.5],[.9,.25],[1.2,.5],[1.5,-.5]]){
  w.camera.position.set(d.x+(d.alongX?0:4),1.68,d.z+(d.alongX?4:0));for(let i=0;i<60;i++)w.step(1/60);w.camera.position.set(d.x+(d.alongX?-along:out),1.68,d.z+(d.alongX?out:along));w.camera.rotation.y=d.alongX?0:Math.PI/2;
  const from=w.camera.position.clone();assert.equal(w.focus()?.verb,'開ける');w.press();let pushed=0;
  for(let i=0;i<60;i++){const p=w.camera.position.clone();w.step(1/60);pushed=Math.max(pushed,p.distanceTo(w.camera.position));}
  assert.ok(pushed<.2,'pushed gently: '+pushed.toFixed(2)+' m in one step');assert.ok(!pointHits(w.obstacles,w.camera.position.x,w.camera.position.z,RADIUS-.001),'stands free of the leaf');
  const to=w.move(0,1,w.camera.rotation.y,false,.05);assert.ok(Math.hypot(to.x-w.camera.position.x,to.z-w.camera.position.z)>.02,'can walk away from '+from.x.toFixed(2)+', '+from.z.toFixed(2));
  w.camera.position.copy(from);w.press();
 }
 w.dispose();
});
