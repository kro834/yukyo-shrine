import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {WebGLLights} from 'three/src/renderers/webgl/WebGLLights.js';
import {WebGLPrograms} from 'three/src/renderers/webgl/WebGLPrograms.js';
import {Torch} from '../app/torch.ts';
import {FixtureShadow} from '../app/fixture-shadow.ts';
import type {LightFixture} from '../app/fixture-lighting.ts';

const QUALITIES=['low','medium','high','ultra'] as const,LIMIT=8192;
const lightsOf=(scene:THREE.Scene)=>{const found:THREE.Light[]=[];scene.traverseVisible(o=>{if(o instanceof THREE.Light)found.push(o);});return found;};
/** Asks three itself: the state of the lights it counts, and the shader a plain wall needs under them. */
function shaderOf(scene:THREE.Scene,shadows:boolean){
 const renderer={getRenderTarget:()=>null,state:{buffers:{depth:{getReversed:()=>false}}},shadowMap:{enabled:shadows,type:THREE.PCFShadowMap},outputColorSpace:THREE.SRGBColorSpace,toneMapping:THREE.AgXToneMapping};
 const lights=new WebGLLights({has:()=>false} as never),programs=new WebGLPrograms(renderer as never,{get:()=>null} as never,{has:()=>false} as never,{precision:'highp',logarithmicDepthBuffer:false} as never,{} as never,{numPlanes:0,numIntersection:0} as never),wall=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());
 return ()=>{const all=lightsOf(scene);scene.updateMatrixWorld();lights.setup(all);return lights.state.version+': '+programs.getProgramCacheKey(programs.getParameters(wall.material,lights.state,all.filter(l=>l.castShadow),scene,wall,[]));};
}
/** The renderer's shadow pass as far as a light can tell; returns the lights whose map was drawn. */
const shadowPass=(scene:THREE.Scene)=>lightsOf(scene).filter((l):l is THREE.SpotLight=>{
 if(!(l instanceof THREE.SpotLight)||!l.castShadow)return false;const s=l.shadow;if(!s.autoUpdate&&!s.needsUpdate)return false;s.map??=new THREE.WebGLRenderTarget(s.mapSize.x,s.mapSize.y);s.needsUpdate=false;return true;
});
const eye=(yaw=0,pitch=0)=>{const c=new THREE.PerspectiveCamera(70,16/9,.08,180);c.rotation.order='YXZ';c.rotation.set(pitch,yaw,0);c.position.set(0,1.68,0);return c;};
const gazeOf=(c:THREE.Camera)=>new THREE.Vector3(0,0,-1).applyQuaternion(c.quaternion);
/** Where a light hangs and where it points, as three hands both to the shader: only what is part of the scene ever moves there. */
const shines=(l:THREE.SpotLight)=>{l.parent!.updateMatrixWorld();const from=new THREE.Vector3().setFromMatrixPosition(l.matrixWorld),to=new THREE.Vector3().setFromMatrixPosition(l.target.matrixWorld);return {from,to,way:to.clone().sub(from).normalize()};};
const trail=(t:Torch,c:THREE.Camera)=>shines(t.beam).to.sub(c.position).angleTo(gazeOf(c));

