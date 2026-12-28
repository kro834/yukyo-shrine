import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createWorld} from '../app/shrine-world.ts';
import {Enemies} from '../app/shrine-gameplay.ts';
import {MirrorInventory} from '../app/mirror-inventory.ts';
import {DEFAULTS} from '../app/preferences.ts';

/** What a shader is built for: how many lamps of each kind there are, which cast shadows and which project a picture.
 * Any change to this during play rebuilds every material in the building. */
const census=(scene:THREE.Scene)=>{const out:string[]=[];scene.traverseVisible(o=>{if(o instanceof THREE.Light)out.push([o.type,o.castShadow,!!(o as THREE.SpotLight).map].join());});return out.sort().join(' ');};

for(const stage of ['shrine','ultrareal'] as const)test('no lamp joins or leaves the scene during a night: '+stage,t=>{
 Object.assign(globalThis,{innerWidth:1280,innerHeight:720,devicePixelRatio:1});
 const canvas={getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),fillRect(){}})};
 Object.assign(globalThis,{document:{addEventListener(){},removeEventListener(){},createElement:()=>canvas,createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(_v:string){}})}});
 let drawn='';const renderer={setPixelRatio(){},setSize(){},clearDepth(){},shadowMap:{},capabilities:{getMaxAnisotropy:()=>1},dispose(){},render(scene:THREE.Scene){if(scene.fog)drawn=census(scene);}} as unknown as THREE.WebGLRenderer;
 let targets:Parameters<Enemies['addPatrolTargets']>[0]=[];const add=Enemies.prototype.addPatrolTargets;t.mock.method(Enemies.prototype,'addPatrolTargets',function(this:Enemies,p:typeof targets){targets=p;return add.call(this,p);});
 t.mock.method(Enemies.prototype,'update',()=>false);
 // A mirror is always at hand.
 t.mock.method(MirrorInventory.prototype,'collect',function(this:MirrorInventory){this.count=1;return 0;});
 let time=0,w:ReturnType<typeof createWorld>|undefined;
 try{
  w=createWorld(canvas as unknown as HTMLCanvasElement,renderer,17,stage);const world=w;
  for(const quality of ['high','low'] as const){
   world.configure({...DEFAULTS,quality});world.setMode('normal');world.camera.position.set(0,1.68,0);
   const frame=()=>{world.step(.05);world.drainCues();world.render(time+=50);return drawn;},first=frame();assert.ok(first.includes('SpotLight'),first);
   const same=(what:string,frames=3)=>{for(let i=0;i<frames;i++)assert.equal(frame(),first,quality+': '+what);};
   world.flashlight.visible=!world.flashlight.visible;same('torch',12);world.flashlight.visible=!world.flashlight.visible;same('torch again',12);
   for(let i=0;i<200;i++){const p=world.move(i%80<40?1:0,i%80<40?0:1,0,true,.05);world.camera.position.set(p.x,p.y,p.z);same('walking',1);}
   for(const c of world.layout.cells.filter((_,i)=>i%600===0)){world.camera.position.set(c.x*4,1.68,c.z*4);same('at '+c.kind);}
   world.camera.position.set(0,1.68,0);same('home');assert.equal(world.useMirror(),true);same('mirror',12);assert.notEqual(world.burst(),null);same('flash',20);
   if(quality==='low'){assert.equal(world.stopTime(),true);same('time stands still',30);same('time runs again',220);}
  }
  const gold=targets.find(p=>p.id.startsWith('room:gold'));assert.ok(gold);const calm=drawn;world.camera.position.set(gold.position.x,gold.floor+1.68,gold.position.z);
  world.step(.05);world.interact();for(let i=0;i<60;i++){world.step(.05);world.render(time+=50);assert.equal(drawn,calm,'finale');}assert.ok(world.finale,'the finale has begun');
 }finally{w?.dispose();}
});
