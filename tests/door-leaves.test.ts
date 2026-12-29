import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createDoorLeaves,type DoorLook,type DoorState} from '../app/door-leaves.ts';
import {createLayout} from '../app/shrine-layout.ts';
import {upperDoors} from '../app/annex.ts';

const NAMES=['fusuma-paper','fusuma-wood','fusuma-pull','fusuma-frames'],BODY=NAMES.filter(n=>n!=='fusuma-pull'),specs=[...createLayout().doors,...upperDoors],everywhere=()=>true;
const make=(look:DoorLook,states:DoorState[]=specs.map(spec=>({spec,progress:0})),lift?:(x:number,z:number)=>number)=>{const scene=new THREE.Scene(),leaves=createDoorLeaves(scene,states,look,()=>{},lift),mesh=(name:string)=>scene.getObjectByName(name) as THREE.InstancedMesh;return {scene,states,leaves,mesh,versions:()=>NAMES.map(n=>mesh(n).instanceMatrix.version)};};
const stub=(t:{mock:typeof test.mock})=>t.mock.method(THREE.TextureLoader.prototype,'load',()=>new THREE.Texture());

test('all doors are four draws, and only those in sight take part',t=>{
 stub(t);const {scene,states,leaves,mesh}=make('paper');
 assert.deepEqual(scene.children.map(o=>o.name),NAMES);assert.equal(leaves.visible,0);for(const n of NAMES){assert.equal(mesh(n).visible,false);assert.equal(mesh(n).instanceMatrix.count,states.length);assert.equal(mesh(n).castShadow,n!=='fusuma-pull'&&n!=='fusuma-paper','behind the paper lies the board, as large as the leaf');assert.ok(mesh(n).receiveShadow);}
 leaves.update({x:0,z:0},Infinity,everywhere);assert.equal(leaves.visible,states.length);
 const near=states.filter(s=>Math.hypot(s.spec.x,s.spec.z)<72&&!s.spec.floor).length;assert.ok(near>0&&near<states.length);
 leaves.update({x:0,z:0},72,(_x,_z,floor)=>floor===0);assert.equal(leaves.visible,near);for(const n of BODY)assert.equal(mesh(n).count,near);
 const at=specs[0],handles=states.filter(s=>Math.hypot(s.spec.x-at.x,s.spec.z-at.z)<16&&!s.spec.floor).length;assert.ok(handles>0&&handles<near/3);leaves.update(at,72,(_x,_z,floor)=>floor===0);assert.equal(mesh('fusuma-pull').count,handles,'handles only where one could reach for them soon');
 leaves.update({x:9999,z:0},72,everywhere);assert.equal(leaves.visible,0);for(const n of NAMES)assert.equal(mesh(n).visible,false);
 leaves.rehearse(()=>{leaves.update({x:9999,z:0},72,everywhere);assert.equal(leaves.visible,states.length,'the rehearsal is not culled');});
 leaves.update({x:9999,z:0},72,everywhere);assert.equal(leaves.visible,0);leaves.dispose();assert.equal(scene.children.length,0);
});

