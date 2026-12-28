import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {raiseEnemies,type EnemyBodies} from '../app/enemy-figures.ts';
import type {Design} from '../app/figures/figure.ts';
import type {Enemies,Enemy} from '../app/shrine-gameplay.ts';

(globalThis as unknown as Record<string,unknown>).document={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(_:string){}})};
const built:string[]=[];
/** A post: one bone, one box, two variants that differ in height. */
const post=(name:string):Design=>({variants:2,build(s,variant){built.push(name+variant);s.bone('hips',null,[0,.1,0]);s.limb([[0,.02,0],[0,1.5-variant*.2,0]],[.1,.1],{around:6,stuff:{color:'#302822',rough:.9},bind:'hips'});},pose(f){f.rig.bone('hips').rotation.y=.1*f.open;f.rig.solve();}});
const designs=new Map<string,Design>(),design=(kind:string)=>{let d=designs.get(kind);if(!d)designs.set(kind,d=post(kind));return d;};
const enemy=(id:number,kind:string,x=0,z=5):Enemy=>({id,kind,position:{x,z},home:{x,z},homeFloor:0,facing:0,floor:0,destinationFloor:0,lastSeenFloor:0,brain:{mode:'patrol',lastSeen:null,lostFor:0,stunRemaining:0},alert:0,suspect:null,investigate:null,searchTime:0,hunting:0,dormant:false,traitTime:0,riftWindup:0,route:[],visits:new Map(),wakeIn:0} as unknown as Enemy);
const raise=(actors:Enemy[],finish:(m:THREE.MeshStandardMaterial)=>void=()=>{})=>{
 const scene=new THREE.Scene(),enemies={actors} as unknown as Enemies,steps=raiseEnemies(scene,enemies,{design,finish,detail:.5,later:['hatred','wrath']});let n=0,r=steps.next();while(!r.done){n++;r=steps.next();}
 return {scene,enemies,bodies:r.value as EnemyBodies,steps:n,root:(kind:string,nth=0)=>scene.children.filter(o=>o.name==='horror-'+kind)[nth]};
};

