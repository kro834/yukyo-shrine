import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HotelBeds} from '../app/hotel-beds.ts';

const sites=[
 {x:8.1,y:.5,z:-168,width:1.65,yaw:0},
 {x:52.1,y:0,z:76,width:1.05,yaw:0},
 {x:54.8,y:0,z:76,width:1.05,yaw:0},
];

/** Run the real loader and instance builder, replacing only the request for the local file. */
async function room(t:test.TestContext){
 const bytes=readFileSync(new URL('../public/models/hotel/settled-bed-v64.glb',import.meta.url));
 const model=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 model.scene.updateMatrixWorld(true);
 const original=new Map<string,THREE.BufferGeometry>();
 model.scene.traverse(o=>{
  if(!(o instanceof THREE.Mesh))return;
  const g=o.geometry.clone().applyMatrix4(o.matrixWorld),uv=g.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i));
  original.set(o.name,g);
 });
 t.mock.method(GLTFLoader.prototype,'loadAsync',()=>Promise.resolve(model));
 const scene=new THREE.Scene(),material=new THREE.MeshStandardMaterial({side:THREE.DoubleSide}),beds=new HotelBeds(scene,sites,material,material);
 t.after(()=>{beds.dispose();material.dispose();for(const g of original.values())g.dispose();});
 await beds.ready;
 const parts=(name:string)=>scene.getObjectsByProperty('name','hotel-bed-'+name) as THREE.InstancedMesh[];
 return {original,parts};
}

void test('single and double bed bases rest on the carpet without moving the mattress or pillows',async t=>{
 const {original,parts}=await room(t),frames=parts('bed_base'),pose=new THREE.Matrix4();
 const base=original.get('bed_base')!.boundingBox!;
 assert.equal(frames.length,2);
 let count=0;
 for(const m of frames)for(let i=0;i<m.count;i++){
  m.getMatrixAt(i,pose);const b=m.geometry.boundingBox!.clone().applyMatrix4(pose),site=sites[count++];
  assert.ok(Math.abs(b.min.y-site.y-.012)<1e-6);
  assert.ok(Math.abs(b.max.y-site.y-base.max.y)<1e-6);
  assert.ok(Math.abs(b.max.x-b.min.x-site.width)<1e-6);
  assert.ok(Math.abs(b.min.z-site.z-base.min.z)<1e-6);
  assert.ok(Math.abs(b.max.z-site.z-base.max.z+.04)<1e-6);
 }
 assert.equal(count,sites.length);
 for(const [name,g] of original)if(name==='mattress'||name.startsWith('pillow')){
  assert.deepEqual(parts(name)[0].geometry.attributes.position.array,g.attributes.position.array);
 }
});

void test('the foot stays behind the cloth and its lining at all three dark breaks in the folds',async t=>{
 const {parts}=await room(t),frames=parts('bed_base'),covers=parts('duvet');
 const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,0,-1),0,.41);
 let n=0;
 for(let i=0;i<frames.length;i++)for(let j=0;j<frames[i].count;j++){
  const site=sites[n++];
  for(const [x,y] of [[-.701,.206],[.036,.164],[.443,.049]]){
   ray.ray.origin.set(site.x+x*site.width/1.65,site.y+y,site.z+1.4);
   const wood=ray.intersectObject(frames[i])[0],cloth=ray.intersectObject(covers[i]);
   assert.ok(wood&&cloth.length>=2);
   assert.ok(cloth[1].distance<wood.distance);
  }
 }
 assert.equal(n,sites.length);
});

void test('only triangles wholly below the floor disappear from the shared duvet',async t=>{
 const {original,parts}=await room(t),before=original.get('duvet')!,covers=parts('duvet'),after=covers[0].geometry;
 assert.equal(covers.length,2);assert.equal(covers[1].geometry,after);
 assert.deepEqual(Object.keys(after.attributes),Object.keys(before.attributes));
 for(const [name,a] of Object.entries(before.attributes))assert.deepEqual(after.attributes[name].array,a.array,name);
 const p=before.attributes.position,src=before.index!.array,dst=after.index!.array;
 let kept=0,removed=0,crossing=0;
 for(let i=0;i<src.length;i+=3){
  const a=p.getY(src[i]),b=p.getY(src[i+1]),c=p.getY(src[i+2]);
  if(Math.max(a,b,c)<0){removed++;continue;}
  if(Math.min(a,b,c)<0)crossing++;
  for(let j=0;j<3;j++)assert.equal(dst[kept++],src[i+j]);
 }
 assert.ok(removed>0&&crossing>0);
 assert.equal(kept,dst.length);assert.equal(dst.length+removed*3,src.length);
});
