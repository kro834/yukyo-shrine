import test from 'node:test';
import assert from 'node:assert/strict';
import {createSectorLayout} from '../app/sector-layout.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import {RED_AREAS} from '../app/area-rules.ts';
import {stairRails,upperDoors,upperPartitions} from '../app/annex.ts';
import {SECOND_DECK,THIRD_DECK} from '../app/vertical-layout.ts';
import {HALF,Ink,MapMemory,NOTICED,SPAN,STEPS,buildPlan,cellAt,cellIndex,districtCells,openings,sameMarks,signposts,walkGraph,type MapMark,type MapPlan,type MapSource} from '../app/ink-map.ts';
import {CELL_PX,ICONS,MAP_SKIN,allCells,carriedView,inkTransform,northOf,paintCells,paintMarks,readSkin,bands,wholeView,type MapView} from '../app/ink-raster.ts';
import {seededRandom} from '../app/seeded-random.ts';

const stages=Object.keys(STAGES) as StageId[],red=(k:string)=>k==='yokocho'||(RED_AREAS as readonly string[]).includes(k),shut=()=>false,ajar=()=>true;
const house=(stage:StageId,seed=17)=>{const layout=createSectorLayout(seed,stage);return {layout,plan:buildPlan(0,layout.cells,walkGraph(layout.cells,[...layout.obstacles,...stairRails]),layout.doors,layout.rooms,red)};};
const xz=(i:number)=>[i%SPAN-HALF,(i/SPAN|0)-HALF] as const;
const marks=(ink:Ink)=>[...ink.frontier()].sort((a,b)=>a.z-b.z||a.x-b.x||a.dir-b.dir);
/** A drawing: letters are cells, rooms are given apart. The top left cell is (0, 0). */
const sketch=(rows:string[],rooms:MapPlan['rooms']=[],doors:{x:number;z:number;alongX:boolean}[]=[],shutOff:(a:string,b:string)=>boolean=()=>false)=>{
 const cells=rows.flatMap((r,z)=>r.split('').flatMap((c,x)=>c===' '?[]:[{x,z,kind:c}])),keys=new Set(cells.map(c=>c.x+','+c.z));
 const graph=new Map(cells.map(c=>{const k=c.x+','+c.z;return [k,STEPS.map(([a,b])=>(c.x+a)+','+(c.z+b)).filter(n=>keys.has(n)&&!shutOff(k,n)&&!shutOff(n,k))] as const;}));
 return buildPlan(0,cells,graph,doors,rooms,k=>k==='r');
};