test('every hunter has a body, the two of the finale are complete and hidden before they enter, and each shape is a step of its own',()=>{
 built.length=0;const w=raise([enemy(0,'normal'),enemy(1,'listener'),enemy(2,'normal'),enemy(3,'normal')]);
 assert.equal(w.steps,6);assert.equal(w.scene.children.length,6);assert.ok(w.scene.children.every(o=>!o.visible));
 assert.deepEqual(built.sort(),['hatred0','listener0','normal0','normal1','wrath0'],'the third of a kind shares the shape of the first');
 const sizes=[0,1,2].map(i=>w.root('normal',i).scale.x);assert.equal(new Set(sizes).size,3,'nobody is a twin');assert.ok(sizes.every(s=>s<=1));
 w.bodies.update(16);assert.equal(w.root('hatred').visible,false);
 w.enemies.actors=[enemy(12,'hatred',2,3)];w.bodies.update(32);assert.equal(w.scene.children.length,6,'nothing is built when the finale begins');
 assert.equal(w.root('hatred').visible,true);assert.deepEqual([w.root('hatred').position.x,w.root('hatred').position.z],[2,3]);assert.equal(w.root('normal').visible,false);w.bodies.dispose();
});
test('a wall hides a distant body, a near one stays for its shadow, and the mirror shows everybody in reach',()=>{
 const w=raise([enemy(0,'normal',0,10),enemy(1,'listener',0,40),enemy(2,'watcher',0,200)]),seen=()=>['normal','listener','watcher'].map(k=>w.root(k).visible),wall=()=>false,at={x:0,z:0};
 w.bodies.update(16,at,125,false);assert.deepEqual(seen(),[true,true,false]);w.bodies.update(32,at,125,false,wall);assert.deepEqual(seen(),[true,false,false]);
 w.bodies.update(48,at,125,true,wall);assert.deepEqual(seen(),[true,true,false]);assert.ok(w.root('listener').getObjectByName('echo')!.visible);
 w.bodies.update(64,at,125,false,wall);assert.equal(w.root('normal').getObjectByName('echo')!.visible,false);w.bodies.dispose();
});
test('the gallery has no bodies, and a pass without actors gives back exactly those that were there',()=>{
 const w=raise([enemy(0,'normal',0,10),enemy(1,'listener',0,300)]);w.bodies.update(16,{x:0,z:0});
 let during:boolean[]=[];w.bodies.withoutActors(()=>{during=w.scene.children.map(o=>o.visible);});assert.ok(during.every(v=>!v));assert.equal(w.root('normal').visible,true);assert.equal(w.root('listener').visible,false);
 assert.throws(()=>w.bodies.withoutActors(()=>{throw new Error('lost context');}));assert.equal(w.root('normal').visible,true);
 w.bodies.setEnabled(false);w.bodies.update(32,{x:0,z:0});assert.ok(w.scene.children.every(o=>!o.visible));w.bodies.setEnabled(true);w.bodies.update(48,{x:0,z:0});assert.equal(w.root('normal').visible,true);w.bodies.dispose();
});
test('a pursuer of the finale is seen from its last four seconds on, and its own pose says how much of it is there',()=>{
 const told:number[]=[],arriving:Design={...post('normal'),variants:1,pose(f){told.push(f.arrive);f.presence=1-f.arrive/4;f.ember=9;f.shed=f.arrive/2;f.rig.solve();}};designs.set('arriving',arriving);
 const w=raise([enemy(0,'arriving',0,10)]),e=w.enemies.actors[0] as Enemy&{wakeIn:number},value=(name:string)=>{const m=(w.root('arriving').getObjectByName('figure') as THREE.SkinnedMesh).material as THREE.MeshStandardMaterial,s={uniforms:{} as Record<string,{value:number}>,vertexShader:'',fragmentShader:THREE.ShaderLib.standard.fragmentShader};m.onBeforeCompile(s as never,null as never);return s.uniforms[name].value;};
 e.wakeIn=20;w.bodies.update(16,{x:0,z:0});assert.equal(w.root('arriving').visible,false);assert.equal(told.length,0);
 e.wakeIn=1;w.bodies.update(32,{x:0,z:0});assert.equal(w.root('arriving').visible,true);assert.equal(told.at(-1),1);assert.equal(value('figurePresence'),.75);assert.equal(value('figureShed'),.5);assert.equal(value('figureEmber'),.35,'a glow, never a light');
 e.wakeIn=0;w.bodies.update(48,{x:0,z:0});assert.equal(value('figurePresence'),1);assert.equal(value('figureShed'),0);w.bodies.dispose();
});
test('a pursuer knows when it pushes against the ring round the altar',()=>{
 let ring=0;const pushing:Design={...post('normal'),variants:1,pose(f){ring=f.ring;f.rig.solve();}};designs.set('pushing',pushing);const w=raise([enemy(0,'pushing',0,3)]),e=w.enemies.actors[0];
 const run=(from:number)=>{for(let i=1;i<=60;i++)w.bodies.update(from+i*16,{x:0,z:0});return ring;};assert.equal(run(0),0);
 (w.enemies as {ring:unknown}).ring={center:{x:0,z:0},radius:4,scale:.5};assert.ok(run(1000)>.95);e.position.z=9;assert.ok(run(2000)<.05);w.bodies.dispose();
});
test('the rehearsal stands everybody before the camera and leaves nobody behind',()=>{
 const w=raise([enemy(0,'normal',0,300),enemy(1,'listener',0,300)]),camera=new THREE.PerspectiveCamera(70,1.7,.1,100);camera.position.set(40,1.7,-20);camera.rotation.y=1;camera.updateMatrixWorld(true);camera.updateProjectionMatrix();
 const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));let count=0;
 w.bodies.rehearse(camera,()=>{w.bodies.update(16);for(const o of w.scene.children){assert.ok(o.visible&&frustum.containsPoint(o.position.clone().add(new THREE.Vector3(0,1,0))),o.name);count++;}});
 assert.equal(count,4);assert.ok(w.scene.children.every(o=>!o.visible));w.bodies.dispose();
});
test('all bodies share one program, none of them counts as a lamp, and nothing is left after the end',()=>{
 const lit:THREE.Material[]=[],w=raise([enemy(0,'normal'),enemy(1,'listener')],m=>{if(!lit.includes(m))lit.push(m);});w.bodies.setQuality('high');
 const mats=w.scene.children.map(o=>(o.getObjectByName('figure') as THREE.SkinnedMesh).material as THREE.MeshStandardMaterial);
 assert.equal(new Set(mats).size,4);assert.equal(new Set(mats.map(m=>m.customProgramCacheKey())).size,1);assert.equal(lit.length,4);assert.ok(mats.every(m=>(m.userData.surface as {lampGain:number}).lampGain===0&&m.normalMap&&m.roughnessMap));
 let gone=0;for(const m of mats)m.addEventListener('dispose',()=>gone++);const shapes=new Set(w.scene.children.map(o=>(o.getObjectByName('figure') as THREE.SkinnedMesh).geometry));let freed=0;for(const g of shapes)g.addEventListener('dispose',()=>freed++);
 w.bodies.dispose();assert.equal(gone,4);assert.ok(freed>=shapes.size);assert.equal(w.scene.children.length,0);
});
