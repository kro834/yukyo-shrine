import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {bodyHeight,raiseEnemies,treadHeight,type EnemyBodies,type EnemyLook} from '../app/enemy-figures.ts';
import type {Being,Design,Figure} from '../app/figures/figure.ts';
import type {Enemies,Enemy} from '../app/shrine-gameplay.ts';
import {buildHorrorArea,NEW_HORROR_AREAS} from '../app/horror-areas.ts';
import {OUTER_MEMORY_AREAS} from '../app/outer-areas.ts';
import {ORCHESTRA_ROOMS} from '../app/orchestra-rooms.ts';
import {ERROR_ROOMS} from '../app/error-stage.ts';
import {roomMats} from '../app/room-mats.ts';
import type {Room} from '../app/shrine-layout.ts';

(globalThis as unknown as Record<string,unknown>).document={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(_:string){}})};
const built:string[]=[];
/** A post: one bone, one box, two variants that differ in height. */
const post=(name:string):Design=>({variants:2,build(s,variant){built.push(name+variant);s.bone('hips',null,[0,.1,0]);s.limb([[0,.02,0],[0,1.5-variant*.2,0]],[.1,.1],{around:6,stuff:{color:'#302822',rough:.9},bind:'hips'});},pose(f){f.rig.bone('hips').rotation.y=.1*f.open;f.rig.solve();}});
const designs=new Map<string,Design>(),design=(kind:string)=>{let d=designs.get(kind);if(!d)designs.set(kind,d=post(kind));return d;};
const enemy=(id:number,kind:string,x=0,z=5):Enemy=>({id,kind,position:{x,z},home:{x,z},homeFloor:0,facing:0,floor:0,destinationFloor:0,lastSeenFloor:0,brain:{mode:'patrol',lastSeen:null,lostFor:0,stunRemaining:0},alert:0,suspect:null,investigate:null,searchTime:0,hunting:0,dormant:false,traitTime:0,riftWindup:0,route:[],visits:new Map(),wakeIn:0} as unknown as Enemy);
const raise=(actors:Enemy[],finish:(m:THREE.MeshStandardMaterial)=>void=()=>{},more:Partial<EnemyLook>={})=>{
 const scene=new THREE.Scene(),enemies={actors} as unknown as Enemies,steps=raiseEnemies(scene,enemies,{design,finish,detail:1,later:['hatred','wrath'],...more});let n=0,r=steps.next();while(!r.done){n++;r=steps.next();}
 const figures=()=>scene.children.filter(o=>o.name.startsWith('horror-'));
 return {scene,figures,shade:scene.getObjectByName('enemy-shade') as THREE.InstancedMesh,enemies,bodies:r.value as EnemyBodies,steps:n,root:(kind:string,nth=0)=>scene.children.filter(o=>o.name==='horror-'+kind)[nth]};
};

