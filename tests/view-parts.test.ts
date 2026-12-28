import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {linear,nightLook,stageLook} from '../app/stage-look.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {Doors} from '../app/shrine-gameplay.ts';
import {createAir} from '../app/view/air.ts';
import {createHour} from '../app/view/hour.ts';
import {createOutlook} from '../app/view/outlook.ts';
import {createPasses} from '../app/view/passes.ts';
import type {Stage} from '../app/view/stage.ts';
import type {House} from '../app/house/raise.ts';
import type {Lamps} from '../app/view/lamps.ts';
import type {StageId} from '../app/stage-profile.ts';

const stageOf=(stage:StageId)=>{const look=stageLook(stage),scene=new THREE.Scene();scene.fog=new THREE.FogExp2(look.fog,look.density);scene.background=new THREE.Color(look.fog);return {stage,look,scene,camera:new THREE.PerspectiveCamera(70,16/9,.08,180),budget:{mobile:false,tier:0},offline:true,ground:()=>0} as unknown as Stage;};
const documentOf=()=>Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})}});

test('the hour shifts the colour of the lamps in four seconds, and at once when a night begins',()=>{
 const look=stageLook('shrine'),tone=new THREE.Vector3(1,1,1),hour=createHour(look,tone),late=linear(nightLook(look,2,false).lamp),dusk=linear(look.lamp),want=late.map((v,i)=>v/dusk[i]);
 for(let i=0;i<60;i++)hour.step(1/60,{phase:0,finale:false},false);assert.ok(tone.distanceTo(new THREE.Vector3(1,1,1))<1e-9);assert.equal(hour.fill,1);
 hour.step(1/60,{phase:2,finale:false},false);const first=tone.z;assert.ok(first>1&&first<1+(want[2]-1)*.02,'nothing jumps');
 for(let i=0;i<4*60;i++)hour.step(1/60,{phase:2,finale:false},false);assert.ok((tone.z-1)/(want[2]-1)>.6&&(tone.z-1)/(want[2]-1)<.7);
 hour.step(0,{phase:0,finale:false},true);assert.deepEqual(tone.toArray(),[1,1,1]);
});
test('the air takes on the colour of a quarter, thickens with the hour and never grows thin on Low',()=>{
 documentOf();const open=stageOf('outer'),air=createAir(open),fog=open.scene.fog as THREE.FogExp2,now={share:1,scale:1,seconds:0,omens:[],skyOpen:true,atOnce:false};
 air.configure('low');air.step(0,{...now,area:'hall',atOnce:true});assert.equal(fog.density,.027);air.configure('high');
 air.step(0,{...now,area:'hall',atOnce:true});assert.equal(fog.density,open.look.density);const plain=fog.color.clone();assert.ok(plain.equals(new THREE.Color(open.look.fog)));
 for(let i=0;i<300;i++)air.step(1/60,{...now,area:'yokocho',scale:1.4,share:.5});assert.ok(fog.color.r>plain.r&&fog.color.r-plain.r<.05);assert.ok(Math.abs(fog.density-open.look.density*1.4)<open.look.density*.02);
 assert.ok((open.scene.background as THREE.Color).equals(fog.color),'nothing far away stands out against the sky');
 const fill=open.scene.children.find(o=>o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;assert.equal(fill.intensity,open.look.ambient*.5);
});
test('only a place under the open sky pays for a moon',()=>{
 documentOf();for(const stage of ['shrine','ultrareal'] as const){const open=stageOf(stage);createAir(open);const moons=open.scene.children.filter(o=>o instanceof THREE.DirectionalLight).length;assert.equal(moons,stage==='shrine'?1:0,stage);}
});
test('what can be seen is asked once per move, and the sky counts as open upstairs',()=>{
 const open=stageOf('shrine'),layout=createSectorLayout(17),doors=new Doors(layout.doors);let looks=0;
 const house={field:{look(){looks++;},visible:()=>true},staticTiles:[],reach:()=>0,seen:{quality:'high',density:.02},tile:{}} as unknown as House,outlook=createOutlook({open,layout,house,doors}),inside=layout.cells.find(c=>c.kind==='hall')!;
 open.camera.position.set(inside.x*4,1.68,inside.z*4);outlook.look(0);outlook.look(0);assert.equal(looks,1);(open.scene.fog as THREE.FogExp2).density+=.002;outlook.look(0);outlook.look(0);assert.equal(looks,2,'thicker air shows less');assert.equal(outlook.cell,inside);
 assert.ok([...outlook.near()].some(c=>c.kind==='hall'&&c.distance===0));
 open.camera.position.x+=.1;outlook.look(0);assert.equal(looks,3);outlook.look(4.8);assert.ok(outlook.skyOpen);
});
test('a lamp that wants its shadow drawn waits when another pass has the frame',()=>{
 const open=stageOf('shrine'),deferred:string[]=[],shadow={want:null as string|null,defer(){deferred.push(shadow.want!);}},house={field:{sighted:new Set()},staticTiles:[],water:new THREE.Mesh()} as unknown as House;
 const passes=createPasses({open,house,outlook:{near:()=>[],cell:undefined} as never,lamps:{shadow} as unknown as Lamps});passes.configure('high');
 for(let i=0;i<9;i++){shadow.want=i%2?'lamp-moving':null;passes.allot(i*16,0);assert.equal(passes.draw(),false);}assert.deepEqual(deferred,[],'nobody else asks here');
});
