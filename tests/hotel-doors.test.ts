import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {hotelDoors} from '../app/hotel-doors.ts';
import {Doors,hotelLeafBounds} from '../app/shrine-gameplay.ts';
import type {DoorSpec} from '../app/shrine-layout.ts';

const specs:DoorSpec[]=[{x:0,z:4,alongX:true},{x:8,z:0,alongX:false},{x:0,z:60,alongX:true,floor:4.8}].map((d,i)=>({id:'d'+i,material:'wood',opening:1.35,...d}) as unknown as DoorSpec);
const raise=()=>{const scene=new THREE.Scene(),doors=new Doors(specs),paint=new THREE.MeshStandardMaterial(),leaves=hotelDoors(scene,doors,paint,paint,paint),mesh=(name:string)=>scene.getObjectByName(name) as THREE.InstancedMesh;return {scene,doors,leaves,mesh};};
const versions=(scene:THREE.Scene)=>scene.children.map(o=>(o as THREE.InstancedMesh).instanceMatrix.version);

void test('every door in reach is drawn with four calls, the others cost nothing',()=>{
 const {scene,leaves}=raise();assert.equal(scene.children.length,4);
 leaves.update({x:0,z:0},30);assert.equal(leaves.visible,2);for(const o of scene.children)assert.equal((o as THREE.InstancedMesh).count,2);
 leaves.update({x:0,z:0},30,(_x,z)=>z>2);assert.equal(leaves.visible,1);
 leaves.update({x:0,z:400},30);assert.equal(leaves.visible,0);assert.ok(scene.children.every(o=>!o.visible));
 leaves.dispose();assert.equal(scene.children.length,0);
});
void test('an open leaf stands exactly where it stops a body',()=>{
 const {doors,leaves,mesh}=raise(),box=new THREE.Box3(),turn=new THREE.Matrix4();
 for(const progress of [0,.35,.8,1]){
  for(const d of doors.states)d.progress=progress;leaves.update();const panel=mesh('hotel-room-door');panel.geometry.computeBoundingBox();
  specs.forEach((d,i)=>{panel.getMatrixAt(i,turn);box.copy(panel.geometry.boundingBox!).applyMatrix4(turn);const b=hotelLeafBounds(d,progress);
   for(const [seen,solid] of [[box.min.x,b.minX],[box.max.x,b.maxX],[box.min.z,b.minZ],[box.max.z,b.maxZ]])assert.ok(Math.abs(seen-solid)<.09,`door ${i} at ${progress}: ${seen} against ${solid}`);
   assert.ok(Math.abs(box.min.y-(d.floor??0))<.02);});
 }
});
void test('nothing is uploaded while no door moves, and a moving one leaves the walls alone',()=>{
 const {scene,doors,leaves,mesh}=raise();leaves.update();const first=versions(scene);leaves.update();leaves.update();assert.deepEqual(versions(scene),first);
 doors.states[1].progress=.5;leaves.update();const [wall,frame,panel,handle]=['hotel-door-wall','hotel-door-frame','hotel-room-door','hotel-door-handle'].map(n=>mesh(n).instanceMatrix.version);
 assert.deepEqual([wall,frame],first.slice(0,2));assert.deepEqual([panel,handle],first.slice(2).map(v=>v+1));
});
