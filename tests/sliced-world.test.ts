import test from 'node:test';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import * as THREE from 'three';
import {createWorld,raiseWorld,type ShrineWorld} from '../app/shrine-world.ts';
import {Doors} from '../app/shrine-gameplay.ts';
import {stagedCanvas} from './raised-place.ts';

const SEED=17,STAGE='parallel';
// A world keeps its doors to itself; they are met here when it asks which of them bar the way.
const met=new Set<Doors>(),blockers=Doors.prototype.blockers;Doors.prototype.blockers=function(...a){met.add(this);return blockers.apply(this,a);};
/** Everything a visitor could bump into, pick up, open or look at. */
function inventory(world:ShrineWorld){
 const print=(values:ArrayLike<number>)=>{let h=0;for(let i=0;i<values.length;i++)h=Math.imul(h^Math.round(values[i]*4096),16777619)+i|0;return values.length+':'+h;},things:string[]=[];world.scene.updateMatrixWorld();
 world.scene.traverse(o=>{const shape=o instanceof THREE.Mesh?o.geometry:undefined;things.push([o.type,o.name,o.visible,print(o.matrixWorld.elements),...['position','normal','uv','color'].map(name=>shape?.getAttribute(name)?print(shape.getAttribute(name).array):''),o instanceof THREE.InstancedMesh?print(o.instanceMatrix.array):''].join(' '));});
 const doors=[...met].filter(d=>world.layout.doors.every(spec=>d.states.some(s=>s.spec===spec))).map(d=>d.states.map(s=>({...s.spec,open:s.open,progress:s.progress})));
 return {seed:world.seed,layout:world.layout,obstacles:world.obstacles,doors,start:world.camera.position.toArray(),altar:world.altarPosition,goal:world.goalPosition,lamps:world.lampFixtures,things};
}
/** Where two inventories first part ways, in a few words: a full comparison of two places would fill the memory. */
function difference(a:unknown,b:unknown,at:string):string{
 const [x,y]=[a,b] as Record<string,unknown>[];
 if(a&&b&&typeof a==='object'&&typeof b==='object')for(const k of Object.keys({...x,...y}))if(!isDeepStrictEqual(x[k],y[k]))return difference(x[k],y[k],at+'.'+k);
 return `${at} is ${String(a)} instead of ${String(b)}`;
}

test('a world whose building takes turns with another one is the same place as one built at once',()=>{
 const {canvas,renderer}=stagedCanvas(),whole=createWorld(canvas,renderer,SEED,STAGE),expected=inventory(whole);whole.dispose();met.clear();
 // Whatever a part of the house keeps for itself between two pieces must belong to one house only.
 const other=raiseWorld(canvas,renderer,SEED+1,STAGE),work=raiseWorld(canvas,renderer,SEED,STAGE);let world:ShrineWorld|undefined,turns=0;
 while(!world){other.next();turns++;const step=work.next();if(step.done)world=step.value as ShrineWorld;}
 other.return(undefined as never);const built=inventory(world);
 assert.ok(turns>100,`the page had only ${turns} turns during the build`);assert.equal(expected.doors.length,1);assert.ok(expected.doors[0].length>20&&expected.obstacles.length>1000&&expected.things.length>400);
 for(const part of Object.keys(expected) as (keyof typeof expected)[])if(!isDeepStrictEqual(built[part],expected[part]))assert.fail(difference(built[part],expected[part],part));
 world.dispose();
});
