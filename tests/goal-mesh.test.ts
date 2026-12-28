import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {altarLamp,altarPower,createGoalMeshes,FLIGHT_ARC,FLIGHT_SECONDS,type AltarState,type BeadColor} from '../app/goal-mesh.ts';import {candlesLit,ringPoint,RING} from '../app/altar-ring.ts';import {BEAD_REQUIREMENTS} from '../app/goal-rules.ts';import {GOAL,ShrineGoal} from '../app/shrine-goal.ts';
const cold:AltarState={blue:0,red:0,gold:0,incense:.8,rite:null,riteSeconds:8,inRing:true,unlocked:false,progress:0};
function shrine(o:{height?:number;still?:boolean;goal?:ShrineGoal}={}){
 const scene=new THREE.Scene(),goal=o.goal??new ShrineGoal({x:20,z:-30},.7),spots=Array.from({length:9},(_,i)=>ringPoint(goal.altar,RING.first+i*RING.step,4));
 const finished:THREE.Material[]=[],meshes=createGoalMeshes(scene,goal,{spots,look:{lamp:'#FFB066',accent:'#B3331F'},lessMotion:()=>o.still??true,finish:m=>finished.push(m),height:o.height??3.8});
 let t=0;const run=(s:Partial<AltarState>,seconds=2)=>{for(const end=t+seconds;t<end;)meshes.update({...cold,...s},t+=.05);};
 const list:THREE.Mesh[]=[];scene.traverse(m=>{if(m instanceof THREE.Mesh)list.push(m);});
 const flames=(scene.getObjectByName('goal-flames') as THREE.Mesh).geometry.getAttribute('fire'),lit=(from:number,n:number)=>Array.from({length:n},(_,i)=>flames.getX(from+i)>.05);
 return {scene,goal,meshes,run,list,finished,time:()=>t,altar:()=>lit(0,9).filter(Boolean).length,ring:()=>lit(9,9),count:(c:string)=>{const m=scene.getObjectByName('offered-'+c) as THREE.InstancedMesh;return m.visible?m.count:0;}};
}
test('altar, gate, candles and beads stay within their budget and add no light of their own',()=>{
 const s=shrine();s.run({blue:6,red:2,gold:1,unlocked:true,rite:3});
 assert.ok(s.list.filter(m=>m.visible).length<=18);assert.ok(s.list.filter(m=>m.castShadow).length<=6);assert.ok(s.list.length<=18);
 s.scene.traverse(x=>assert.ok(!(x instanceof THREE.Light)));
 const triangles=s.list.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.getAttribute('position').count)/3*(m instanceof THREE.InstancedMesh?m.instanceMatrix.count:1),0);assert.ok(triangles<65000,String(triangles));
 for(const m of s.list)for(const name of ['position','normal'])if(m.geometry.getAttribute(name))for(const v of m.geometry.getAttribute(name).array)if(!Number.isFinite(v))assert.fail(m.name+' '+name);
 assert.ok(s.finished.length>=2&&new Set(s.finished).size===s.finished.length,'every lit material takes the world finish once');
 s.meshes.dispose();assert.equal(s.scene.children.length,0);
});
test('what is offered hangs on its own hook, on all three roads',()=>{
 for(const [color,need] of Object.entries(BEAD_REQUIREMENTS) as [BeadColor,number][]){
  const s=shrine();for(let n=0;n<=need;n++){s.run({[color]:n});assert.equal(s.count(color),n,color+' '+n);assert.equal(s.altar(),n,'a candle for each');}
  const seats=Array.from({length:need},(_,i)=>s.meshes.seat(color,i)),mesh=s.scene.getObjectByName('offered-'+color) as THREE.InstancedMesh,m=new THREE.Matrix4(),p=new THREE.Vector3();s.scene.updateMatrixWorld();
  for(const [i,seat] of seats.entries()){mesh.getMatrixAt(i,m);p.setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld);assert.ok(p.distanceTo(seat)<1e-5,color+i);assert.ok(seat.y>1&&seat.y<2&&Math.abs(seat.x-s.goal.altar.x)<.5&&seat.z<s.goal.altar.z+.4,'on the altar');}
  s.run({[color]:0});assert.equal(s.count(color),0);assert.equal(s.altar(),0);s.meshes.dispose();
 }
 const s=shrine(),all=(['blue','red','gold'] as const).flatMap(c=>Array.from({length:BEAD_REQUIREMENTS[c]},(_,i)=>s.meshes.seat(c,i)));
 for(const [i,a] of all.entries())for(const b of all.slice(i+1))assert.ok(a.distanceTo(b)>.13,'nothing hangs inside another');
});
test('an offered bead flies .7 s in an arc and lights its candle on arrival',()=>{
 const s=shrine();s.run({blue:1});const from=new THREE.Vector3(s.goal.altar.x+.8,1.2,s.goal.altar.z-1.8),start=s.time(),mesh=s.scene.getObjectByName('offered-blue') as THREE.InstancedMesh,m=new THREE.Matrix4(),p=new THREE.Vector3();
 s.meshes.offer('blue',1,from,start);const seat=s.meshes.seat('blue',1),where=(t:number)=>{s.meshes.update({...cold,blue:2},t);s.scene.updateMatrixWorld();mesh.getMatrixAt(1,m);return p.setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld).clone();};
 assert.ok(where(start).distanceTo(from)<.02);const half=where(start+FLIGHT_SECONDS/2);assert.ok(Math.abs(half.y-(from.y+seat.y)/2-FLIGHT_ARC)<.02);assert.equal(s.altar(),1,'still in the air');
 assert.ok(where(start+FLIGHT_SECONDS+.01).distanceTo(seat)<1e-4);s.meshes.update({...cold,blue:2},start+1.4);assert.equal(s.altar(),2);
});
test('the ring counts the rite down, waits when it is paused and never takes fire again',()=>{
 const s=shrine();s.run({});assert.ok(s.ring().every(v=>!v),'cold');s.run({unlocked:true,rite:0});assert.ok(s.ring().every(Boolean),'all at once');
 for(let k=1;k<=9;k++){const rite=k*8/9;s.run({unlocked:true,rite:Math.min(rite,7.9999)});if(k<9)assert.equal(s.ring().filter(Boolean).length,candlesLit(true,rite,8),'after '+k);}
 const q=shrine();q.run({unlocked:true,rite:3});const before=q.ring();q.run({unlocked:true,rite:3},6);assert.deepEqual(q.ring(),before,'paused');
 q.run({unlocked:true,rite:3,inRing:false},4);assert.deepEqual(q.ring(),before,'low, not out');q.run({unlocked:true,rite:1});assert.deepEqual(q.ring(),before,'never relit');
 q.run({unlocked:true,rite:null,progress:.5});assert.ok(q.ring().every(v=>!v));q.run({});q.run({unlocked:true,rite:0});assert.ok(q.ring().every(Boolean),'a new finale starts afresh');
 const g=shrine();g.run({unlocked:true,riteSeconds:0,progress:1});assert.ok(g.ring().every(Boolean),'no rite, no countdown');
});
test('outside the ring the lights sink to a third; the salt line shows only during the rite; still pictures do not flicker',()=>{
 const s=shrine(),flames=(s.scene.getObjectByName('goal-flames') as THREE.Mesh).geometry.getAttribute('fire'),salt=s.scene.getObjectByName('salt-line') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
 s.run({unlocked:true,rite:1});const high=flames.getX(17);assert.equal(salt.visible,true);assert.ok(Math.abs(salt.material.opacity-.55)<.01);
 const p=salt.geometry.getAttribute('position');for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getZ(i));assert.ok(Math.abs(Math.abs(r-7)-.03)<1e-4);}
 s.run({unlocked:true,rite:1,inRing:false});const low=flames.getX(17);assert.ok(Math.abs(low/high-.35)<.02,String(low/high));s.run({unlocked:true,rite:1,inRing:false},.3);assert.ok(Math.abs(flames.getX(17)-low)<1e-4);
 s.run({unlocked:true,rite:null,progress:.4},3);assert.equal(salt.visible,false);
 const alive=shrine({still:false}),f=(alive.scene.getObjectByName('goal-flames') as THREE.Mesh).geometry.getAttribute('fire'),seen=new Set<number>();alive.run({unlocked:true,rite:1,inRing:false});for(let i=0;i<12;i++){alive.run({unlocked:true,rite:1,inRing:false},.05);seen.add(f.getX(17));}assert.ok(seen.size>6,'they gutter');
});
test('nothing that can be walked into reaches beyond the collision, whatever the room and the gate',()=>{
 for(const goal of [new ShrineGoal({x:20,z:-30},.7),new ShrineGoal()])for(const height of [3.1,3.4,4.2])for(const progress of [0,.5,1]){
  const s=shrine({height,goal});s.run({progress,unlocked:true},.2);s.scene.updateMatrixWorld();const v=new THREE.Vector3(),k=goal.horizontalScale,solid=[...goal.walls,{minX:goal.offset.x-1.8*k,maxX:goal.offset.x+1.8*k,minZ:15.4+goal.offset.z,maxZ:15.65+goal.offset.z}];let worst=0,top=0;
  for(const name of ['altar','gate','gate-leaf'])s.scene.traverse(m=>{if(!(m instanceof THREE.Mesh)||m.name!==name)return;const p=m.geometry.getAttribute('position');
   for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);top=Math.max(top,v.y);if(v.y>2.3||v.y<.05)continue;worst=Math.max(worst,Math.min(...solid.map(w=>Math.hypot(Math.max(w.minX-v.x,0,v.x-w.maxX),Math.max(w.minZ-v.z,0,v.z-w.maxZ)))));}});
  assert.ok(worst<=.12+1e-6,`${height} ${progress}: ${worst.toFixed(3)} m`);assert.ok(top<=height+.05,`under the ceiling: ${top}`);s.meshes.dispose();
 }
});
test('the leaves slide apart as far as before and leave the way open',()=>{
 const s=shrine(),leaves=()=>s.list.filter(m=>m.name==='gate-leaf').map(m=>m.position.x).sort((a,b)=>a-b);s.run({});const shut=leaves();s.run({unlocked:true,progress:1});const open=leaves();
 assert.ok(Math.abs(shut[0]-open[0]-1.78*.7)<1e-6&&Math.abs(open[1]-shut[1]-1.78*.7)<1e-6);
 const inner=s.list.filter(m=>m.name==='gate-leaf').map(m=>{m.geometry.computeBoundingBox();return m.position.x<0?m.position.x+m.geometry.boundingBox!.max.x:-(m.position.x+m.geometry.boundingBox!.min.x);});for(const x of inner)assert.ok(x<=-.95,'clear way '+x);
});
test('it still works for a caller who knows nothing of candles, and copes with nonsense',()=>{
 const scene=new THREE.Scene(),goal=new ShrineGoal({x:4,z:-6},.7),old=createGoalMeshes(scene,goal);old.update();goal.offer({blue:0,red:0,gold:1});old.update();assert.equal((scene.getObjectByName('offered-gold') as THREE.InstancedMesh).count,1);
 const gate=scene.getObjectByName('goal-gate')!;assert.deepEqual([gate.position.x,gate.position.z],[GOAL.x+4,GOAL.z-6]);old.dispose();
 const s=shrine();s.run({});s.meshes.update({...cold,blue:99,incense:NaN,rite:NaN,riteSeconds:NaN,unlocked:true,progress:7},NaN);s.meshes.offer('blue',50,new THREE.Vector3(),1);s.meshes.update({...cold},.01);
 for(const m of s.list)for(const name of ['fire','place'])if(m.geometry.getAttribute(name))for(const v of m.geometry.getAttribute(name).array)assert.ok(Number.isFinite(v),m.name+' '+name);
 s.meshes.show(false);assert.ok(['goal-altar','goal-gate','goal-ring'].every(n=>!s.scene.getObjectByName(n)!.visible));
});
test('the lamp over the altar grows with the best of the three roads',()=>{
 assert.ok(Math.abs(altarPower({blue:0,red:0,gold:0})-2.2)<1e-9);assert.ok(Math.abs(altarPower({blue:3,red:0,gold:0})-4.6)<1e-9);for(const full of [{blue:6,red:0,gold:0},{blue:0,red:2,gold:0},{blue:1,red:1,gold:1}])assert.ok(Math.abs(altarPower(full)-7)<1e-9);
 const goal=new ShrineGoal({x:4,z:-6},.7),lamp=altarLamp(goal);assert.ok(Math.hypot(lamp.x-goal.altar.x,lamp.z-goal.altar.z)<.3&&lamp.y>2.3&&lamp.y<3);
});
