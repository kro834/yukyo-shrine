import test from 'node:test';
import assert from 'node:assert/strict';
import {DataUtils} from 'three';
import {withYards} from '../app/house/yards.ts';
import {LampField,type FieldLamp} from '../app/lamp-field.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {createLampSight,openAloft} from '../app/world-sight.ts';
import {Sightlines} from '../app/sightlines.ts';
import {SECOND_DECK,THIRD_DECK} from '../app/vertical-layout.ts';
import type {StageId} from '../app/stage-profile.ts';
const STAGES:readonly StageId[]=['shrine','abyss','outer','orchestra','circus','error','parallel','mountain','ultrareal'];

/** Seeds whose worlds hold the places where the light once ended at a ruler: the shafts of 深淵, 栄螺堂, 大座敷, the opera. */
const SEEDS:Record<string,number>={shrine:2,abyss:1,outer:17};
const TEXELS=4,LEVELS=[4.62,9.42] as const;
const field=(stage:StageId,seed:number)=>{
 const layout=createSectorLayout(seed,stage),doors=layout.doors.map(spec=>({spec,progress:0})),sight=createLampSight(stage,layout,doors);
 // More lamps than any house has, so that hardly a place stays without one; they hang at different heights.
 const lamps=layout.walked.filter(c=>(c.x+3*c.z)%4===0).map((c):FieldLamp=>({x:c.x*4+.7,y:2.5+(c.x&1)*.9,z:c.z*4-.6,floor:0,color:[1,.8,.5],power:7}));
 return {layout,sight,lamps,map:new LampField(sight,lamps,doors,TEXELS,0,undefined,layout.ground)};
};
/** What a wall that looks at +x, +z and a ceiling receive at a height over the ground, by the sums of the shader. */
const read=(f:LampField,layer:number,q:number,y:number)=>{
 const p=(layer*f.width*f.height+q)*4,half=(i:number)=>DataUtils.fromHalfFloat(f.light[i]),s=half(p+3);if(!(s>0))return 0;
 const x=half(p)/s,z=half(p+1)/s,h=half(p+2)/s-(y-layer*4.8);return s/(x*x+z*z+h*h+.24**2);
};

test('nine stages: a wall is lit alike on both sides of the border between two storeys of the lamp map, and nothing is lit up there that is dark below',()=>{
 for(const stage of STAGES){
  const {layout,sight,map}=field(stage,SEEDS[stage]??17),area=sight.columns*sight.rows;
  const ends=(x:number,z:number)=>{const c=layout.grid.get(x+','+z);return !c||c.section==='structure'||c.sky?Infinity:c.h;};
  let places=0,lit=0,worst=0;
  for(const [k,y] of LEVELS.entries())for(let c=0;c<area;c++){
   const x=c%sight.columns+sight.minX,z=Math.floor(c/sight.columns)+sight.minZ,key=x+','+z;
   if(ends(x,z)<y+.4||SECOND_DECK.grid.has(key)||k&&THIRD_DECK.grid.has(key)||x>=12&&x<=23&&z>=0&&z<=8)continue;places++;
   for(let j=0;j<TEXELS;j++)for(let i=0;i<TEXELS;i++){
    const q=(Math.floor(c/sight.columns)*TEXELS+j)*map.width+c%sight.columns*TEXELS+i,low=read(map,k,q,y),up=read(map,k+1,q,y);
    if(low<=1e-4){assert.ok(up<1e-3,`${stage}: ${x},${z} is dark below ${y} m and lit above it`);continue;}
    lit++;worst=Math.max(worst,Math.abs(low-up)/low);
   }
  }
  assert.ok(places>300&&lit>1000,`${stage}: ${places} places, ${lit} lit`);assert.ok(worst<1/3,`${stage}: ${(worst*100).toFixed(1)} % between the two sides of the border`);
 }
});

