import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {floorBoards,wallBoards} from '../app/board-courses.ts';
import {StaticBatch} from '../app/static-batch.ts';

const built=(work:(batch:StaticBatch)=>void)=>{
 const batch=new StaticBatch();work(batch);const mesh=new THREE.Mesh(batch.build()[0].geometry,new THREE.MeshBasicMaterial());mesh.updateMatrixWorld();return mesh;
};
const ray=(mesh:THREE.Mesh,from:THREE.Vector3,way:THREE.Vector3)=>new THREE.Raycaster(from,way).intersectObject(mesh);

void test('a floor lies at its height, and below every joint there is a sheet that nobody can look through',()=>{
 const mesh=built(batch=>{floorBoards(batch,'planks',0,0,4,4,0);floorBoards(batch,'planks',0,4,4,4,0);}),down=new THREE.Vector3(0,-1,0);
 for(let x=-1.99;x<2;x+=.173)for(let z=-1.99;z<6;z+=.211){
  const hits=ray(mesh,new THREE.Vector3(x,1,z),down);
  assert.ok(Math.abs(hits[0].point.y)<1e-6,'the boards are the floor');
  assert.ok(hits.some(h=>h.point.y<-.001&&h.point.y>-.01),'the sheet is there as well');
 }
 assert.ok(mesh.geometry.index!.count/3<=2*2*(17*3+1),'a cell stays a handful of triangles');
 for(const a of Object.values(mesh.geometry.attributes))for(const v of a.array)assert.ok(Number.isFinite(v));
});

void test('the grain runs on where a cell cuts through a board',()=>{
 const mesh=built(batch=>{floorBoards(batch,'planks',0,0,4,4,0);floorBoards(batch,'planks',0,4,4,4,0);}),down=new THREE.Vector3(0,-1,0);
 const at=(x:number,z:number)=>ray(mesh,new THREE.Vector3(x,1,z),down)[0].uv!;let through=0;
 for(let x=-1.875;x<2;x+=.25)if(at(x,1.9999).distanceTo(at(x,2.0001))<.0002)through++;
 assert.ok(through>=8,'most boards are longer than what is left of the cell');
});

void test('boards on a wall cover it and face the room on all four sides',()=>{
 for(const [nx,nz] of [[0,1],[1,0],[0,-1],[-1,0]]){
  const mesh=built(batch=>wallBoards(batch,'wood',nx*.2,nz*.2,nx,nz,3.7,.1,1.3,.3,5)),into=new THREE.Vector3(-nx,0,-nz);
  for(let along=-1.84;along<1.85;along+=.137)for(const y of [.11,.7,1.29]){
   const hits=ray(mesh,new THREE.Vector3(nx+(nx?0:along),y,nz+(nx?along:0)),into);
   assert.equal(hits.length,1);assert.ok(Math.abs(hits[0].distance-.8)<1e-5);assert.ok(hits[0].face!.normal.dot(into)<-.99);
  }
 }
});
