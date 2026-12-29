import type {TestContext} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {stageRules,type StageId} from '../app/stage-profile.ts';
import {Doors,Enemies} from '../app/shrine-gameplay.ts';
import {createWorld} from '../app/shrine-world.ts';
import {MirrorInventory} from '../app/mirror-inventory.ts';
import {navigation} from './navigation.ts';

/** Every route to the end in the given places: collects and offers, then walks into the goal. */
export function routes(t:TestContext,stages:readonly StageId[]){
 const updateMock=t.mock.method(Enemies.prototype,'update',()=>false),hearMock=t.mock.method(Enemies.prototype,'hear',()=>0);
 const collectMock=t.mock.method(MirrorInventory.prototype,'collect',()=>0);
 const add=Enemies.prototype.addPatrolTargets;let actual:Enemies|undefined,points:Parameters<Enemies['addPatrolTargets']>[0]=[];
 const patrolMock=t.mock.method(Enemies.prototype,'addPatrolTargets',function(this:Enemies,p:typeof points){actual=this;points=p;return add.call(this,p);});
 const doorMock=t.mock.method(Doors.prototype,'update',function(this:Doors){for(const d of this.states){d.open=true;d.progress=1;}});
 const g=globalThis as unknown as Record<string,unknown>;g.innerWidth=1280;g.innerHeight=720;g.devicePixelRatio=1;
 const canvas={getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})};
 g.document={addEventListener(){},removeEventListener(){},createElement:()=>canvas,createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(_v:string){}})};
 const renderer={setPixelRatio(){},setSize(){},shadowMap:{},capabilities:{getMaxAnisotropy:()=>1},dispose(){}} as unknown as THREE.WebGLRenderer;
 for(const stage of stages)for(const [seed,color] of [[1,'blue'],[17,'red'],[71,'gold']] as const){
  const w=createWorld(canvas as unknown as HTMLCanvasElement,renderer,seed,stage);
  try{
   w.setMode('normal');assert.equal(actual!.actors.length,12);assert.deepEqual(actual!.difficulty,stageRules(stage,'normal'));w.step(.05);
   const nav=navigation(actual!.nodes,w.obstacles),ground=points.filter(p=>p.floor===0&&p.id.startsWith('room:'));
   for(const p of ground)assert.ok(nav.reaches(p.position),stage+'/'+seed+'/'+p.id);
   assert.ok(nav.reaches({x:w.altarPosition.x,z:w.altarPosition.z-2}));
   const selected=ground.filter(p=>color==='gold'?p.id.includes('gold-'):color==='red'?p.id.includes('red-'):p.id.includes('expansion-')).slice(0,color==='blue'?6:color==='red'?2:1);
   assert.equal(selected.length,color==='blue'?6:color==='red'?2:1);
   for(const [i,p] of selected.entries()){
    w.camera.position.set(p.position.x,1.68,p.position.z);w.step(.05);
    // Gold wants to be taken by hand: it wakes the last pursuer.
    if(color==='gold'){assert.equal(w.finale,null);assert.equal(w.press(),'gold');w.step(.05);}
    assert.equal(!!w.finale,i===selected.length-1);
   }
   assert.equal(w.collection()[color],selected.length);
   assert.equal(actual!.actors.length,1);assert.equal(w.abilities().mirror.count,2);
   assert.equal(w.useMirror(),true);for(let i=0;i<10;i++)w.step(.05);assert.equal(w.abilities().mirror.count,1);assert.ok(w.finale);
   w.camera.position.set(w.altarPosition.x,1.68,w.altarPosition.z-2);w.camera.rotation.y=Math.PI;assert.equal(w.press(),'offer');
   // Nobody moves here, so nobody rises either, and the rite waits for that.
   actual!.actors[0].wakeIn=0;
   for(let i=0;i<200;i++)w.step(.05);w.camera.position.set(w.goalPosition.x,1.68,w.goalPosition.z-1.5);
   for(let i=0;i<(stage==='ultrareal'?17:8);i++){const p=w.move(0,1,0,true,.05);w.camera.position.set(p.x,p.y,p.z);w.step(.05);}
   assert.equal(w.completed,true,stage+'/'+color);
  }finally{w.dispose();actual=undefined;points=[];for(const mocked of [updateMock,hearMock,collectMock,patrolMock,doorMock])mocked.mock.resetCalls();}
 }
}