test('gardens under a lid, yards round towers and the towers themselves are open aloft; a low room and whatever lies under a deck are not',()=>{
 for(const [stage,seed] of [['abyss',1],['orchestra',2],['ultrareal',1],['shrine',2]] as const){
  const layout=withYards(createSectorLayout(seed,stage)),open=new Set(openAloft(stage,layout)[0].map(c=>c.x+','+c.z)),deck=(x:number,z:number)=>SECOND_DECK.grid.has(x+','+z);
  let gardens=0,towers=0,low=0;
  for(const g of layout.plan.gardens)for(const [x,z] of g.cells)if(!deck(x,z)){assert.ok(open.has(x+','+z),`${stage}: garden ${x},${z}`);gardens++;}
  for(const s of layout.structures.placed)for(const c of s.cells)if(!deck(c.x,c.z)){assert.ok(open.has(c.x+','+c.z),`${stage}: ${s.kind} ${c.x},${c.z}`);towers++;}
  for(const c of layout.cells)if(deck(c.x,c.z)||!c.sky&&c.h<4.3&&['hall','passage','stone','bath'].includes(c.kind)){assert.ok(!open.has(c.x+','+c.z),`${stage}: ${c.kind} ${c.x},${c.z} of ${c.h} m`);low++;}
  assert.ok(gardens>100&&towers>30&&low>300,`${stage}: ${gardens} ${towers} ${low}`);
 }
});

test('no lamp reaches a storey of its own through floor or wall: what a deck shows of the ground comes up by its stairs',()=>{
 const {sight,lamps}=field('abyss',1);let decks=0;
 for(const l of lamps.filter((_,i)=>i%5===0)){sight.look(l.x+.01,l.z+.01,0,13);sight.each((at,layer)=>{if(layer)assert.equal(sight.hangs(at),false);if(layer)decks++;});}
 assert.ok(decks>0,'at least one lamp stands beside a stair');
});

test('a door that opens changes the light above the lintel together with the light below it',()=>{
 const layout=createSectorLayout(2,'shrine'),doors=layout.doors.map(spec=>({spec,progress:0})),sight=createLampSight('shrine',layout,doors),area=sight.columns*sight.rows;
 const beside=doors.findIndex(({spec:d})=>[-2,2].some(o=>{const x=Math.round((d.x+(d.alongX?0:o))/4),z=Math.round((d.z+(d.alongX?o:0))/4);return sight.hangs(area+(z-sight.minZ)*sight.columns+x-sight.minX);})),{spec}=doors[beside];
 const lamps:FieldLamp[]=[-2.6,2.6].map(o=>({x:spec.x+(spec.alongX?0:o),y:2.7,z:spec.z+(spec.alongX?o:0),floor:0,color:[1,1,1],power:7})),map=new LampField(sight,[lamps[0],{...lamps[1],power:2}],doors,TEXELS,0,undefined,layout.ground);
 const states=doors.map((_,i)=>({progress:i===beside?1:0}));for(let t=0;t<60;t++)map.follow(states,spec,1/30);
 let same=0;for(let c=0;c<area;c++)if(sight.hangs(area+c))for(let q=0;q<TEXELS**2;q++){const at=(Math.floor(c/sight.columns)*TEXELS+(q>>2))*map.width+c%sight.columns*TEXELS+(q&3),low=read(map,0,at,4.62),up=read(map,1,at,4.62);assert.ok(Math.abs(low-up)<=low*.02+1e-3);if(low>.01)same++;}
 assert.ok(same>20,same+' lit texels above the door');assert.ok(map.dirty.some(r=>r.layer===1),'the upper half is sent to the card as well');
});

test('a lamp on a tower lights its deck on all sides, whatever walls stand at the foot of the tower',()=>{
 const layout=createSectorLayout(1,'shrine'),sight=createLampSight('shrine',layout,[]),tower=layout.structures.placed.find(p=>p.kind==='shoro')!,mid=tower.cells[tower.cells.length>>1];
 const lamp:FieldLamp={x:mid.x*4,y:6.6,z:mid.z*4,floor:4.8,color:[1,1,1],power:6},map=new LampField(sight,[lamp],[],TEXELS,0,undefined,layout.ground);
 for(const c of tower.cells){const q=((c.z-sight.minZ)*TEXELS+1)*map.width+(c.x-sight.minX)*TEXELS+1;assert.ok(read(map,1,q,5.4)>.02,`${c.x},${c.z}`);}
});