test('switching the flashlight or changing the lamp that casts shadows never makes three build a shader, at any quality and from the first frame',()=>{
 const keys=new Set<string>(),lantern:LightFixture={id:1,position:{x:1,y:2.7,z:0},floor:0,color:'#9fc3ff',shadowPosition:{x:1,y:2.48,z:-3}},slot={current:lantern,target:lantern,gain:1};
 for(const quality of QUALITIES)for(const first of [true,false]){
  const scene=new THREE.Scene(),torch=new Torch(scene),fixture=new FixtureShadow(scene),camera=eye(),shader=shaderOf(scene,quality!=='low');scene.add(new THREE.HemisphereLight(),new THREE.DirectionalLight());
  torch.visible=first;torch.configure(quality,LIMIT);fixture.configure(quality,false);const before=shader();keys.add(before);let time=0,bright=0,dark=0,owned=0;
  for(const on of [first,!first,first,!first])for(let i=0;i<40;i++){
   torch.visible=on;camera.rotation.y+=.02;torch.update(camera,1/60);fixture.update(on?[slot]:[],camera.position,1/60,time+=1000/60,false);
   shadowPass(scene);assert.equal(shader(),before,`${quality} ${on} ${i}`);if(torch.beam.intensity>100)bright++;if(!torch.beam.intensity)dark++;
   for(const l of lightsOf(scene))if(l instanceof THREE.SpotLight&&l.castShadow)assert.ok(l.shadow.map,'no frame may be drawn with a shadow map missing');
   if(fixture.light.intensity){const {from,way}=shines(fixture.light);assert.deepEqual(from.toArray(),[1,2.48,-3]);assert.ok(way.y<-.999,'straight down, not at the middle of the world');assert.equal(fixture.light.color.getHexString(),'9fc3ff');owned++;}
  }
  assert.ok(bright>40&&dark>40);assert.equal(owned>30,fixture.light.visible);torch.dispose();fixture.dispose();
 }
 assert.ok(keys.size>1);
});

test('the shadow of the flashlight is drawn in every lit frame and costs nothing in the dark but one frame to get ready',()=>{
 const scene=new THREE.Scene(),torch=new Torch(scene),camera=eye(),run=(frames:number)=>{let drawn=0;for(let i=0;i<frames;i++){camera.rotation.y+=.03;camera.position.x+=.05;torch.update(camera,1/60);drawn+=shadowPass(scene).length;}return drawn;};
 torch.visible=false;torch.configure('high',LIMIT);assert.equal(run(60),1);
 torch.visible=true;assert.equal(run(60),60);
 torch.visible=false;assert.ok(run(12)<12);assert.equal(run(60),0);
 torch.rehearse();assert.equal(run(60),1);
 torch.configure('ultra',LIMIT);assert.equal(run(60),1);assert.equal(torch.beam.shadow.map!.width,torch.beam.shadow.mapSize.x);
 torch.configure('low',LIMIT);assert.equal(run(60),0);torch.visible=true;assert.equal(run(60),0,'the lowest quality has no shadows');assert.ok(torch.beam.intensity>100);torch.dispose();
});

test('a change of quality frees the old shadow map once, keeps one of the right size, as soft as before, and never asks for more than the card can hold',()=>{
 const scene=new THREE.Scene(),torch=new Torch(scene),camera=eye(),alive=new Set<THREE.RenderTarget>(),freed:THREE.RenderTarget[]=[];
 const frame=()=>{torch.update(camera,1/60);shadowPass(scene);const map=torch.beam.shadow.map;if(map&&!alive.has(map)){alive.add(map);map.addEventListener('dispose',()=>{alive.delete(map);freed.push(map);});}assert.equal(alive.size,map?1:0);return map;};
 let sizes='';const softness=new Set<number>();for(const quality of ['medium','high','ultra'] as const){torch.configure(quality,LIMIT);const map=frame()!;sizes+=map.width+' ';softness.add(torch.beam.shadow.radius/map.width);torch.configure(quality,LIMIT);assert.equal(frame(),map);}
 assert.equal(sizes,'1024 2048 4096 ');assert.equal(freed.length,2);
 torch.configure('ultra',2048);assert.equal(frame()!.width,2048);softness.add(torch.beam.shadow.radius/2048);assert.equal(softness.size,1,'the edge of the shadow is as wide on a fine map as on a coarse one');torch.configure('low',LIMIT);assert.equal(frame(),null);torch.configure('high',LIMIT);assert.equal(frame()!.width,2048);
 let optics=0;torch.beam.map!.addEventListener('dispose',()=>optics++);torch.dispose();assert.equal(alive.size,0);assert.equal(new Set(freed).size,freed.length);assert.equal(optics,1);
});