test('every hunter has a body, the two of the finale are complete and hidden before they enter, and modelling pauses at least once for each',()=>{
 built.length=0;const w=raise([enemy(0,'normal'),enemy(1,'listener'),enemy(2,'normal'),enemy(3,'normal')]);
 assert.ok(w.steps>=6);assert.equal(w.figures().length,6);assert.ok(w.scene.children.every(o=>!o.visible));
 assert.deepEqual(built.sort(),['hatred0','listener0','normal0','normal1','wrath0'],'the third of a kind shares the shape of the first');
 const sizes=[0,1,2].map(i=>w.root('normal',i).scale.x);assert.equal(new Set(sizes).size,3,'nobody is a twin');assert.ok(sizes.every(s=>s<=1));
 w.bodies.update(16);assert.equal(w.root('hatred').visible,false);
 w.enemies.actors=[enemy(12,'hatred',2,3)];w.bodies.update(32);assert.equal(w.figures().length,6,'nothing is built when the finale begins');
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
 w.bodies.rehearse(camera,()=>{w.bodies.update(16);for(const o of w.figures()){assert.ok(o.visible&&frustum.containsPoint(o.position.clone().add(new THREE.Vector3(0,1,0))),o.name);count++;}});
 assert.equal(count,4);assert.ok(w.scene.children.every(o=>!o.visible));w.bodies.dispose();
});
test('all bodies share one program, none of them counts as a lamp, and nothing is left after the end',()=>{
 const lit:THREE.Material[]=[],w=raise([enemy(0,'normal'),enemy(1,'listener')],m=>{if(!lit.includes(m))lit.push(m);});w.bodies.setQuality('high');
 const mats=w.figures().map(o=>(o.getObjectByName('figure') as THREE.SkinnedMesh).material as THREE.MeshStandardMaterial);
 assert.equal(new Set(mats).size,4);assert.equal(new Set(mats.map(m=>m.customProgramCacheKey())).size,1);assert.equal(lit.length,4);assert.ok(mats.every(m=>(m.userData.surface as {lampGain:number}).lampGain===0&&m.normalMap&&m.roughnessMap));
 let gone=0;for(const m of mats)m.addEventListener('dispose',()=>gone++);const shapes=new Set(w.figures().map(o=>(o.getObjectByName('figure') as THREE.SkinnedMesh).geometry));let freed=0;for(const g of shapes)g.addEventListener('dispose',()=>freed++);
 w.bodies.dispose();assert.equal(gone,4);assert.ok(freed>=shapes.size);assert.equal(w.scene.children.length,0);
});
test('soles find the floor the picture shows: slopes, steps and upper storeys, while the rules keep their flat floor',()=>{
 let feet:readonly {wx:number;wz:number;gy:number;load:number}[]=[],root=0;const walker:Design={...post('normal'),variants:1,pose(f){feet=f.stride.feet as unknown as typeof feet;root=(f.e as Being).floor;f.rig.solve();}};designs.set('walker',walker);
 const slope=(x:number,z:number,floor=0)=>floor<4.4?-1.5+z*.1:0,w=raise([enemy(0,'walker',0,5)],()=>{},{ground:slope}),e=w.enemies.actors[0];let t=1000;
 const step=(v:number)=>{e.position.z+=v/60;w.bodies.update(t+=1000/60);};
 for(let i=0;i<120;i++){step(3);assert.equal(e.floor,0,'the rules never see a height');assert.ok(Math.abs(w.root('walker').position.y-slope(0,e.position.z,0))<1e-9);for(const f of feet)if(f.load>.99)assert.ok(Math.abs(f.gy-slope(f.wx,f.wz,0))<.03,`${f.gy} at ${f.wz}`);}
 assert.equal(w.root('walker').userData.lift,0,'nobody lifts it a second time');
 // A real stair of 24 steps from the ground to the first deck: the body goes up a ramp, each foot stands on a step.
 e.position.x=52;e.position.z=5;e.floor=0;step(0);let steps=0,last=-1;
 for(let i=0;i<460;i++){const z=e.position.z+3/60;e.floor=4.8*Math.min(1,Math.max(0,(z-6)/20));step(3);const up=root-(e.floor<4.4?slope(52,e.position.z,e.floor):0);assert.ok(up>=e.floor-1e-9&&up<=e.floor+.101);
  for(const f of feet)if(f.load>.99){const on=f.gy-(f.gy<4.8&&e.floor<4.4?slope(f.wx,f.wz,e.floor):0);if(f.wz>6.5&&f.wz<21&&e.floor<4.3){const tread=on/.2;assert.ok(Math.abs(tread-Math.round(tread))<.15||f.gy>4,`${on}`);if(Math.round(tread)!==last){last=Math.round(tread);steps++;}}}}
 assert.ok(steps>8);assert.ok(Math.abs(treadHeight(52,6.1,0)-.2)<1e-9);assert.ok(Math.abs(treadHeight(52,16.01,2.4)-2.6)<1e-9);assert.equal(treadHeight(0,16,2.4),2.4);assert.ok(Math.abs(bodyHeight(52,16,2.4)-2.5)<1e-9);assert.equal(bodyHeight(52,6,0),0);w.bodies.dispose();
});
test('a leap follows the curve of the ride, and whoever is far away and hidden is moved by a slower clock',()=>{
 const w=raise([enemy(0,'normal',0,0),enemy(1,'listener',0,60)],()=>{},{ground:(x,z)=>z<4?3:0}),flights=new Map([[0,{from:{x:0,z:3},to:{x:0,z:9},wait:.4,seconds:1,clock:0}]]);(w.enemies as unknown as {flights:unknown}).flights=flights;
 const f=flights.get(0)!,e=w.enemies.actors[0],y:number[]=[];let t=1000;for(let i=0;i<=90;i++){f.clock=i/60;const k=Math.min(1,Math.max(0,(f.clock-f.wait)/f.seconds));e.position.z=3+6*k;w.bodies.update(t+=1000/60,{x:0,z:0});y.push(w.root('normal').position.y);}
 assert.equal(y[0],3);assert.ok(Math.abs(y.at(-1)!)<.01);assert.ok(Math.max(...y.map((v,i)=>i?Math.abs(v-y[i-1]):0))<.25,'no jump between two pictures');
 let moves=0;const far=w.enemies.actors[1],at=far.position;far.position=new Proxy(at,{get(o,k){if(k==='x')moves++;return Reflect.get(o,k);}});
 const count=(sees:()=>boolean)=>{moves=0;for(let i=0;i<60;i++)w.bodies.update(t+=1000/60,{x:0,z:0},125,false,sees);return moves;};assert.ok(count(()=>false)<count(()=>true)*.55);w.bodies.dispose();
});
test('a low lintel bends everybody but those that crawl anyway, gently in and gently out',()=>{
 let low=1;const w=raise([enemy(0,'normal'),enemy(1,'mire')],()=>{},{low:()=>low}),told=new Map<string,number>(),bodies=w.bodies.shown();
 for(const f of bodies){const own=f.animate.bind(f);f.animate=((...a:Parameters<typeof own>)=>{told.set(f.root.name,a[4]??0);own(...a);}) as typeof f.animate;}
 low=0;w.bodies.update(16);assert.equal(told.get('horror-normal'),0);low=1;w.bodies.update(33);const first=told.get('horror-normal')!;assert.ok(first>.05&&first<.3);for(let i=0;i<60;i++)w.bodies.update(50+i*16);assert.ok(told.get('horror-normal')!>.99);assert.equal(told.get('horror-mire'),0);
 low=0;for(let i=0;i<90;i++)w.bodies.update(1100+i*16);assert.equal(told.get('horror-normal'),0);w.bodies.dispose();
});
test('two houses in one page may dress the same kind differently, and the same house again models nobody twice',()=>{
 const other=post('hatred'),own=raise([enemy(0,'normal')]),shape=(w:typeof own)=>(w.root('hatred').getObjectByName('figure') as THREE.SkinnedMesh).geometry,first=shape(own);own.bodies.dispose();built.length=0;
 const second=raise([enemy(0,'normal')],()=>{},{design:kind=>kind==='hatred'?other:design(kind)});assert.notEqual(shape(second),first);assert.deepEqual(built,['hatred0']);second.bodies.dispose();
 const third=raise([enemy(0,'normal')]);assert.equal(shape(third),first);assert.deepEqual(built,['hatred0']);third.bodies.dispose();
});
/** Two legs that swing with the steps, with or without anything on their bones. */
const legs=(shown:boolean):Design=>({variants:1,build(s){s.bone('hips',null,[0,.9,0]);for(const [k,x] of [['L',.1],['R',-.1]] as const){s.bone('thigh'+k,'hips',[x,.88,0]);s.bone('shin'+k,'thigh'+k,[x,.48,.02]);s.bone('foot'+k,'shin'+k,[x,.08,0]);if(shown)s.limb([[x,.02,0],[x,.4,0]],[.05,.05],{around:6,stuff:{color:'#302822',rough:.9},bind:'foot'+k});}s.limb([[0,.9,0],[0,1.5,0]],[.1,.1],{around:6,stuff:{color:'#302822',rough:.9},bind:'hips'});},
 joints(r){for(const k of ['L','R'])r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,1]);},pose(f){f.rig.solve();f.stride.feet.forEach((p,i)=>f.rig.reach(i?'legL':'legR',new THREE.Vector3(p.x,.08+p.y,p.z),new THREE.Vector3(0,0,1)));}});
