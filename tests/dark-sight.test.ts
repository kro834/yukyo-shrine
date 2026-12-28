import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createSectorLayout} from '../app/sector-layout.ts';
import type {Bead} from '../app/magatama.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import {exposure,LAMP_LIT} from '../app/exposure.ts';
import {placeMagatama} from '../app/magatama.ts';
import {upperDoors} from '../app/annex.ts';
import {DARK,DoorReader,NightEyes,UPPER_ROOMS,doorGlow,glowDoors,roomBeads} from '../app/dark-sight.ts';
import {createDoorGlow} from '../app/door-glow-mesh.ts';
const bead=(x:number,z:number,o:Partial<Bead>={}):Bead=>({id:'b',color:'blue',position:{x,z},floor:0,collected:false,offered:false,home:{x,z,floor:0},...o});
void test('a visitor is seen by the flashlight, by running and a little beside a flame',()=>{
 assert.equal(exposure({torch:true,running:false,lamp:true}),1);assert.equal(exposure({torch:false,running:true,lamp:false}),1);assert.equal(exposure({torch:false,running:false,lamp:true}),.3);assert.equal(exposure({torch:false,running:false,lamp:false}),0);assert.deepEqual(LAMP_LIT,{radius:2.5,share:.3});
});
void test('eyes open in a second and a half and close at once',()=>{
 const eyes=new NightEyes();for(let i=0;i<89;i++)eyes.step(1/60,true);assert.ok(eyes.level>.98&&eyes.level<1);eyes.step(1/60,true);eyes.step(1/60,true);assert.equal(eyes.level,1);
 for(let i=0;i<10;i++)eyes.step(1/60,false);assert.equal(eyes.level,0);eyes.step(NaN,true);eyes.step(-3,true);assert.equal(eyes.level,0);eyes.step(9,true);assert.equal(eyes.level,1);eyes.reset();assert.equal(eyes.level,0);
});
const rooms=[{x1:0,x2:2,z1:0,z2:2},{x1:4,x2:6,z1:0,z2:2}],doors=[{id:'n',x:4,z:-2,alongX:true,room:'a'},{id:'s',x:4,z:10,alongX:true,room:'a'},{id:'w',x:-2,z:4,alongX:false,room:'a'},{id:'e',x:20,z:-2,alongX:true,room:'b'}],glow=glowDoors(doors,rooms),out=new Float32Array(DARK.capacity*3),shut=()=>0;
const strength=(at:{x:number;z:number},eyes=1,open:(i:number)=>number=shut,beads:readonly Bead[]=[bead(4,4)])=>{const n=doorGlow(glow,roomBeads(beads,rooms),at,0,eyes,open,out);return new Map(Array.from({length:n},(_,i)=>[out[i*3],out[i*3+2]]));};
void test('light seeps through every door of a bead room and through none of an empty one',()=>{
 assert.deepEqual([...strength({x:4,z:-3})],[[0,1]]);assert.deepEqual([...strength({x:4,z:12})],[[1,1]]);assert.deepEqual([...strength({x:-4,z:4})],[[2,1]]);assert.equal(strength({x:20,z:-3}).size,0);
 assert.equal(strength({x:4,z:-9}).get(0),1);assert.ok(Math.abs(strength({x:4,z:-10.5}).get(0)!-.5)<1e-6);assert.equal(strength({x:4,z:-12}).size,0);
 assert.equal(strength({x:4,z:-3},.5).get(0),.5);assert.equal(strength({x:4,z:-3},0).size,0);assert.ok(Math.abs(strength({x:4,z:-3},1,()=>.15).get(0)!-.5)<1e-6);assert.equal(strength({x:4,z:-3},1,()=>.3).size,0);
 assert.equal(strength({x:4,z:-3},1,shut,[bead(4,4,{dropped:true})]).size,1);assert.equal(strength({x:4,z:-3},1,shut,[bead(4,4,{collected:true}),bead(4,4,{floor:4.8})]).size,0);
 assert.equal(doorGlow(glow,roomBeads([bead(4,4)],rooms),{x:4,z:-3},4.8,1,shut,out),0);assert.equal(doorGlow(glow,roomBeads([bead(4,4)],rooms),{x:NaN,z:0},0,1,shut,out),0);
 assert.equal(strength({x:4,z:2}).size,0,'from inside a room its own doors tell of what lies beyond them');
});
void test('the rarest colour of a room shows',()=>{assert.equal(roomBeads([bead(4,4),bead(5,4,{color:'gold'}),bead(5,5,{color:'red'})],rooms).get(0),'gold');});
void test('every room of every stage can be read at each of its doors',()=>{
 for(const stage of Object.keys(STAGES) as StageId[]){
  const layout=createSectorLayout(17,stage),list=glowDoors(layout.doors,layout.rooms);assert.equal(list.length,layout.doors.length);
  for(const d of list){const spec=layout.doors[d.index];assert.deepEqual(new Set(d.rooms.map(i=>layout.rooms[i].id)),new Set(spec.rooms),stage+' '+d.id);}
  assert.equal(new Set(list.flatMap(d=>d.rooms)).size,layout.rooms.length);
 }
});
void test('reading takes a moment, a clear line and dark eyes, and is told once',()=>{
 const none=new Map(),blue=new Map([[0,'blue' as const]]),at={x:4,z:-5},yaw=Math.PI,clear=()=>true;
 const read=(r:DoorReader,seconds:number,beads:ReadonlyMap<number,'blue'>=blue,o:{yaw?:number;eyes?:number;clear?:()=>boolean;open?:()=>number;at?:{x:number;z:number}}={})=>{const all=[];for(let i=0;i<Math.round(seconds*60);i++)all.push(...r.step(1/60,o.at??at,o.yaw??yaw,0,o.eyes??1,glow,beads,o.clear??clear,o.open));return all;};
 let r=new DoorReader();assert.deepEqual(read(r,.55),[]);assert.deepEqual(read(r,.1),[{room:0,colour:'blue'}]);assert.deepEqual(read(r,3),[]);assert.deepEqual(read(r,1,none),[{room:0,colour:null}]);r.reset();assert.equal(read(r,1).length,1);
 for(const o of [{yaw:0},{eyes:.89},{clear:()=>false},{open:()=>.3},{at:{x:4,z:-9.1}}])assert.deepEqual(read(new DoorReader(),2,blue,o),[],JSON.stringify(o));
 r=new DoorReader();read(r,.5);read(r,.05,blue,{yaw:0});assert.deepEqual(read(r,.5),[],'looking away starts over');
 r=new DoorReader();read(r,.5);read(r,.05,blue,{eyes:.5});assert.deepEqual(read(r,.5),[],'so does a flash of light');
 assert.equal(read(new DoorReader(),1,blue,{yaw:yaw+58*Math.PI/180}).length,1);assert.equal(read(new DoorReader(),1,blue,{yaw:yaw+62*Math.PI/180}).length,0);
});
void test('the glow is one draw that vanishes in the light',()=>{
 for(const paper of [true,false]){
  const scene=new THREE.Scene(),mesh=createDoorGlow(scene,glow,paper);assert.equal(scene.children.length,1);const m=scene.children[0] as THREE.Mesh<THREE.InstancedBufferGeometry,THREE.ShaderMaterial>;
  assert.equal(m.geometry.index!.count/3,4);assert.equal(m.material.depthWrite,false);assert.equal(m.material.blending,THREE.AdditiveBlending);assert.ok(m.userData.mountainLifted&&m.userData.mountainTerrain);
  const n=doorGlow(glow,roomBeads([bead(4,4)],rooms),{x:4,z:-3},0,1,shut,out);mesh.update(out,n,1);assert.equal(m.geometry.instanceCount,1);assert.equal(m.visible,true);for(let i=0;i<9;i++)mesh.update(out,0,2);assert.equal(m.visible,false);
  mesh.dispose();assert.equal(scene.children.length,0);
 }
});
void test('the storey above glows like the ground floor',()=>{
 const layout=createSectorLayout(17,'shrine'),all=[...layout.rooms,...UPPER_ROOMS],n=layout.rooms.length,beads=roomBeads(placeMagatama(layout.rooms,layout.obstacles,[]),all),list=glowDoors([...layout.doors,...upperDoors],all).filter(d=>d.floor>1);
 assert.deepEqual([beads.get(n),beads.get(n+1)],['blue','blue']);assert.deepEqual(list.map(d=>d.rooms),[[n],[n,n+1],[n+1]]);
 assert.equal(doorGlow(list,beads,{x:56,z:8},4.8,1,shut,out),1);assert.equal(doorGlow(list,beads,{x:56,z:8},0,1,shut,out),0);
});
