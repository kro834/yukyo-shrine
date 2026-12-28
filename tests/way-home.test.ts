import test from 'node:test';
import assert from 'node:assert/strict';
import {createSectorLayout} from '../app/sector-layout.ts';
import {Doors,Enemies} from '../app/shrine-gameplay.ts';
import {stairRails,upperDoors,STAIRS} from '../app/annex.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import {FINALE,homeLean,homePrice,homeTree} from '../app/finale-room.ts';
void test('from every cell of every stage the walk ends at the altar',()=>{
 for(const stage of Object.keys(STAGES) as StageId[]){
  const layout=createSectorLayout(17,stage),doors=new Doors([...layout.doors,...upperDoors]),{graph}=new Enemies(layout.cells,[...layout.obstacles,...doors.frames,...stairRails,...STAIRS]);
  const room=layout.rooms.find(r=>!r.bead&&r.x2-r.x1===2&&r.z2-r.z1===2)!,altar=(room.x1+1)+','+(room.z1+1),tree=homeTree(graph,altar,FINALE.turn,homePrice(layout.rooms,layout.structures.placed));
  assert.equal(tree.size,graph.size,stage);assert.equal(tree.get(altar),null);
  for(const start of graph.keys()){let at:string|null=start,n=0;while(at!==altar){const next:string|null=tree.get(at)??null;assert.ok(next&&graph.get(at)!.includes(next));at=next;if(++n>graph.size)assert.fail('a circle');}const lean=homeLean(tree,start);assert.ok(start===altar?lean===null:lean!==null&&lean>=0&&lean<8);}
 }
});
void test('the lean looks a few cells ahead and survives a walled altar',()=>{
 const graph=new Map([['0,0',['1,0']],['1,0',['0,0','1,1']],['1,1',['1,0','1,2']],['1,2',['1,1','1,3']],['1,3',['1,2']]]);
 const tree=homeTree(graph,'1,3');assert.equal(homeLean(tree,'0,0',1),2);assert.equal(homeLean(tree,'0,0'),4);assert.equal(homeLean(tree,'1,2'),4);assert.equal(homeLean(tree,'1,3'),null);assert.equal(homeLean(tree,'9,9'),null);
 assert.equal(homeTree(graph,'1,4').get('1,3'),null);assert.equal(homeTree(new Map(),'0,0').size,0);
});
void test('it looks five cells ahead unless told otherwise',()=>{
 // Four cells east, then north for a long while: from five cells on the bend shows, the far end does not drown the start.
 const cells=['0,0','1,0','2,0','3,0','4,0',...Array.from({length:12},(_,i)=>'4,'+-(i+1))],tree=homeTree(new Map(cells.map((c,i)=>[c,[cells[i-1],cells[i+1]].filter(Boolean)])),cells.at(-1)!);
 assert.equal(homeLean(tree,'0,0'),2);assert.equal(homeLean(tree,'0,0',8),1);assert.equal(homeLean(tree,'0,0',16),0);
});