test('every body in sight darkens the floor under itself and under each loaded foot, on slopes along the slope, in one call',()=>{
 designs.set('legs',legs(true));designs.set('skirt',legs(false));const slope=(x:number,z:number)=>z*.2,w=raise([enemy(0,'legs',0,5),enemy(1,'listener',0,90)],()=>{},{ground:slope}),m=new THREE.Matrix4(),v=new THREE.Vector3(),wall=()=>false;w.bodies.update(16,{x:0,z:0},125,false,wall);
 assert.equal(w.shade.count,3,'nobody behind the wall');assert.equal(w.shade.castShadow,false);
 for(let i=0;i<3;i++){w.shade.getMatrixAt(i,m);for(const p of [[0,0],[.9,0],[0,.9],[-.6,-.6]]){v.set(p[0],0,p[1]).applyMatrix4(m);assert.ok(Math.abs(v.y-slope(v.x,v.z)-.012)<.002,`${v.y-slope(v.x,v.z)}`);}}
 w.bodies.withoutActors(()=>assert.equal(w.shade.visible,false));assert.equal(w.shade.visible,true);w.bodies.setEnabled(false);assert.equal(w.shade.visible,false);w.bodies.dispose();
 // The small ones lie where the feet are drawn, which is not always where the steps were planned; legs that only move a skirt have none.
 const flat=raise([enemy(0,'legs',0,5)]),e=flat.enemies.actors[0],foot=new THREE.Vector3();let t=1000,seen=0;for(let i=0;i<90;i++){e.position.z+=3/60;flat.bodies.update(t+=1000/60);flat.scene.updateMatrixWorld(true);
  for(let k=1;k<flat.shade.count;k++){flat.shade.getMatrixAt(k,m);const near=['footL','footR'].map(n=>flat.root('legs').getObjectByName(n)!.getWorldPosition(foot).setY(0).distanceTo(v.setFromMatrixPosition(m).setY(0)));assert.ok(Math.min(...near)<1e-6);seen++;}}
 assert.ok(seen>90);flat.bodies.dispose();const skirt=raise([enemy(0,'skirt',0,5)]);skirt.bodies.update(16);assert.equal(skirt.shade.count,1);skirt.bodies.dispose();
});
test('the beam of the torch is the only light that is held back for beings, and never twice',()=>{
 const w=raise([enemy(0,'normal')]),material=(w.figures()[0].getObjectByName('figure') as THREE.SkinnedMesh).material as THREE.MeshStandardMaterial,lib=THREE.ShaderLib.standard;
 const shader={uniforms:THREE.UniformsUtils.clone(lib.uniforms),vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader};material.onBeforeCompile(shader as never,null as never);
 assert.equal(shader.fragmentShader.split('spotLight.position,spotLight.position').length,2);assert.match(shader.fragmentShader,/shyPeak/);assert.ok(shader.fragmentShader.includes('#include <opaque_fragment>'));w.bodies.dispose();
});
const themed=(themeId?:string,id='expansion-58'):Room=>({id,themeId,x1:0,x2:2,z1:0,z2:2,style:'store',h:3.9});
test('the thickness of a room floor is the one its builder lays, in every themed room',()=>{
 for(const {id} of [...NEW_HORROR_AREAS,...OUTER_MEMORY_AREAS,...ORCHESTRA_ROOMS,...ERROR_ROOMS]){
  let top=0;const idle=()=>{},b=new Proxy({box:(_x:number,y:number,_z:number,w:number,h:number,d:number)=>{if(w>10&&d>10&&y<.1)top=Math.max(top,y+h/2);}} as Record<string,unknown>,{get:(o,k)=>o[k as string]??idle});
  buildHorrorArea(themed(id),b as never,true);assert.ok(Math.abs(roomMats([themed(id)],'shrine')!(4,4)-top)<1e-9,`${id}: ${top}`);
 }
 assert.equal(roomMats([themed()],'ultrareal'),undefined);const plain=roomMats([themed(undefined,'expansion-04'),{...themed('error-noh'),x1:5,x2:7}],'error')!;assert.equal(plain(4,4),.024);assert.equal(plain(24,4),.042);assert.equal(plain(14,4),0);assert.equal(plain(-1.9,4),0);
});
test('on a mat feet, body and shade stand on top of it, and nobody hops over its edge',()=>{
 let feet:readonly {wz:number;gy:number;load:number}[]=[];const walker:Design={...post('normal'),variants:1,pose(f){feet=f.stride.feet as unknown as typeof feet;f.rig.solve();}};designs.set('walker',walker);
 const mats=(_x:number,z:number)=>z>6&&z<12?.042:0,w=raise([enemy(0,'walker',0,4)],()=>{},{mats}),e=w.enemies.actors[0],y:number[]=[],m=new THREE.Matrix4();let t=1000,on=0;
 for(let i=0;i<240;i++){e.position.z+=3/60;w.bodies.update(t+=1000/60);y.push(w.root('walker').position.y);assert.equal(e.floor,0);for(const f of feet)if(f.load>.99){assert.ok(Math.abs(f.gy-mats(0,f.wz))<1e-9);if(f.gy)on++;}w.shade.getMatrixAt(0,m);assert.ok(m.elements[13]>mats(0,e.position.z),'the shade is above the mat, not under it');}
 assert.ok(on>30);assert.ok(Math.max(...y)>.041);assert.ok(Math.abs(y.at(-1)!)<1e-3);assert.ok(Math.max(...y.map((v,i)=>i?Math.abs(v-y[i-1]):0))<.01);
 e.position.z=8;e.floor=4.8;w.bodies.update(t+16);assert.equal(w.root('walker').position.y>4.79&&w.root('walker').position.y<4.85,true);w.bodies.dispose();
});
