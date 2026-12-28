import test from 'node:test';
import assert from 'node:assert/strict';
import {createSectorLayout} from '../app/sector-layout.ts';
import {Doors,Enemies} from '../app/shrine-gameplay.ts';
import {stairRails,upperDoors,STAIRS} from '../app/annex.ts';
import {SECOND_DECK} from '../app/vertical-layout.ts';
import {placeMagatama,placeRedMagatama} from '../app/magatama.ts';
import {nearbyObstacles} from '../app/spatial.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import {COUNT_WORDS,KANA,OCTANTS,districtAt,districts,octant,searchLine} from '../app/districts.ts';

const stages=Object.keys(STAGES) as StageId[];
void test('25 districts carry 25 different kana and the walk begins in わ',()=>{
 assert.equal(stages.length,9);assert.equal(new Set(KANA).size,25);
 for(const stage of stages)for(const seed of [17,42]){
  const layout=createSectorLayout(seed,stage),list=districts(layout.sectors);
  assert.equal(list.length,25);assert.equal(new Set(list.map(d=>d.kana)).size,25);list.forEach((d,i)=>assert.equal(d.index,i));
  assert.equal(districtAt(list,{x:0,z:14}).kana,'わ');
  for(const s of layout.sectors)for(const [x,z] of [[s.x1,s.z1],[s.x2,s.z2],[s.x1,s.z2]])assert.equal(districtAt(list,{x:x*4,z:z*4}).index,s.row*5+s.col);
  // Bridges between districts, places outside every rectangle and nonsense still belong somewhere.
  for(const p of [{x:38,z:0},{x:-500,z:900},{x:NaN,z:0}])assert.ok(list.includes(districtAt(list,p)));
 }
});
void test('the order of the sectors does not matter',()=>{
 const {sectors}=createSectorLayout(5,'outer');assert.deepEqual(districts([...sectors].reverse()),districts(sectors));
});
void test('blue sleeps in blue districts, red in red ones, gold in the lanes',()=>{
 for(const stage of stages)for(let seed=1;seed<=10;seed++){
  const layout=createSectorLayout(seed,stage),list=districts(layout.sectors),doors=new Doors([...layout.doors,...upperDoors]),walls=[...layout.obstacles,...doors.frames,...stairRails];
  for(const b of placeMagatama(layout.rooms,walls,SECOND_DECK.walls))if(b.floor<1)assert.equal(districtAt(list,b.position).colour,'blue',stage+' '+seed+' '+b.id);
  const free=layout.cells.map(c=>({x:c.x*4,z:c.z*4})).filter(p=>!nearbyObstacles(walls,p.x-.42,p.z-.42,p.x+.42,p.z+.42).some(o=>p.x>o.minX-.42&&p.x<o.maxX+.42&&p.z>o.minZ-.42&&p.z<o.maxZ+.42));
  for(const b of placeRedMagatama(layout.cells,free,walls,seededRandom(seed^0x5231))){const d=districtAt(list,b.position,'red');assert.equal(d.colour,'red');assert.ok(Math.max(Math.abs(b.position.x-d.centre.x),Math.abs(b.position.z-d.centre.z))<=44);}
  const lanes=free.filter(p=>layout.grid.get(p.x/4+','+p.z/4)!.kind==='yokocho');assert.ok(lanes.length);
  // A lane may end one cell inside its neighbour; its bead still belongs to the lane.
  for(const p of lanes){const d=districtAt(list,p,'gold'),here=districtAt(list,p);assert.equal(d.colour,'gold');if(here!==d)assert.ok(Math.max(Math.abs(p.x-d.centre.x),Math.abs(p.z-d.centre.z))<=44,stage+' '+seed);}
 }
});
void test('the kind decides the colour, and a colour asks past the nearest border',()=>{
 const kinds=['hall','passage','stone','yokocho','cave','field','factory','bath','cistern','shop'],list=districts(kinds.map((kind,col)=>({id:kind,row:0,col,x1:col*19,x2:col*19+18,z1:0,z2:18,kind})));
 assert.deepEqual(list.map(d=>d.colour),['blue','blue','blue','gold',...Array(6).fill('red')]);
 const inStone={x:56*4,z:36};assert.equal(districtAt(list,inStone).kind,'stone');assert.equal(districtAt(list,inStone,'gold').kind,'yokocho');assert.equal(districtAt(list,inStone,'red').kind,'cave');
});
void test('octants run clockwise from the north',()=>{
 const o={x:0,z:0};assert.deepEqual([[0,-9],[9,-9],[9,0],[9,9],[0,9],[-9,9],[-9,0],[-9,-9]].map(([x,z])=>OCTANTS[octant(o,{x,z})]),[...OCTANTS]);
 assert.equal(octant(o,{x:NaN,z:1}),0);
});
void test('the search line speaks in one order',()=>{
 const base={elapsed:60,floor:0,kana:'わ',colour:'blue' as const,anyLit:true,reading:null},read=(count:number,lean:number|null,upstairs=false)=>searchLine({...base,reading:{colour:'blue',count,lean,upstairs}});
 assert.equal(searchLine({...base,elapsed:3,anyLit:false}),'青は青い辻の襖の奥、赤は赤い辻、金は横丁');
 assert.equal(searchLine({...base,anyLit:false,floor:4.8}),'消えた辻行灯に火を移せ');
 assert.equal(searchLine({...base,floor:4.8}),'この層に行灯はない。闇で探せ');assert.equal(searchLine({...base,floor:1}),'この層に行灯はない。闇で探せ');
 assert.equal(read(2,1),'わの辻 · 青があと二つ');assert.equal(read(0,1),'次は北東の辻');assert.equal(searchLine({...base,kana:'か'}),'かの辻 · 行灯はまだ暗い');
 assert.equal(read(0,null,true),'わの辻 · 残る青は上の層に');assert.equal(read(0,null),'わの辻 · 青はもう尽きた');
 assert.deepEqual(COUNT_WORDS,['一','二','三','四','五','六']);
});
void test('the lanes are walked by the navigation the lanterns stand on',()=>{
 const layout=createSectorLayout(17,'shrine'),nodes=new Enemies(layout.walked,[...layout.obstacles,...STAIRS]).nodes,list=districts(layout.sectors);
 for(const d of list)assert.ok([...nodes.values()].some(p=>districtAt(list,p)===d));
});