void test('the two sides of every wall and door agree on nine stages',()=>{
 for(const stage of stages){
  const {layout,plan}=house(stage),walls=new Set(layout.walls.map(w=>w.x+','+w.z)),doors=new Set(layout.doors.map(d=>d.x+','+d.z));let cells=0,ticks=0;
  for(let i=0;i<plan.cell.length;i++){
   if(!plan.cell[i]){assert.equal(plan.edge[i],0);continue;}cells++;const [x,z]=xz(i);
   for(let d=0;d<4;d++){
    const j=cellIndex(x+STEPS[d][0],z+STEPS[d][1]),wall=!!(plan.edge[i]&(1<<d)),door=!!(plan.edge[i]&(16<<d)),at=(x*4+STEPS[d][0]*2)+','+(z*4+STEPS[d][1]*2);
    if(j<0||!plan.cell[j]){assert.ok(wall&&!door);continue;}
    const back=(d+2)%4;assert.equal(wall,!!(plan.edge[j]&(1<<back)),stage+' '+at);assert.equal(door,!!(plan.edge[j]&(16<<back)),stage+' '+at);assert.ok(!(wall&&door));
    assert.equal(door,doors.has(at),stage+' '+at);if(door)ticks++;if(walls.has(at)&&!door)assert.ok(wall,stage+' '+at);
   }
  }
  assert.equal(cells,layout.cells.length);assert.equal(ticks,layout.doors.length*2);assert.equal(Math.max(...plan.room),layout.rooms.length);
  for(const c of layout.cells)assert.equal(plan.cell[cellIndex(c.x,c.z)],red(c.kind)?2:1);
 }
});
void test('the storeys above are plans too',()=>{
 for(const [floor,deck] of [[1,SECOND_DECK],[2,THIRD_DECK]] as const){
  const cells=[...deck.cells,...floor===1?Array.from({length:108},(_,i)=>({x:12+i%12,z:i/12|0,h:4,kind:'hall' as const})).filter(c=>!deck.grid.has(c.x+','+c.z)):[]];
  const plan=buildPlan(floor,cells,walkGraph(cells,[...deck.walls,...(floor===1?[...upperPartitions,...stairRails]:[])]),floor===1?upperDoors:[],floor===1?[{x1:15,x2:17,z1:1,z2:3},{x1:18,x2:20,z1:1,z2:3}]:[],()=>false),ink=new Ink(plan);
  assert.equal(plan.cell.filter(Boolean).length,cells.length);
  if(floor===1){assert.equal(plan.edge.filter(e=>e>15).length,6);assert.deepEqual(ink.visit(16,2,6,shut),{changed:true,entered:0});assert.equal(ink.level.filter(Boolean).length,9);}
  // From one place every other can be walked to, so nothing on the sheet is an island.
  const seen=new Set([cellIndex(cells[0].x,cells[0].z)]);for(const i of seen){const [x,z]=xz(i);for(let d=0;d<4;d++)if(!(plan.edge[i]&(1<<d)))seen.add(cellIndex(x+STEPS[d][0],z+STEPS[d][1]));}
  assert.equal(seen.size,cells.length);
 }
});
void test('outside the sheet there is nothing',()=>{
 for(const [x,z] of [[-49,0],[49,0],[0,49],[NaN,0],[0,Infinity]])assert.equal(cellIndex(x,z),-1);
 assert.equal(cellIndex(-HALF,-HALF),0);assert.equal(cellIndex(HALF,HALF),SPAN*SPAN-1);assert.equal(cellAt(5.9,-6.1),cellIndex(1,-2));
 const ink=new Ink(sketch(['...']));for(const [x,z] of [[99,0],[NaN,NaN],[0,5]])assert.deepEqual(ink.visit(x,z,6,shut),{changed:false,entered:null});assert.equal(ink.revision,0);
 ink.copy([-1,1e6,NaN]);ink.readRoom(4,'blue');assert.equal(ink.revision,0);assert.deepEqual(marks(ink),[]);
});
void test('sight inks exactly the straight open cells, six with a light and three without',()=>{
 const plan=house('shrine').plan;
 for(const sight of [6,3])for(let i=0;i<plan.cell.length;i+=7){
  if(!plan.cell[i])continue;const [x,z]=xz(i),ink=new Ink(plan),want=new Uint8Array(plan.cell.length);
  for(const [dx,dz] of STEPS){const d=STEPS.findIndex(s=>s[0]===dx&&s[1]===dz);let cx=x,cz=z;for(let s=0;s<sight&&!(plan.edge[cellIndex(cx,cz)]&(17<<d));s++){cx+=dx;cz+=dz;want[cellIndex(cx,cz)]=1;}}
  if(plan.room[i])plan.room.forEach((r,j)=>{if(r===plan.room[i])want[j]=2;});want[i]=2;
  const r=ink.visit(x,z,sight,shut);assert.equal(r.changed,true);assert.equal(r.entered,plan.room[i]?plan.room[i]-1:null);
  assert.ok(Buffer.from(ink.level).equals(want),x+','+z);
  assert.equal(new Set(ink.takeDirty()).size,want.reduce((n,l)=>n+(l?1:0),0));assert.deepEqual(ink.takeDirty(),[]);assert.deepEqual(ink.visit(x,z,sight,shut),{changed:false,entered:null});
 }
});
void test('a door ends the view until it stands open, and is asked for by its place in metres',()=>{
 const door={x:2*4+2,z:0,alongX:false},plan=sketch(['......'],[{x1:3,x2:5,z1:0,z2:0}],[door]),asked:unknown[]=[];
 const ink=new Ink(plan);ink.visit(0,0,6,e=>{asked.push(e);return false;});assert.deepEqual(asked,[door]);assert.deepEqual([...ink.level.subarray(cellIndex(0,0),cellIndex(0,0)+6)],[2,1,1,0,0,0]);
 assert.deepEqual(marks(ink),[{x:2,z:0,dir:1}]);
 ink.visit(0,0,4,ajar);assert.deepEqual([...ink.level.subarray(cellIndex(0,0),cellIndex(0,0)+6)],[2,1,1,1,1,0]);
 // A look through the gap is not a visit: the mark stays at the door and none appears inside.
 assert.deepEqual(marks(ink),[{x:2,z:0,dir:1}]);assert.equal(ink.walkedRooms,0);
 assert.deepEqual(ink.visit(3,0,3,shut),{changed:true,entered:0});assert.deepEqual(marks(ink),[]);assert.equal(ink.walkedRooms,1);
});
void test('reading a room takes its marks away without giving away its other doors',()=>{
 const plan=sketch(['.....','.   .','.....'],[{x1:4,x2:4,z1:1,z2:1}],[{x:16,z:2,alongX:true},{x:16,z:6,alongX:true}]),ink=new Ink(plan);
 ink.visit(4,0,2,shut);assert.deepEqual(marks(ink),[{x:2,z:0,dir:3},{x:4,z:0,dir:2}]);
 ink.readRoom(0,'red');assert.equal(ink.level[cellIndex(4,1)],1);assert.deepEqual([...ink.glows],[[0,'red']]);assert.deepEqual(marks(ink),[{x:2,z:0,dir:3}]);
 const r=ink.revision;ink.readRoom(0,'red');assert.equal(ink.revision,r);ink.readRoom(0,null);assert.ok(ink.revision>r);assert.equal(ink.glows.size,0);assert.equal(ink.walkedRooms,0);
 ink.readRoom(0,'blue');ink.visit(4,1,3,shut);assert.equal(ink.glows.size,0,'inside, the eyes see for themselves');assert.deepEqual(marks(ink),[{x:2,z:0,dir:3},{x:4,z:1,dir:2}]);
});
void test('ink never fades and a finished sheet has no openings',()=>{
 for(const stage of ['shrine','outer'] as const){
  const {layout,plan}=house(stage),ink=new Ink(plan),random=seededRandom(5),old=new Uint8Array(ink.level.length),all=layout.cells;
  for(let n=0;n<400;n++){
   const c=all[Math.floor(random()*all.length)];
   if(n%9===4)ink.readRoom(Math.floor(random()*layout.rooms.length),random()<.5?'blue':null);else if(n%9===7)ink.copy([cellIndex(c.x,c.z)]);else ink.visit(c.x,c.z,n%2?6:3,random()<.5?ajar:shut);
   for(let i=0;i<old.length;i++){assert.ok(ink.level[i]>=old[i]);old[i]=ink.level[i];if(old[i])assert.ok(plan.cell[i]);}
   for(const f of ink.frontier())assert.ok(ink.level[cellIndex(f.x,f.z)]>0&&!(plan.edge[cellIndex(f.x,f.z)]&(1<<f.dir)));
  }
  assert.ok(ink.frontier().length>0);for(const c of all)ink.visit(c.x,c.z,6,shut);
  assert.deepEqual(marks(ink),[]);assert.equal(ink.walkedRooms,layout.rooms.length);assert.equal(ink.level.filter(l=>l===2).length,all.length);
  const book=new Ink(plan);book.all();assert.deepEqual(book.level,ink.level);assert.equal(book.walkedRooms,87);assert.deepEqual(book.frontier(),[]);
 }
});
void test('a lantern copies its own district and the ways out, nothing behind paper',()=>{
 for(const stage of stages){
  const {layout,plan}=house(stage),own=(x:number,z:number)=>layout.sectors.findIndex(s=>x>=s.x1&&x<=s.x2&&z>=s.z1&&z<=s.z2);
  layout.sectors.forEach((s,k)=>{
   const {cells,linked}=districtCells(plan,k,own),ink=new Ink(plan);ink.copy(cells);assert.equal(ink.level.filter(Boolean).length,cells.length);assert.equal(new Set(cells).size,cells.length);
   for(const i of cells){const [x,z]=xz(i),o=own(x,z);assert.equal(plan.room[i],0);assert.ok(o===k||o===-1);assert.equal(ink.level[i],1);}
   const corridors=layout.cells.filter(c=>own(c.x,c.z)===k&&!plan.room[cellIndex(c.x,c.z)]);assert.ok(corridors.every(c=>ink.level[cellIndex(c.x,c.z)]===1));
   assert.ok(linked.length>=1&&!linked.includes(k),stage+' '+s.id);assert.equal(ink.walkedRooms,0);
   // Every door of the district now has its mark: that is where to look next.
   const doors=layout.doors.filter(d=>{const a=cellAt(d.alongX?d.x:d.x-2,d.alongX?d.z-2:d.z),b=cellAt(d.alongX?d.x:d.x+2,d.alongX?d.z+2:d.z);return ink.level[a]!==ink.level[b];});
   assert.equal(ink.frontier().filter(f=>plan.edge[cellIndex(f.x,f.z)]&(16<<f.dir)).length,doors.length);
  });
 }
});
void test('openings side by side are one mark in their middle',()=>{
 const row=(z:number,n:number)=>Array.from({length:n},(_,x)=>({x,z,dir:0 as const}));
 assert.deepEqual(openings([...row(0,3),...row(4,1),{x:9,z:2,dir:1},{x:9,z:3,dir:1},{x:9,z:3,dir:3}]),[{x:1,z:0,dir:0},{x:0,z:4,dir:0},{x:9,z:2.5,dir:1},{x:9,z:3,dir:3}]);assert.deepEqual(openings([]),[]);
});
void test('a room nobody has entered is one mark, not one per door',()=>{
 const {layout,plan}=house('shrine'),ink=new Ink(plan),d=layout.sectors[12];ink.copy(districtCells(plan,12,(x,z)=>layout.sectors.findIndex(s=>x>=s.x1&&x<=s.x2&&z>=s.z1&&z<=s.z2)).cells);
 const inside=layout.rooms.filter(r=>r.x1>=d.x1&&r.x2<=d.x2&&r.z1>=d.z1&&r.z2<=d.z2),at=signposts(ink),here=(r:typeof inside[number])=>at.filter(p=>p.x>r.x1-1&&p.x<r.x2+1&&p.z>r.z1-1&&p.z<r.z2+1).length;
 assert.ok(inside.length>1&&openings(ink.frontier()).length>at.length);for(const r of inside)assert.equal(here(r),1);
 const r=inside[0];ink.visit(r.x1,r.z1,6,shut);assert.equal(signposts(ink).filter(p=>p.x>=r.x1&&p.x<=r.x2&&p.z>=r.z1&&p.z<=r.z2).length,0);
});
void test('a thousand steps cost less than the frames they fall into',()=>{
 const {layout,plan}=house('mountain'),ink=new Ink(plan),random=seededRandom(3);
 // The processor's own time: how long it waits for others on a busy machine says nothing about this code.
 const from=process.cpuUsage(),spent=()=>{const c=process.cpuUsage(from);return (c.user+c.system)/1000;};
 for(let n=0;n<1000;n++){const c=layout.cells[Math.floor(random()*layout.cells.length)];ink.visit(c.x,c.z,6,ajar);ink.frontier();ink.takeDirty();}
 const ms=spent();assert.ok(ms<400,String(ms));
});