test('the beam trails a glance for a moment, along the same path at every frame rate, and lands where the visitor looks',()=>{
 const after=(seconds:number,rate:number)=>{const torch=new Torch(new THREE.Scene()),camera=eye();torch.update(camera,1/rate);camera.rotation.set(.01,.03,0);const turn=gazeOf(camera).angleTo(gazeOf(eye()));for(let i=0;i<Math.round(seconds*rate);i++)torch.update(camera,1/rate);torch.dispose();return trail(torch,camera)/turn;};
 for(const rate of [30,60,120]){assert.ok(after(1/30,rate)>.5,'not glued to the eye');assert.ok(after(.1,rate)<.5&&after(.1,rate)>.1);assert.ok(after(.5,rate)<.02);assert.ok(Math.abs(after(.1,rate)-after(.1,240))<1e-4);}
 for(const [yaw,pitch] of [[0,0],[2,.9],[-2.6,-1.1],[1,-.4]]){
  const torch=new Torch(new THREE.Scene()),camera=eye(yaw,pitch);for(let i=0;i<60;i++){camera.position.addScaledVector(gazeOf(camera),.05);torch.update(camera,1/60);}
  camera.updateMatrixWorld();const {from:position,way}=shines(torch.beam);assert.ok(position.distanceTo(camera.position)<.35&&position.y<camera.position.y-.1,'held in the hand, below the eye');
  for(const far of [2,5,12,30]){const hit=position.clone().addScaledVector(way,far).project(camera);assert.ok(Math.hypot(hit.x,hit.y)<.18,`${far} m: ${hit.x},${hit.y}`);}
  assert.ok(new THREE.Vector3().copy(position).applyMatrix4(camera.matrixWorldInverse).x>0,'in the right hand');torch.dispose();
 }
});

test('after a jump to another place the beam is there at once, after an about-turn nearly so, but not on a long walk, and without sway it never leaves the gaze',()=>{
 const torch=new Torch(new THREE.Scene()),camera=eye();for(let i=0;i<30;i++)torch.update(camera,1/60);
 camera.position.x+=40;camera.rotation.y+=.6;torch.update(camera,1/60);assert.ok(trail(torch,camera)<.01);
 camera.rotation.y+=2.4;torch.update(camera,1/60);assert.ok(trail(torch,camera)<.05,'an about-turn takes the beam along');
 camera.rotation.y+=.4;torch.update(camera,1/60);assert.ok(trail(torch,camera)>.03&&trail(torch,camera)<.05,'a quick turn leaves the beam a little behind, never far');
 for(let i=0;i<150;i++){camera.position.z-=.05;camera.rotation.y+=.02;torch.update(camera,1/60);if(i>30)assert.ok(trail(torch,camera)>.015,'still trailing after '+i*.05+' m');}
 const hand=()=>torch.beam.position.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert()),moved=(sway:number)=>{const spots=Array.from({length:24},(_,i)=>{torch.update(camera,1/60,{sway,stride:i*.4});return hand();});return Math.max(...spots.map(p=>p.distanceTo(spots[0])));};
 camera.rotation.x=0;const walk=moved(1);assert.ok(walk>.005&&walk<.05,'the hand sways with each step: '+walk);assert.ok(moved(0)<1e-9);camera.rotation.y+=.3;torch.update(camera,1/60,{sway:0,stride:2});assert.ok(trail(torch,camera)<1e-6);torch.dispose();
});

test('the flashlight comes on and goes out within a blink, smoothly, and is completely dark when off',()=>{
 for(const rate of [10,30,60,240]){
  const torch=new Torch(new THREE.Scene()),camera=eye();torch.update(camera,1/rate);const full=torch.beam.intensity;assert.ok(full>50);
  for(const on of [false,true,false]){torch.visible=on;let last=torch.beam.intensity;for(let i=0;i<rate*.3;i++){torch.update(camera,1/rate);const now=torch.beam.intensity;assert.ok(on?now>=last&&now<=full:now<=last&&now>=0);if(rate===240)assert.ok(Math.abs(now-last)<full*.2);last=now;}assert.equal(last,on?full:0);}
  const held=torch.beam.intensity;torch.visible=true;torch.update(camera,0);assert.equal(torch.beam.intensity,held,'a paused clock changes nothing');torch.dispose();
 }
});
