import test from 'node:test';
import assert from 'node:assert/strict';
import {stairRails,upperDoors,STAIRS} from '../app/annex.ts';
import {FINALE,START,centre,chooseAltar,homePrice,homeTree} from '../app/finale-room.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {Doors,Enemies} from '../app/shrine-gameplay.ts';

const STAGES=['shrine','abyss','outer','mountain'] as const,cell=(k:string)=>k.split(',').map(Number) as [number,number];
/** The way from one cell to the end of a tree: how long, how many corners, and which rooms it leads through. */
function way(tree:ReadonlyMap<string,string|null>,from:string,limit:number){
 const path=[from];let turns=0,last='';for(let k=from;;){const next=tree.get(k);if(!next)break;const [x,z]=cell(k),[u,v]=cell(next),d=(u-x)+','+(v-z);if(last&&last!==d)turns++;last=d;path.push(k=next);assert.ok(path.length<=limit,'a circle');}
 return {path,turns};
}

test('the way home leads through no stranger\'s room, has fewer corners, and is hardly longer than the shortest',()=>{
 for(const stage of STAGES){
  const l=createSectorLayout(17,stage),doors=new Doors([...l.doors,...upperDoors]),{graph}=new Enemies(l.cells,[...l.obstacles,...doors.frames,...stairRails,...STAIRS]),own=l.rooms.find(r=>!r.bead)!,altar=centre(own);
  const roomAt=new Map(l.rooms.flatMap(r=>{const list:[string,typeof r][]=[];for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++)list.push([x+','+z,r]);return list;}));
  const price=homePrice(l.rooms,l.structures.placed),home=homeTree(graph,altar,FINALE.turn,price),short=homeTree(graph,altar,0);assert.equal(home.size,graph.size,stage);
  let ways=0,foreign=0,far=0,least=0,turns=0,before=0;
  for(const k of graph.keys()){if(roomAt.has(k))continue;const a=way(home,k,graph.size),b=way(short,k,graph.size);ways++;far+=a.path.length;least+=b.path.length;turns+=a.turns;before+=b.turns;if(a.path.some(c=>roomAt.has(c)&&roomAt.get(c)!==own))foreign++;}
  assert.ok(foreign/ways<.01,`${stage}: ${foreign} of ${ways}`);assert.ok(far/least<1.15,`${stage}: ${far/least}`);assert.ok(turns/far<before/least*1.05,`${stage}: ${turns/far} against ${before/least}`);
 }
});

test('low and flooded places cost more than a corridor and less than a room',()=>{
 const l=createSectorLayout(2,'abyss'),price=homePrice(l.rooms,l.structures.placed),r=l.rooms[0];assert.equal(price(centre(r)),FINALE.room);assert.equal(price('63,63'),1);
 const crawl=homePrice([],[{plan:{zones:[{kind:'low',value:1,rects:[[-1,-1,1,1]]},{kind:'hush',value:1,rects:[[7,-1,9,1]]}]},box:(o:unknown)=>o} as never]);assert.equal(crawl('0,0'),FINALE.slow);assert.equal(crawl('1,0'),1);assert.equal(crawl('2,0'),1,'a quiet floor is walked like any other');
 // Two ways of the same length: the one on foot is taken.
 const ring=['0,0','1,0','2,0','2,1','2,2','1,2','0,2','0,1'],graph=new Map(ring.map((c,i)=>[c,[ring[(i+7)%8],ring[(i+1)%8]]]));
 assert.deepEqual(way(homeTree(graph,'2,2',0,k=>k==='2,1'?5:1),'0,0',9).path,['0,0','0,1','0,2','1,2','2,2']);assert.deepEqual(way(homeTree(graph,'2,2',0,k=>k==='0,1'?5:1),'0,0',9).path,['0,0','1,0','2,0','2,1','2,2']);
});

test('a longer way with few corners is taken before a short one like a staircase',()=>{
 const steps=['0,0','1,0','1,1','2,1','2,2','3,2','3,3'],round=['0,0','-1,0','-1,1','-1,2','-1,3','-1,4','0,4','1,4','2,4','3,4','3,3'],graph=new Map<string,string[]>();
 for(const line of [steps,round])line.forEach((c,i)=>graph.set(c,[...graph.get(c)??[],...[line[i-1],line[i+1]].filter(Boolean)]));
 // Six cells and five corners against ten cells and three.
 assert.deepEqual(way(homeTree(graph,'3,3'),'0,0',20).path,round);assert.deepEqual(way(homeTree(graph,'3,3',0),'0,0',20).path,steps);
});

test('the altar stands a fair walk away, and the same number always chooses the same room',()=>{
 for(const stage of STAGES){const l=createSectorLayout(17,stage);if(!l.plan.grid.has(START))continue;
  const rooms=l.rooms.filter(r=>!r.bead),pick=(roll:number)=>chooseAltar(l.plan,rooms,l.doors,roll,START,l.joined);
  for(const roll of [0,.4,.99]){const a=pick(roll);assert.ok(a.cells>=FINALE.near-a.slack&&a.cells<=FINALE.far+a.slack,`${stage} ${a.cells}`);assert.equal(a.path[0],START);assert.equal(a.path.at(-1),centre(a.room));assert.equal(a.path.length,a.cells+1);assert.equal(pick(roll).room,a.room);}
 }
});