const lanterns=[{x:0,z:0,kana:'わ',colour:'blue'},{x:76,z:0,kana:'か',colour:'red'},{x:0,z:-76,kana:'ち',colour:'gold'}] as const,clear=()=>true,none=()=>false;
void test('things appear once seen: near, ahead, in a clear line, and only while they are there',()=>{
 const ink=new Ink(sketch(['....'])),m=new MapMemory(lanterns,[{x:4,z:0,floor:0,up:true}]),things=[{id:'altar',kind:'altar',x:0,z:-23,floor:0},{id:'b',kind:'bead',x:0,z:-13,floor:0,colour:'blue'},{id:'back',kind:'tool',x:0,z:9,floor:0},{id:'up',kind:'note',x:0,z:-3,floor:4.8}] as const;
 const at=(o:object)=>({x:0,z:0,yaw:0,floor:0,...o}),kinds=(f:0|1|2=0)=>m.marks(f,ink,things).map(k=>k.kind);
 m.look(at({}),things,none,none);assert.deepEqual(kinds(),[],'behind a wall nothing is seen');
 m.look(at({}),things,none,clear);assert.ok(m.knows('altar')&&m.knows('b')&&!m.knows('back')&&!m.knows('up'));assert.deepEqual(kinds(),['lantern','altar','bead']);
 m.look(at({floor:4.8}),things,none,clear);assert.deepEqual(kinds(1),['note']);
 m.look(at({yaw:Math.PI}),things,none,clear);assert.deepEqual(kinds(),['lantern','altar','bead','tool']);assert.deepEqual(m.marks(0,ink,things.slice(0,1)).map(k=>k.kind),['lantern','altar'],'taken things are not offered any more');
 const far=new MapMemory();far.look(at({z:NOTICED.altar-23+.1}),things,none,clear);assert.ok(!far.knows('altar'));
 ink.visit(0,0,6,shut);assert.deepEqual(kinds(),['stairs','lantern','altar','bead','tool']);assert.deepEqual(m.marks(0,ink,[],{x:3,z:3,floor:0}).at(-1),{kind:'bundle',x:3,z:3});assert.ok(!m.marks(1,ink,[],{x:3,z:3,floor:0}).length);
 m.reset();assert.deepEqual(kinds(),['stairs']);
});
void test('a lantern that was put out burns on the sheet until it is seen dark',()=>{
 const ink=new Ink(sketch(['.'])),m=new MapMemory(lanterns),read=()=>m.marks(0,ink,[]).flatMap(k=>k.kind==='lantern'?[[k.kana,k.count,k.lean] as const]:[]),here={x:0,z:20,yaw:0,floor:0};
 m.lit(0,{count:3,lean:1},[1]);assert.deepEqual(read(),[['わ',3,1],['か',null,null]]);
 m.look({...here,z:30},[],none,clear);assert.deepEqual(read()[0],['わ',3,1]);m.look(here,[],none,none);assert.deepEqual(read()[0],['わ',3,1]);
 m.look(here,[],()=>true,clear);assert.deepEqual(read()[0],['わ',3,1]);m.look(here,[],none,clear);assert.deepEqual(read()[0],['わ',null,null]);
 m.lit(0,{count:0,lean:null});assert.deepEqual(read()[0],['わ',0,null]);m.lit(9,{count:1,lean:0});assert.equal(read().length,2);assert.equal(m.marks(1,ink,[]).length,0);
});
void test('the warned place and a note’s hint are marks of the ground floor',()=>{
 const ink=new Ink(sketch(['.'])),m=new MapMemory(lanterns);m.toll({x:8,z:4});m.clue(2,'gold');m.clue(7,'red');
 assert.deepEqual(m.marks(0,ink,[]),[{kind:'toll',x:8,z:4,radius:24},{kind:'clue',x:0,z:-76,kana:'ち',colour:'gold'}]);assert.deepEqual(m.marks(2,ink,[]),[]);
 m.toll({x:8,z:4},4.8);assert.deepEqual(m.marks(1,ink,[]),[{kind:'toll',x:8,z:4,radius:24}]);assert.equal(m.marks(0,ink,[]).length,1,'a hunt upstairs is not drawn on the ground');m.toll(null);assert.equal(m.marks(0,ink,[]).length,1);
});
void test('the sheet has no word for a mask',()=>{
 type Keys<T> = T extends unknown?keyof T:never;type Mask='enemy'|'enemies'|'actor'|'mask'|'masks'|'chasing'|'sleeper'|'hunter'|'snuffed'|'threat'|'dormant';
 type None<T> = [T] extends [never]?true:false;const words:None<Extract<Keys<MapSource>|Keys<MapMark>|MapMark['kind']|Keys<Ink>,Mask>> = true;assert.ok(words);
 const kinds:Record<MapMark['kind'],true>={lantern:true,stairs:true,altar:true,bead:true,tool:true,mirror:true,note:true,bundle:true,station:true,toll:true,clue:true,plate:true};assert.equal(Object.keys(kinds).length,12);
});

