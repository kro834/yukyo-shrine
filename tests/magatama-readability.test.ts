import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {chooseReadableMagatama,collectMagatama,placeRedMagatama,type Bead} from '../app/magatama.ts';
import {createMagatamaMeshes} from '../app/magatama-mesh.ts';
import {BEAD} from '../app/relics/geometry.ts';
import {createRelics} from '../app/relics/relics.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {RED_AREAS} from '../app/area-rules.ts';
import type {Cell} from '../app/shrine-layout.ts';
import type {Position} from '../app/movement.ts';

void test('readable placement stays randomized within a broad clear approach pool and consumes one draw',()=>{
 const open=[0,20,40,60].map(x=>({x,z:0})),isolated={x:80,z:0},blocked={x:100,z:0};
 const nodes=[...open.flatMap(p=>[p,...[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dz])=>({x:p.x+dx*4,z:p.z+dz*4}))]),isolated,blocked];
 const walls=[{minX:99.8,maxX:100.2,minZ:-.2,maxZ:.2}],candidates=[isolated,blocked,...open];
 const run=(seed:number)=>{const random=seededRandom(seed);return Array.from({length:24},()=>chooseReadableMagatama(candidates,nodes,walls,random));};
 const result=run(52);assert.deepEqual(result,run(52));assert.notDeepEqual(result,run(53));assert.equal(new Set(result.map(p=>p.x)).size,4);
 for(const p of result)assert.ok(open.some(o=>o.x===p.x&&o.z===p.z));
 let draws=0;chooseReadableMagatama(candidates,nodes,walls,()=>{draws++;return .5;});assert.equal(draws,1);
 assert.throws(()=>chooseReadableMagatama([blocked],nodes,walls,()=>0),/No accessible/);
});

void test('walls and player width prevent approaches through blocked doorways from gaining preference',()=>{
 const good=[0,20,40,60].map(x=>({x,z:20})),hidden={x:100,z:20},candidates=[hidden,...good];
 const nodes=candidates.flatMap(p=>[p,{x:p.x-4,z:p.z},{x:p.x+4,z:p.z}]);
 const walls=[{minX:97.9,maxX:98.1,minZ:19.8,maxZ:20.2},{minX:101.9,maxX:102.1,minZ:20.2,maxZ:22}];
 // The second wall misses the center ray by 20 cm, but leaves too little room
 // for the player's 42 cm radius. Both advertised approaches are unusable.
 assert.deepEqual(chooseReadableMagatama(candidates,nodes,walls,()=>0),good[0]);
 const sparse=[hidden,good[0]];assert.deepEqual(chooseReadableMagatama(sparse,nodes,walls,()=>0),hidden,'one good junction must not force a fixed location in a sparse zone');
});

void test('red placements retain one randomized candidate inside every existing red area',()=>{
 const cells:Cell[]=[],nodes:Position[]=[];
 for(const [i,kind] of RED_AREAS.entries())for(let x=0;x<4;x++)for(let z=0;z<3;z++){cells.push({x:i*10+x,z,h:4,kind});nodes.push({x:(i*10+x)*4,z:z*4});}
 const first=placeRedMagatama(cells,nodes,[],seededRandom(32));
 assert.equal(first.length,RED_AREAS.length);assert.deepEqual(first,placeRedMagatama(cells,nodes,[],seededRandom(32)));
 assert.notDeepEqual(first,placeRedMagatama(cells,nodes,[],seededRandom(99)));
 for(const [i,bead] of first.entries()){assert.equal(bead.id,'red-'+RED_AREAS[i]);assert.equal(bead.color,'red');assert.equal(bead.floor,0);assert.ok(cells.some(c=>c.kind===RED_AREAS[i]&&c.x*4===bead.position.x&&c.z*4===bead.position.z));}
});

void test('from afar every bead is drawn larger than it is, and gold is the largest thing that hangs',()=>{
 const scene=new THREE.Scene(),relics=createRelics({stage:'shrine',phone:false,lit(){},offline:true}),camera=new THREE.PerspectiveCamera(70,16/9,.08,180);camera.position.set(0,1.68,0);
 const items=(['blue','red','gold'] as const).map((color,i):Bead=>({id:color,position:{x:i*3-3,z:-12},floor:0,collected:false,color,offered:false,home:{x:i*3-3,z:-12,floor:0}})),visuals=createMagatamaMeshes(scene,items,relics);
 relics.step(1,{camera,sees:()=>true,eyes:1,torch:0,lessMotion:false,height:720});visuals.update();
 const tall=items.map(b=>{const m=scene.getObjectByName('magatama-'+b.id) as THREE.Mesh;return {scale:m.scale.y,height:BEAD[b.color].size*m.scale.y,children:m.children.length};});
 for(const t of tall){assert.ok(t.scale>=2);assert.equal(t.children,0,'one draw');}
 assert.ok(tall[2].height>tall[1].height&&tall[2].height>tall[0].height);assert.ok(tall[0].height>.5&&tall[2].height<.7);
 scene.traverse(o=>assert.ok(!(o instanceof THREE.Light),'readability adds no scene illumination or shadow pass'));
 items[2].collected=true;relics.step(1.1,relics.eye!);assert.equal(scene.getObjectByName('magatama-gold')!.visible,false);
 visuals.dispose();relics.dispose();assert.equal(scene.children.length,0);
});

void test('visual changes keep collection radius and wall blocking intact for red and gold',()=>{
 for(const color of ['red','gold'] as const){
  const bead:Bead={id:color,position:{x:0,z:0},floor:0,collected:false,color,offered:false,home:{x:0,z:0,floor:0}};
  assert.equal(collectMagatama([bead],{x:1.15,z:0},0,[]),0);
  assert.equal(collectMagatama([bead],{x:1,z:0},0,[{minX:.4,maxX:.6,minZ:-2,maxZ:2}]),0);
  assert.equal(collectMagatama([bead],{x:1,z:0},4.8,[]),0);
  assert.equal(collectMagatama([bead],{x:1,z:0},0,[]),1);
 }
});
