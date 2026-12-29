import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Torch,flashAt,torchPower} from '../app/torch.ts';
import {beamProfile,createFlashlightOptics} from '../app/flashlight-optics.ts';
import {inFlashCone} from '../app/flash-cone.ts';
import {lampFieldUniforms} from '../app/lamp-field-finish.ts';

const rig=()=>{const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();camera.position.set(0,1.68,0);return {scene,camera,torch:new Torch(scene)};};
const lag=(t:Torch,c:THREE.Camera)=>{const way=t.beam.target.position.clone().sub(c.position).normalize(),view=new THREE.Vector3(0,0,-1).applyQuaternion(c.quaternion);return THREE.MathUtils.radToDeg(way.angleTo(view));};

test('close to a wall the lamp gives way',()=>{
 assert.equal(torchPower(.3),16);assert.equal(torchPower(0),16);assert.ok(Math.abs(torchPower(2.6)-125)<1,'paper two steps away');assert.equal(torchPower(5.2),330);assert.equal(torchPower(30),330);assert.equal(torchPower(NaN),330);
 let last=0;for(let d=0;d<5;d+=.01){const p=torchPower(d);assert.ok(p>=last-1e-9);last=p;}
 const {camera,torch}=rig();torch.update(camera,.016,{free:20});assert.equal(torch.beam.intensity,330);torch.update(camera,.016,{free:.3});assert.ok(torch.beam.intensity>100,'the hold takes a moment');for(let i=0;i<120;i++)torch.update(camera,.016,{free:.3});assert.ok(Math.abs(torch.beam.intensity-16)<.1);
 torch.update(camera,.016,{free:.3,dim:.6});assert.ok(torch.beam.intensity>14,'it sinks, it does not jump');for(let i=0;i<60;i++)torch.update(camera,.016,{free:.3,dim:.6});assert.ok(Math.abs(torch.beam.intensity-9.6)<.1);torch.update(camera,NaN,{free:NaN,dim:NaN,sway:NaN,stride:NaN});assert.ok(Number.isFinite(torch.beam.intensity)&&Number.isFinite(torch.beam.position.x));torch.dispose();
});

test('the burst is a flash of the lamp over the very cone that stuns',()=>{
 const first=flashAt(0,false);assert.equal(first.candela,900);assert.ok(first.exposure>1.5&&first.exposure<=2**.6);
 const at=(a:number)=>({x:Math.sin(a)*10,z:-Math.cos(a)*10});assert.ok(inFlashCone({x:0,z:0},at(first.angle-.001),0));assert.ok(!inFlashCone({x:0,z:0},at(first.angle+.001),0));
 for(let t=0;t<1;t+=.01)assert.ok(flashAt(t,true).candela<=330*1.35&&flashAt(t,true).exposure===1);
 assert.equal(flashAt(.081,false).exposure,1);const late=flashAt(.5,false);assert.ok(late.candela<340&&Math.abs(late.angle-.72)<.01);assert.deepEqual(flashAt(.6,false),{candela:330,angle:.72,exposure:1});assert.equal(flashAt(NaN,false).candela,330);
 const {camera,torch}=rig();torch.visible=false;torch.configure('high',4096);torch.update(camera,.016);torch.update(camera,.016);assert.equal(torch.beam.intensity,0);assert.equal(torch.beam.shadow.needsUpdate,false);
 torch.flash(false);assert.equal(torch.flashing,true);torch.update(camera,.016);assert.equal(torch.beam.intensity,900);assert.equal(torch.beam.shadow.needsUpdate,true);assert.ok(Math.abs(torch.beam.angle-Math.PI/3)<1e-9);
 for(let i=0;i<60;i++)torch.update(camera,.016);assert.equal(torch.beam.intensity,0);assert.equal(torch.flashing,false);assert.ok(Math.abs(torch.beam.angle-.72)<1e-9);
 for(let i=0;i<120;i++)torch.update(camera,.016,{free:1});const near=torchPower(1);torch.flash(true);torch.update(camera,.016,{free:1});assert.ok(torch.beam.intensity<=near*1.36,'soft on a near wall as well');torch.dispose();
});

test('the hand lags a little, more with the walking body, never without sway',()=>{
 for(const [o,limit] of [[{sway:0},0],[{still:true,sway:1},0],[{},2.5],[{sway:1},6]] as const){
  const {camera,torch}=rig();torch.update(camera,.016,o);let worst=0;for(let i=0;i<60;i++){camera.rotation.y+=.09;camera.updateMatrixWorld();torch.update(camera,.016,o);worst=Math.max(worst,lag(torch,camera));}
  assert.ok(worst<=limit+.05,`${worst} > ${limit}`);if(limit)assert.ok(worst>limit*.5);torch.dispose();
 }
 const {camera,torch}=rig(),place=(o:object)=>{torch.update(camera,.016,o);return torch.beam.position.clone();};assert.ok(place({stride:1}).distanceTo(place({stride:2}))<1e-9);assert.ok(place({sway:1,stride:1}).distanceTo(place({sway:1,stride:2}))>.001);torch.dispose();
});

test('the lit wall gives light back, and only while something is lit',()=>{
 const {camera,torch}=rig(),u=lampFieldUniforms();torch.bind(u);torch.update(camera,.016,{free:4,lift:6});
 assert.ok(u.torchSpotColor.value.g>1&&u.torchSpotColor.value.g<6);const s=u.torchSpot.value;assert.ok(Math.abs(s.x)<1e-6&&Math.abs(s.y-7.68)<1e-6&&Math.abs(s.z+3.75)<1e-6);assert.ok(s.w>1);
 for(let i=0;i<60;i++)torch.update(camera,.016,{free:36});assert.equal(u.torchSpotColor.value.g,0,'nothing in reach');torch.visible=false;for(let i=0;i<60;i++)torch.update(camera,.016,{free:4});assert.equal(u.torchSpotColor.value.g,0);
 torch.visible=true;for(let i=0;i<60;i++)torch.update(camera,.016);assert.equal(u.torchSpotColor.value.g,0,'an unknown distance lights nothing');torch.dispose();
});

test('the reflector has a core, a broken ring and a spill',()=>{
 const at=(r:number)=>beamProfile(r,0);assert.ok(at(0)>.8&&at(0)<=.92);assert.ok(at(.43)>at(.30)&&at(.43)>at(.60));assert.ok(at(1)<.1);
 const ring=Array.from({length:36},(_,i)=>beamProfile(.43*Math.cos(i/18*Math.PI),.43*Math.sin(i/18*Math.PI)));assert.ok(Math.max(...ring)-Math.min(...ring)>.02);
 const t=createFlashlightOptics();assert.equal(t.image.width,256);assert.equal(t.colorSpace,THREE.NoColorSpace);t.dispose();
});