const near=(a:number,b:number,by=.02)=>assert.ok(Math.abs(a-b)<=by,a+' is not '+b);
/** Where a cell lies on the screen, as the browser works it out from the transform of the ink canvas. */
const through=(v:MapView,x:number,z:number)=>{const n=inkTransform(v).match(/-?[\d.]+/g)!.map(Number),px=(x+HALF+.5)*12+n[4],pz=(z+HALF+.5)*12+n[5],c=Math.cos(n[2])*n[3],s=Math.sin(n[2])*n[3];return [n[0]+px*c-pz*s,n[1]+px*s+pz*c] as const;};
void test('carried, the way one looks is up and north stays on the rim',()=>{
 for(const yaw of [0,.7,Math.PI/2,-2.4,9]){
  const v=carriedView({x:40,z:-24,yaw},300,18),cell=300/37;let [x,y]=through(v,10,-6);near(x,150);near(y,180);
  [x,y]=through(v,10-Math.sin(yaw)*8,-6-Math.cos(yaw)*8);near(x,150,.6);near(y,180-8*cell,.6);
  const n=northOf(v,15);assert.ok(n.x>=14.9&&n.x<=285.1&&n.y>=14.9&&n.y<=285.1);assert.ok([n.x,n.y].some(e=>Math.abs(e-15)<.1||Math.abs(e-285)<.1));
 }
 // The camera turns left by a positive yaw: looking west, north is to the right.
 const west=northOf(carriedView({x:0,z:0,yaw:Math.PI/2},300,18),15);near(west.x,285,.1);near(west.y,180,.5);
});
void test('laid out whole, every cell of a storey is on the sheet, whatever its plan',()=>{
 for(const plan of [house('shrine').plan,sketch(['..........']),sketch(['.'])]){
  const v=wholeView(plan.cell,530,20);plan.cell.forEach((c,i)=>{if(!c)return;const [x,y]=through(v,...xz(i));assert.ok(x>v.cell/2&&y>v.cell/2&&x<530-v.cell/2&&y<530-v.cell/2);});
 }
 assert.ok(Number.isFinite(wholeView(new Uint8Array(SPAN*SPAN),530,20).cell));
});
void test('a sheet without a style still has its colours',()=>{
 assert.deepEqual(readSkin({getPropertyValue:()=>''}),MAP_SKIN);assert.equal(readSkin({getPropertyValue:n=>n==='--map-gold'?' #fff ':''}).gold,'#fff');
});
void test('the first picture comes in strips, the visitor\'s own first, and leaves nothing out',()=>{
 const ink=new Ink(house('shrine').plan);ink.all();
 // A visitor stands on ground, never on a row the house does not reach: the outermost rows depend on the plan.
 const rows=[...new Set([...ink.plan.cell.keys()].filter(i=>ink.plan.cell[i]).map(i=>xz(i)[1]))],first=Math.min(...rows),last=Math.max(...rows);assert.ok(first<-40&&last>40&&rows.includes(0));
 for(const z of [first,0,31,last,NaN]){const list=bands(ink,z),all=list.flat();assert.ok(list.length>3);assert.equal(new Set(all).size,all.length);assert.equal(all.length,ink.plan.cell.filter(Boolean).length);assert.ok(list[0].some(i=>xz(i)[1]===(z||0)));}
 for(const z of [-HALF,HALF])assert.ok(bands(ink,z)[0].some(i=>Math.abs(xz(i)[1]-z)<12),'and beyond the last wall the nearest one');
});
void test('where sight ended there is one mark, on walked ground one for every way',()=>{
 const ink=new Ink(sketch(['  .  ','.....','  .  ']));ink.visit(0,1,2,shut);assert.equal(ink.frontier().length,3);assert.deepEqual(signposts(ink).map(p=>[Math.round(p.x*100),Math.round(p.z*100)]),[[226,100]]);
 ink.visit(2,1,0,shut);assert.equal(signposts(ink).length,3);
});
void test('a structure is a plate with one sign, seen from afar and pale until it was used',()=>{
 const ink=new Ink(sketch(['....'])),memory=new MapMemory(),bell={id:'bell',kind:'plate' as const,x:0,z:-38,floor:0,sign:'鐘',used:false},view={x:0,z:0,yaw:0,floor:0};
 memory.look(view,[bell],none,none);assert.deepEqual(memory.marks(0,ink,[bell]),[]);memory.look(view,[bell],none,clear);
 assert.deepEqual(memory.marks(0,ink,[{...bell,used:true}]),[{kind:'plate',x:0,z:-38,sign:'鐘',used:true}]);assert.deepEqual(memory.marks(1,ink,[bell]),[]);
});
void test('a thing beside a plate or a name steps aside and stays readable',()=>{
 const at:[number,number][]=[];(globalThis as {Path2D?:unknown}).Path2D??=class{d:string;constructor(d:string){this.d=d;}};
 const ctx=new Proxy({} as Record<string,unknown>,{get:(o,k)=>k in o?o[k as string]:k==='translate'?(x:number,y:number)=>{at.push([x,y]);}:()=>undefined}) as unknown as CanvasRenderingContext2D;
 const ink=new Ink(sketch(['....'])),view:MapView={width:300,height:300,cx:150,cy:150,x:0,z:0,cell:8,turn:0,pin:20};
 const beside=(m:MapMark)=>{at.length=0;paintMarks(ctx,[{kind:'note',x:1,z:0},m],ink,view);return Math.hypot(at[0][0]-150,at[0][1]-150);};
 assert.ok(beside({kind:'plate',x:0,z:0,sign:'鐘',used:true})>=11+10,'the note lies under the plate');assert.ok(beside({kind:'lantern',x:0,z:0,kana:'い',colour:'blue',count:null,lean:null})>=20,'the note lies under the name');
});

