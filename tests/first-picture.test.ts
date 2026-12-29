import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildCell} from '../app/house/cells.ts';
import {raiseRails} from '../app/house/gardens.ts';
import {MOON} from '../app/open-sky.ts';
import {createAir} from '../app/view/air.ts';
import {layoutOf,raised,type Piece} from './house-bench.ts';
/** What the curtain uncovers at the start of every night: from (0, 14) m across the water of the first court, under the eaves of the hall. */
const EYE={y:1.68,z:14},EDGE=10,LINTEL=4.2;
/** The lip board of the small roof outside may hang 2 cm lower than the lintel. */
const inTheWay=(p:Piece)=>p.min[1]+p.lift<LINTEL-.1&&p.max[1]+p.lift>1.2&&p.max[2]>EDGE-.4&&p.min[2]<EDGE+.6&&p.max[0]>-1.8&&p.min[0]<1.8;

test('nothing hangs in the way out into the first court below the lintel of the hall',()=>{
 for(const [stage,seed,mobile] of [['shrine',1,false],['shrine',2,true],['error',1,false],['abyss',1,true]] as const){
  const layout=layoutOf(stage,seed),start=layout.grid.get('0,3')!;assert.ok(layout.structures.at(0,2)>=0,'the structure of the court begins at the rail');
  const cell=raised(stage,seed,function*(kit){kit.stand(start.x,start.z);yield buildCell(kit,start);},{mobile}),rails=raised(stage,seed,raiseRails,{mobile});
  for(const p of [...cell.pieces,...rails.pieces])assert.ok(!inTheWay(p),`${stage} ${seed}: ${p.material} from ${p.min[1].toFixed(2)} to ${p.max[1].toFixed(2)} m`);
  assert.ok(rails.pieces.some(p=>Math.abs(p.min[1]-LINTEL)<.01&&p.max[2]>EDGE-.2&&p.min[2]<EDGE+.2&&p.min[0]<1.8&&p.max[0]>-1.8),'the lintel is there');
 }
});
test('the moon stands free under that lintel',()=>{
 // Its disc is 1.2° wide on either side of the middle; the lintel is .07 m thick on either side of the edge.
 const run=EYE.z-EDGE-.07,flat=Math.hypot(MOON.x,MOON.z),top=Math.atan2(MOON.y,flat)+1.2*Math.PI/180;
 assert.ok(EYE.y+Math.tan(top)*run*flat/-MOON.z<LINTEL-.3);assert.ok(Math.abs(MOON.x/MOON.z*run)<1.7,'and beside no post');
});
test('the door that one sees behind the gate is the dark bay between the lit ones',()=>{
 for(const stage of ['shrine','error','abyss'] as const){const {grid}=layoutOf(stage,1);assert.equal(grid.get('0,-3')!.lamp,false,stage);assert.ok(grid.get('-3,-3')!.lamp&&grid.get('3,-3')!.lamp,stage);}
});
test('a night begins under a clear moon, and no cloud comes before it for six and a half minutes',()=>{
 const scene=new THREE.Scene();scene.fog=new THREE.FogExp2('#0a0a12',.02);scene.background=new THREE.Color('#0a0a12');
 const air=createAir({scene,stage:'shrine',camera:new THREE.PerspectiveCamera(),look:{above:'#223044',below:'#101010',ambient:.4,fog:'#0a0a12',density:.02}} as unknown as Parameters<typeof createAir>[0]);
 const moon=scene.children.find(o=>(o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight;
 for(let seconds=0;seconds<=390;seconds+=5){air.step(.016,{area:undefined,share:1,scale:1,seconds,omens:[],skyOpen:true,atOnce:true});assert.ok(moon.intensity>.58,`${seconds} s: ${moon.intensity.toFixed(3)} of .6`);}
 air.dispose();
});
