import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createWorld} from '../app/shrine-world.ts';
import {Enemies,Doors} from '../app/shrine-gameplay.ts';
import {MirrorInventory} from '../app/mirror-inventory.ts';

test('finale inventory, freeze, threat and death reset remain synchronized in the running world',t=>{
 const g=globalThis as unknown as Record<string,unknown>;g.innerWidth=1280;g.innerHeight=720;g.devicePixelRatio=1;
 const canvas={getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})};
 g.document={addEventListener(){},removeEventListener(){},createElement:()=>canvas,createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(_v:string){}})};
 const renderer={setPixelRatio(){},setSize(){},shadowMap:{},capabilities:{getMaxAnisotropy:()=>1},dispose(){}} as unknown as THREE.WebGLRenderer;
 const add=Enemies.prototype.addPatrolTargets;let enemies:Enemies,points:Parameters<Enemies['addPatrolTargets']>[0]=[],forceCapture=false,calls=0;
 t.mock.method(Enemies.prototype,'addPatrolTargets',function(this:Enemies,p:typeof points){enemies=this;points=p;return add.call(this,p);});
 t.mock.method(Enemies.prototype,'update',()=>{calls++;return forceCapture;});
 t.mock.method(MirrorInventory.prototype,'collect',()=>0);
 t.mock.method(Doors.prototype,'update',function(this:Doors){for(const d of this.states){d.open=true;d.progress=1;}});
 const w=createWorld(canvas as unknown as HTMLCanvasElement,renderer,17);
 try{
  w.setMode('normal');const gold=points.find(p=>p.floor===0&&p.id.includes('gold-'))!;
  assert.ok(gold);w.camera.position.set(gold.position.x,1.68,gold.position.z);assert.equal(w.press(),'gold');w.step(.05);
  assert.ok(w.finale);assert.equal(enemies!.actors.length,1);assert.equal(w.abilities().mirror.count,2);
  const boss=enemies!.actors[0];boss.brain.mode='chase';w.step(.05);
  const distantPressure=w.runStatus().pressure;assert.ok(distantPressure>0&&distantPressure<1);
  boss.position={x:w.camera.position.x+5,z:w.camera.position.z};boss.floor=0;w.step(.05);
  assert.ok(w.runStatus().pressure>distantPressure&&w.runStatus().pressure<1,'final pursuit pressure must respond to distance');
  assert.equal(w.useMirror(),true);assert.equal(w.abilities().mirror.count,1);
  assert.equal(w.stopTime(),true);const beforeCalls=calls,position={...boss.position};
  for(let i=0;i<199;i++)w.step(.05);
  assert.equal(calls,beforeCalls);assert.deepEqual(boss.position,position);assert.equal(w.runStatus().state,'frozen');assert.equal(w.runStatus().pressure,0);
  w.step(.06);assert.equal(calls,beforeCalls+1);assert.equal(w.runStatus().state,'chase');assert.equal(w.abilities().mirror.count,1);
  boss.brain.stun();w.step(.05);assert.equal(w.runStatus().state,'stunned');assert.equal(w.runStatus().pressure,0);
  forceCapture=true;w.step(.05);assert.equal(w.finale,null);assert.equal(enemies!.actors.length,12);
  const counts=w.collection();assert.deepEqual([counts.blue,counts.red,counts.gold,counts.dropped,counts.blueOffered+counts.redOffered],[0,0,1,0,0],'the last pursuer takes no bead');
  assert.deepEqual(w.abilities().mirror,{count:0,active:0});assert.equal(w.runStatus().pressure,0);assert.equal(w.runStatus().state,'quiet');assert.equal(w.runStatus().deaths,1);
  forceCapture=false;w.step(.05);assert.equal(w.abilities().mirror.count,0);
 }finally{w.dispose();}
});