/** A canvas that only remembers what it was told. */
const recorder=()=>{const calls:[string,unknown[]][]=[];return {calls,ctx:new Proxy({canvas:{width:0,height:0}} as Record<string,unknown>,{get:(o,k)=>k in o?o[k as string]:(...a:unknown[])=>{calls.push([k as string,a]);return k==='getImageData'?{data:new Uint8ClampedArray(192*192*4)}:{};}}) as unknown as CanvasRenderingContext2D};};
void test('painting touches the given cells and their neighbours, nothing else, in few strokes',()=>{
 (globalThis as {document?:unknown}).document??={createElement:()=>({width:0,height:0,getContext:()=>recorder().ctx})};
 const plan=house('shrine').plan,ink=new Ink(plan);ink.all();ink.takeDirty();
 const clipped=(cells:Iterable<number>)=>{const {calls,ctx}=recorder();paintCells(ctx,ink,cells);const list=calls.slice(0,calls.findIndex(c=>c[0]==='clip')).filter(c=>c[0]==='rect').map(c=>c[1] as number[]),got=new Uint8Array(SPAN*SPAN);
  for(const [x,y,w,h] of list){assert.equal(h,CELL_PX);assert.ok(x>=0&&x+w<=SPAN*CELL_PX);for(let i=0;i<w/CELL_PX;i++)got[y/CELL_PX*SPAN+x/CELL_PX+i]++;}return {got,n:list.length,calls};};
 // Corners, an edge from which a careless run would go on in the next row, and one in the middle.
 for(const cells of [[0],[SPAN-1],[SPAN*5+SPAN-1,SPAN*6],[cellIndex(0,0),cellIndex(1,0),cellIndex(0,3)],[SPAN*SPAN-1]]){
  const want=new Uint8Array(SPAN*SPAN);for(const i of cells){const x=i%SPAN,z=i/SPAN|0;for(let a=x-1;a<=x+1;a++)for(let b=z-1;b<=z+1;b++)if(a>=0&&b>=0&&a<SPAN&&b<SPAN)want[b*SPAN+a]=1;}
  assert.deepEqual(clipped([...cells].reverse()).got,want);
 }
 const whole=clipped(allCells());assert.ok(whole.got.every(n=>n===1));assert.equal(whole.n,SPAN);
 const washed=whole.calls.filter(c=>c[0]==='rect').length-SPAN,cells=plan.cell.filter(Boolean).length;assert.ok(washed<cells*.75,washed+' rectangles for '+cells+' cells');
 assert.deepEqual(clipped([-1,NaN,1e9]).n,0);
});
/** Where the icons of these marks end up on the sheet, in the order they are drawn. */
const placed=(marks:readonly MapMark[],ink:Ink,view:MapView)=>{(globalThis as {Path2D?:unknown}).Path2D??=class{d:string;constructor(d:string){this.d=d;}};const {calls,ctx}=recorder();paintMarks(ctx,marks,ink,view);return calls.flatMap((c,i)=>c[0]==='translate'&&calls[i+1]?.[0]==='scale'?[c[1] as [number,number]]:[]);};
const flat:MapView={width:300,height:300,cx:150,cy:150,x:0,z:0,cell:8,turn:0,pin:20};
void test('things in one place are told apart, and turning the sheet does not make them jump',()=>{
 const ink=new Ink(sketch(['....'])),pair:MapMark[]=[{kind:'bead',x:0,z:0,colour:'blue'},{kind:'bead',x:3,z:0,colour:'red'},{kind:'note',x:0,z:0}];
 let old:[number,number][]|null=null;
 for(let turn=0;turn<6.4;turn+=.02){
  const now=placed(pair,ink,{...flat,turn});assert.equal(now.length,3);for(let i=0;i<3;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(now[i][0]-now[j][0],now[i][1]-now[j][1])>=13,'overlap at '+turn);
  for(const [x,y] of now)assert.ok(Math.hypot(x-150,y-150)<30,'too far from its place');
  if(old)now.forEach(([x,y],i)=>assert.ok(Math.hypot(x-old![i][0],y-old![i][1])<4,'jump at '+turn));old=now;
 }
 // Between two names there may be no room at all: it has to come to an end somewhere.
 const names:MapMark[]=[0,1,2,3].map(i=>({kind:'lantern',x:i*12,z:0,kana:'い',colour:'blue',count:null,lean:null}));for(const [x,y] of placed([...names,{kind:'note',x:18,z:0}],ink,flat))assert.ok(Number.isFinite(x+y));
});
void test('a bead that shone through the paper and was then seen is one mark',()=>{
 const ink=new Ink(sketch(['.....','.   .','.....'],[{x1:4,x2:4,z1:1,z2:1}]));ink.visit(4,0,1,shut);ink.readRoom(0,'red');
 const seen=(colour:'red'|'blue',x:number):MapMark[]=>[{kind:'bead',x,z:4,colour}];
 assert.equal(placed([],ink,flat).length,1);assert.equal(placed(seen('red',17),ink,flat).length,1);assert.equal(placed(seen('blue',16),ink,flat).length,2);assert.equal(placed(seen('red',4),ink,flat).length,2);
 // The glow, too, stays clear of a name.
 const [[x,y]]=placed([{kind:'lantern',x:16,z:4,kana:'い',colour:'blue',count:null,lean:null}],ink,flat);assert.ok(Math.hypot(x-182,y-158)>=24.9);
});
void test('the same news is not news',()=>{
 const m=new MapMemory(lanterns),ink=new Ink(sketch(['.'])),read=()=>m.marks(0,ink,[]);m.lit(0,{count:2,lean:3});
 const first=read();assert.ok(first!==read()&&sameMarks(first,read()));m.lit(0,{count:1,lean:3});assert.ok(!sameMarks(first,read()));m.lit(0,{count:2,lean:3});assert.ok(sameMarks(first,read()));m.toll({x:1,z:1});assert.ok(!sameMarks(first,read()));
 assert.ok(!sameMarks([{kind:'bead',x:0,z:0}],[{kind:'bead',x:0,z:0,colour:'red'}]));assert.ok(!sameMarks([{kind:'bead',x:0,z:0,colour:'red'}],[{kind:'bead',x:0,z:0}]));assert.ok(sameMarks([],[]));
});
void test('every wall is one line, on whichever side the sheet knows more',()=>{
 (globalThis as {document?:unknown}).document??={createElement:()=>({width:0,height:0,getContext:()=>recorder().ctx})};
 // Two rows with a wall between them, in the upper left corner of the sheet, where a neighbour is easily looked up outside it.
 const cells=[0,1,2].flatMap(x=>[0,1].map(z=>({x:x-HALF,z:z-HALF,kind:'h'}))),graph=new Map(cells.map(c=>[c.x+','+c.z,cells.filter(o=>o.z===c.z&&Math.abs(o.x-c.x)===1).map(o=>o.x+','+o.z)] as const)),plan=buildPlan(0,cells,graph,[],[],()=>false);
 const lines=(ink:Ink)=>{const {calls,ctx}=recorder();paintCells(ctx,ink,allCells());const from=calls.findIndex(c=>c[0]==='clip');return calls.slice(from).filter(c=>c[0]==='moveTo').map((c,i)=>[c[1],calls.slice(from).filter(l=>l[0]==='lineTo')[i][1]].flat().map(v=>Math.round((v as number)/CELL_PX)).join());};
 const full=['0,0,1,0','1,0,2,0','2,0,3,0','0,1,1,1','1,1,2,1','2,1,3,1','0,2,1,2','1,2,2,2','2,2,3,2','0,0,0,1','0,1,0,2','3,0,3,1','3,1,3,2'].sort();
 const ink=new Ink(plan);ink.all();assert.deepEqual(lines(ink).sort(),full);
 const half=new Ink(plan);half.visit(-HALF,-HALF,2,shut);half.copy([SPAN,SPAN+1,SPAN+2]);assert.deepEqual(lines(half).sort(),full,'between ink of two kinds, too, a wall is drawn once');
});
void test('a lantern shows its flames and leans the right way, however the sheet lies',()=>{
 (globalThis as {Path2D?:unknown}).Path2D??=class{d:string;constructor(d:string){this.d=d;}};
 const ink=new Ink(sketch(['.'])),draw=(m:MapMark,turn=0)=>{const {calls,ctx}=recorder();paintMarks(ctx,[m],ink,{...flat,turn});return calls;},curves=(m:MapMark,turn=0)=>draw(m,turn).filter(c=>c[0]==='quadraticCurveTo').map(c=>c[1] as number[]);
 const lamp=(count:number|null,lean:number|null):MapMark=>({kind:'lantern',x:0,z:0,kana:'わ',colour:'blue',count,lean});
 for(const n of [0,1,3])assert.equal(curves(lamp(n,null)).length,n*2);assert.equal(curves(lamp(null,3)).length,0);
 // Eighths of the compass, clockwise from north; the third number is the tip.
 for(const [lean,turn,x,y] of [[0,0,0,-1],[2,0,1,0],[5,0,-.707,.707],[2,Math.PI/2,0,1],[0,-Math.PI/2,-1,0]]){const [,,tx,ty]=curves(lamp(0,lean),turn)[0],far=Math.hypot(tx-150,ty-150);near((tx-150)/far,x);near((ty-150)/far,y);}
 const ring=draw({kind:'toll',x:40,z:0,radius:24}).find(c=>c[0]==='arc')![1] as number[];assert.deepEqual(ring.slice(0,3),[150+40/4*8,150,24/4*8]);
 const icon=(m:MapMark)=>(draw(m).findLast(c=>c[0]==='fill')![1] as {d:string}[])[0].d;
 assert.equal(icon({kind:'stairs',x:0,z:0,up:true}),ICONS.up.f);assert.equal(icon({kind:'stairs',x:0,z:0,up:false}),ICONS.down.f);for(const colour of ['blue','red','gold'] as const)assert.equal(icon({kind:'bead',x:0,z:0,colour}),ICONS[colour].f);
});
void test('a lantern does not tell what lies behind a shut door in the way itself',()=>{
 const plan=sketch(['......'],[],[{x:2*4+2,z:0,alongX:false}]);
 assert.deepEqual(districtCells(plan,0,x=>x<2?0:x>4?1:-1),{cells:[0,1,2].map(x=>cellIndex(x,0)),linked:[]});
 assert.deepEqual(districtCells(sketch(['......']),0,x=>x<2?0:x>4?1:-1),{cells:[0,1,2,3,4].map(x=>cellIndex(x,0)),linked:[1]});
});
void test('what a lantern said is not lost to a neighbour or to a look from above, and a new night knows nothing',()=>{
 const ink=new Ink(sketch(['.'])),m=new MapMemory(lanterns),read=()=>m.marks(0,ink,[]).flatMap(k=>k.kind==='lantern'?[k.kana+k.count]:[]);
 m.lit(1,{count:2,lean:null});m.lit(0,{count:3,lean:1},[1,2]);assert.deepEqual(read(),['わ3','か2','ちnull']);
 m.look({x:0,z:20,yaw:0,floor:4.8},[],none,clear);assert.deepEqual(read(),['わ3','か2','ちnull']);
 m.clue(2,'gold');m.toll({x:0,z:0});m.reset();assert.deepEqual(m.marks(0,ink,[]),[]);
});
void test('pushed off one mark, a thing does not come to lie under the next',()=>{
 const ink=new Ink(sketch(['.'])),names:MapMark[]=[[0,0],[17,3]].map(([x,z])=>({kind:'lantern',x,z,kana:'い',colour:'blue',count:null,lean:null}));
 const [[x,y]]=placed([...names.toReversed(),{kind:'note',x:-1,z:-1},{kind:'note',x:2,z:0}],ink,flat).slice(-1);
 for(const m of names)if(m.kind==='lantern')assert.ok(Math.hypot(x-150-m.x*2,y-150-m.z*2)>=24.9);
});
void test('the frame of the sheet cuts nothing in half',()=>{
 const ink=new Ink(sketch(['....']));ink.visit(1,0,1,shut);const inset=flat.pin*.55;let icons=0,diamonds=0;
 for(let x=-24;x<=24;x+=.25)for(const cz of [6,150]){
  const {calls,ctx}=recorder(),view={...flat,x,cz,cy:cz};paintMarks(ctx,[{kind:'note',x:4,z:0}],ink,view);
  for(const [name,a] of calls){const [px,py]=a as number[];
   if(name==='translate'&&px!==-12){icons++;assert.ok(Math.min(px,300-px,py,300-py)>=flat.pin/2+inset-.01,'icon at '+px);}
   if(name==='lineTo'){diamonds++;assert.ok(Math.min(px,300-px,py,300-py)>=inset-.01,'opening at '+px);}}
 }
 assert.ok(icons>50&&diamonds>50);
});
