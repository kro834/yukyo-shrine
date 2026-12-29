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
import {leftOut,type Stage} from '../app/view/stage.ts';
import {floorMirrorUniforms} from '../app/floor-mirror.ts';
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
/** The passes of a place with a mirror, on a card that only counts what is asked of it. */
const passesOf=(stage:StageId)=>{
 const open=stageOf(stage),deferred:string[]=[],drawn:string[]=[],shadow={want:null as string|null,defer(){deferred.push(shadow.want!);shadow.want=null;}};
 const renderer={autoClear:true,getDrawingBufferSize:(v:THREE.Vector2)=>v.set(1600,900),setRenderTarget(){},render(){drawn.push('mirror');}};
 Object.assign(open,{offline:false,renderer,floorUniforms:floorMirrorUniforms()});
 const house={field:{sighted:new Set()},staticTiles:[],water:new THREE.Mesh(),shrubs:{meshes:[]}} as unknown as House;
 return {open,deferred,drawn,shadow,passes:createPasses({open,house,outlook:{near:()=>[{kind:'yokocho',distance:3}],cell:undefined} as never,lamps:{shadow} as unknown as Lamps})};
};
test('a lamp that wants its shadow drawn waits when the floor has the frame, and the other way round',()=>{
 const {open,passes,shadow,deferred,drawn}=passesOf('shrine');passes.configure('high');passes.resize();let looks=0;
 for(let i=0;i<40;i++){
  shadow.want='lamp-moving';drawn.length=0;passes.allot(i*16,0);const mirror=passes.draw(),lamp=shadow.want!==null;
  assert.equal(drawn.length,mirror?1:0);assert.notEqual(mirror,lamp,'exactly one of them looks');if(mirror)looks++;
 }
 assert.equal(looks,20,'they take turns');assert.equal(deferred.length,20);
 // On a stair no floor is a plane.
 shadow.want=null;passes.allot(999,2.4);assert.equal(passes.draw(),false);assert.equal(open.floorUniforms.floorPlane.value.y,0,'and what it saw last is gone');passes.dispose();
});
test('a report about load can leave out one part at a time',()=>{
 const before=Object.getOwnPropertyDescriptor(globalThis,'location'),at=(search:string)=>Object.defineProperty(globalThis,'location',{value:{search},configurable:true,writable:true});
 try{
  const layout=createSectorLayout(17),doors=new Doors(layout.doors),house={field:{look(){},visible:()=>true},staticTiles:[],reach:()=>0,seen:{}} as unknown as House;
  const sight=()=>createOutlook({open:stageOf('shrine'),layout,house,doors}).sight,mirrors=()=>{const p=passesOf('shrine');p.passes.configure('ultra');p.passes.allot(0,0);return p.passes.draw();};
  at('');assert.ok(sight());assert.equal(mirrors(),true);
  at('?cull=off');assert.equal(sight(),null);assert.equal(mirrors(),true);
  at('?mirror=off&glow=off&air=on');assert.ok(sight());assert.equal(mirrors(),false);assert.deepEqual((['cull','mirror','air','glow'] as const).map(leftOut),[false,true,false,true]);
 }finally{if(before)Object.defineProperty(globalThis,'location',before);else delete (globalThis as {location?:unknown}).location;}
});
