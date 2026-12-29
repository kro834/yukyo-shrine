import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {letGo} from '../app/let-go.ts';
const listeners=(o:object)=>((o as {_listeners?:{dispose?:unknown[]}})._listeners?.dispose??[]).length;
/** Hooks itself on what it has drawn and lets go when that is disposed, as the renderer of three.js does. */
const hook=(o:THREE.Texture|THREE.BufferGeometry)=>{let left=0;const gone=()=>{left++;o.removeEventListener('dispose',gone as never);};o.addEventListener('dispose',gone as never);return ()=>left;};
test('a finished night leaves no listener on what three.js shares between all worlds',()=>{
 const square=new THREE.Sprite().geometry,table=new THREE.DataTexture(new Uint8Array(4),1,1),polished=new THREE.MeshStandardMaterial(),plain=new THREE.MeshBasicMaterial(),scene=new THREE.Scene();
 assert.equal(new THREE.Sprite().geometry,square,'three.js still shares it: without that this module could go');
 scene.add(new THREE.Mesh(new THREE.BufferGeometry(),plain),new THREE.Mesh(new THREE.BufferGeometry(),[plain,polished]));
 const a=hook(square),b=hook(table),properties={get:(m:unknown)=>m===polished?{uniforms:{dfgLUT:{value:table}}}:{}};
 letGo(scene,{properties} as never);
 assert.deepEqual([a(),b(),listeners(square),listeners(table)],[1,1,0,0]);
});
test('a night that was called off before its first picture has nothing to let go',()=>{
 assert.doesNotThrow(()=>letGo(new THREE.Scene().add(new THREE.Mesh()),{properties:{get:()=>({})}} as never));
});