test('a lamp on a tower is as strong on its deck as it burns, with and without a lamp on the ground below it',()=>{
 const layout=createSectorLayout(1,'shrine'),sight=createLampSight('shrine',layout,[]),tower=layout.structures.placed.find(p=>p.kind==='shoro')!,mid=tower.cells[tower.cells.length>>1];
 const high:FieldLamp={x:mid.x*4,y:6.6,z:mid.z*4,floor:4.8,lift:layout.ground(mid.x*4,mid.z*4),color:[1,1,1],power:6},low:FieldLamp={...high,y:2.6,floor:0,power:7},build=(lamps:FieldLamp[])=>new LampField(sight,lamps,[],TEXELS,0,undefined,layout.ground);
 const alone=build([high]),both=build([high,low]),ground=build([low]),q=((mid.z-sight.minZ)*TEXELS+1)*alone.width+(mid.x-sight.minX)*TEXELS+1,chest=4.8+1.1;
 const texel=(v:number)=>alone.minX+(v+.5)*4/TEXELS,dx=texel(q%alone.width)-high.x,dz=alone.minZ+(Math.floor(q/alone.width)+.5)*4/TEXELS-high.z,flat=dx*dx+dz*dz,due=6*(1-(flat/169)**2)**2/(flat+(high.y-chest)**2+.24**2);
 const near=(got:number,want:number,what:string)=>assert.ok(Math.abs(got/want-1)<.05,`${what}: ${got.toFixed(2)} instead of ${want.toFixed(2)}`);
 near(read(alone,1,q,chest),due,'alone');near(read(both,1,q,chest),due+read(ground,1,q,chest),'with the lamp below');near(read(both,0,q,1.1),read(ground,0,q,1.1),'on the ground');
});

/** The light above 4.62 m of a lamp in the middle of one structure, over its own floor. */
const aloft=(stage:StageId,seed:number)=>{
 const layout=createSectorLayout(seed,stage),sight=createLampSight(stage,layout,[]);
 return {layout,sight,towers:layout.structures.placed.map(tower=>{const m=tower.cells[tower.cells.length>>1],x=m.x*4+.3,z=m.z*4+.2;return {tower,map:new LampField(sight,[{x,y:6.6,z,floor:4.8,lift:layout.ground(x,z),color:[1,1,1],power:7}],[],2,0,undefined,layout.ground)};})};
};
const lightIn=(map:LampField,sight:Sightlines,x:number,z:number)=>{let lit=0;for(let n=0;n<4;n++)if(read(map,1,((z-sight.minZ)*2+(n>>1))*map.width+(x-sight.minX)*2+(n&1),5.9)>.002)lit++;return lit/4;};

test('a lamp on a stage or a mill in the open lights no hall, room or gallery next door through its walls',()=>{
 const {layout,sight,towers}=aloft('outer',1);let halls=0;
 for(const {tower,map} of towers)if(tower.kind!=='sazae'&&tower.kind!=='grand')for(const c of layout.cells)if(c.section!=='structure'&&!c.sky&&c.h>4.7&&!SECOND_DECK.grid.has(c.x+','+c.z)&&Math.abs(c.x-tower.cells[0].x)<9&&Math.abs(c.z-tower.cells[0].z)<9){halls++;assert.equal(lightIn(map,sight,c.x,c.z),0,`${tower.kind} into ${c.section} ${c.x},${c.z}`);}
 assert.ok(halls>10,halls+' halls near by');
});

test('the roof one walks on is lit under a lid of rock as under the sky: the house below does not cut its lamp',()=>{
 for(const [stage,seed] of [['abyss',1],['orchestra',1]] as const){
  const {sight,towers}=aloft(stage,seed),{tower,map}=towers.find(t=>t.tower.kind==='yane')!;
  const share=tower.cells.reduce((n,c)=>n+lightIn(map,sight,c.x,c.z),0)/tower.cells.length;assert.ok(share>.7,`${stage}: ${(share*100).toFixed(0)} % of the roof`);
 }
});

test('a lamp under the ceiling of a hall shines out through a door that opens, as in a new map with that door open',()=>{
 const cells=[0,1,2,3].map(x=>({x,z:0})),walls=[...cells.flatMap(c=>[-2,2].map(z=>({x:c.x*4,z,alongX:true}))),{x:-2,z:0,alongX:false},{x:14,z:0,alongX:false}],build=(progress:number)=>{
  const doors=[{spec:{x:6,z:0,alongX:false},progress}];return new LampField(new Sightlines([{cells,walls,doors,enclosed:false},{cells:[],walls:[],enclosed:false}],[{from:0,to:1,cells:cells.slice(0,2),loft:true}]),[{x:2.5,y:5.4,z:.3,floor:4.8,color:[1,1,1],power:7}],doors,TEXELS);};
 const map=build(0),fresh=build(1);assert.equal(map.levelAt(8,0,0),0);for(let t=0;t<60;t++)map.follow([{progress:1}],{x:6,z:0},1/30);
 assert.ok(map.levelAt(8,0,0)>.02);for(const x of [1,5,8,11])assert.ok(Math.abs(map.levelAt(x,0,0)-fresh.levelAt(x,0,0))<1e-4,'at '+x);
});
