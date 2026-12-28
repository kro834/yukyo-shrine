import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ShadowCasters} from '../app/shadow-casters.ts';

const box=new THREE.BoxGeometry(),solid=new THREE.MeshStandardMaterial(),leaf=new THREE.MeshStandardMaterial({alphaTest:.5});
const caster=<T extends THREE.Object3D>(o:T,at:THREE.Object3D)=>{o.castShadow=true;at.add(o);return o;};

void test('bodies that differ in kind never share a depth material, perforated ones keep that of three.js',()=>{
 const scene=new THREE.Scene(),casters=new ShadowCasters();
 const plain=caster(new THREE.Mesh(box,solid),scene),a=caster(new THREE.InstancedMesh(box,solid,2),scene),b=caster(new THREE.InstancedMesh(box,solid,3),scene),holes=caster(new THREE.InstancedMesh(box,leaf,2),scene);
 const tinted=caster(new THREE.InstancedMesh(box,solid,2),scene);tinted.setColorAt(0,new THREE.Color());
 const hidden=new THREE.Group();hidden.visible=false;scene.add(hidden);const skinned=caster(new THREE.SkinnedMesh(box,solid),hidden);
 const silent=new THREE.InstancedMesh(box,solid,2);scene.add(silent);
 casters.rehearse(scene,()=>{});
 assert.ok(a.customDepthMaterial);assert.equal(a.customDepthMaterial,b.customDepthMaterial);
 assert.equal(new Set([a,tinted,skinned].map(o=>o.customDepthMaterial)).size,3,'even where a group hides the body for now');
 for(const o of [plain,holes,silent])assert.equal(o.customDepthMaterial,undefined);
 let gone=0;for(const o of [a,tinted,skinned])o.customDepthMaterial!.addEventListener('dispose',()=>gone++);casters.dispose();assert.equal(gone,3);
});

void test('a rehearsal shows one body of every kind at the moment of drawing and leaves the scene as it was',()=>{
 const scene=new THREE.Scene(),casters=new ShadowCasters(),before=scene.onBeforeRender;
 const far=caster(new THREE.InstancedMesh(box,solid,2),scene),next=caster(new THREE.InstancedMesh(box,solid,2),scene),holes=caster(new THREE.Mesh(box,leaf),scene);
 const draw=()=>scene.onBeforeRender(null as never,scene,null as never,null as never,null as never,null as never);
 for(const o of [far,next,holes])o.visible=false;
 assert.throws(()=>casters.rehearse(scene,()=>{
  far.visible=false;draw();
  assert.deepEqual([far,next,holes].map(o=>[o.visible,o.frustumCulled]),[[true,false],[false,true],[true,false]]);throw new Error('lost');
 }),/lost/);
 assert.deepEqual([far,next,holes].map(o=>[o.visible,o.frustumCulled]),[[false,true],[false,true],[false,true]]);
 assert.equal(scene.onBeforeRender,before);
});