test('every leaf hangs in its frame, slid 3.02 m into the wall when open, in each look',t=>{
 stub(t);
 for(const look of ['paper','gothic','modern'] as const){
  const states=specs.map((spec,i)=>({spec,progress:i%5/4})),{leaves,mesh}=make(look,states);leaves.update({x:0,z:0},Infinity,everywhere);
  const m=new THREE.Matrix4(),at=new THREE.Vector3(),turn=new THREE.Quaternion(),size=new THREE.Vector3(),along=new THREE.Vector3();
  states.forEach(({spec:d,progress},i)=>BODY.forEach(name=>{const leaf=name!=='fusuma-frames',slide=leaf?progress*3.02:0;mesh(name).getMatrixAt(i,m);m.decompose(at,turn,size);along.set(1,0,0).applyQuaternion(turn);
   assert.ok(Math.abs(at.x-d.x-(d.alongX?slide:0))+Math.abs(at.y-(d.floor??0))+Math.abs(at.z-d.z+(d.alongX?0:slide))<1e-4,look+' '+name+' '+i);
   assert.ok(Math.abs(Math.abs(d.alongX?along.x:along.z)-1)<1e-6);assert.ok(Math.abs(size.y-(leaf&&look==='modern'?.86:1))<1e-6);}));
  // The frame keeps the player's 3.04 m of clear width, whatever the look.
  const box=new THREE.Box3().setFromObject(new THREE.Mesh(mesh('fusuma-frames').geometry));assert.ok(Math.abs(box.min.x+2)<1e-6&&Math.abs(box.max.x-2)<1e-6);assert.ok(Math.abs(box.max.y-(look==='modern'?3.41*.86:3.41))<1e-5);
  const paper=mesh('fusuma-paper').material as THREE.MeshStandardMaterial;assert.ok(paper.vertexColors);assert.ok(paper.customProgramCacheKey().includes('instanced-height')||look==='gothic');leaves.dispose();
 }
});

test('nothing is uploaded while nothing changes, and a moving leaf leaves its frame alone',t=>{
 stub(t);const {states,leaves,mesh,versions}=make('paper'),near=states.find(s=>Math.hypot(s.spec.x,s.spec.z)<30&&s.spec.alongX)!,viewer={x:near.spec.x+5,z:near.spec.z},look=()=>leaves.update(viewer,72,everywhere);
 look();const first=versions();for(let i=0;i<100;i++)look();assert.deepEqual(versions(),first);viewer.x+=.01;look();assert.deepEqual(versions(),first,'a step that brings no door into sight');
 const far=states.find(s=>Math.hypot(s.spec.x,s.spec.z)>90)!;
 far.progress=.5;look();assert.deepEqual(versions(),first,'a door out of sight');
 near.progress=.5;look();assert.deepEqual(versions(),[first[0]+1,first[1]+1,first[2]+1,first[3]]);
 const slot=states.filter(s=>Math.hypot(s.spec.x-viewer.x,s.spec.z-viewer.z)<72).indexOf(near),m=new THREE.Matrix4();mesh('fusuma-wood').getMatrixAt(slot,m);assert.ok(Math.abs(m.elements[12]-near.spec.x-1.51)<1e-4);
 // The door that stayed open out of sight is shown open when it comes into view.
 leaves.update(far.spec,1,everywhere);assert.equal(leaves.visible,1);mesh('fusuma-paper').getMatrixAt(0,m);assert.ok(Math.abs(Math.hypot(m.elements[12]-far.spec.x,m.elements[14]-far.spec.z)-1.51)<1e-4);leaves.dispose();
});

test('doors on a slope bring their own height, and rays find a leaf where it is now',t=>{
 stub(t);const spec=specs.find(d=>d.alongX&&!d.floor)!,state={spec,progress:0},{leaves,mesh}=make('modern',[state],(_x,z)=>z*.1+7),m=new THREE.Matrix4();
 leaves.update(spec,10,everywhere);mesh('fusuma-frames').getMatrixAt(0,m);assert.ok(Math.abs(m.elements[13]-(spec.z*.1+7))<1e-4);assert.equal(mesh('fusuma-paper').userData.mountainTerrain,true,'the terrain pass must not lift them again');
 const ray=()=>[-1,-.5,0,.5,1].reduce((n,dx)=>n+new THREE.Raycaster(new THREE.Vector3(spec.x+dx,m.elements[13]+1.21,spec.z+1),new THREE.Vector3(0,0,-1),0,2).intersectObject(mesh('fusuma-paper')).length,0);
 assert.ok(ray()>0);state.progress=1;leaves.update(spec,10,everywhere);assert.equal(ray(),0);leaves.dispose();
});

test('a stage without doors draws nothing',t=>{stub(t);const {leaves}=make('gothic',[]);leaves.update({x:0,z:0},110,everywhere);assert.equal(leaves.visible,0);leaves.dispose();});
