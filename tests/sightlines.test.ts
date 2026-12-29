import test from 'node:test';
import assert from 'node:assert/strict';
import {Sightlines,type SightDoor,type SightLayer,type SightLink} from '../app/sightlines.ts';
import {createSight} from '../app/world-sight.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {Doors} from '../app/shrine-gameplay.ts';
import {SPAWN} from '../app/shrine-layout.ts';
import {ANNEX,STAIRS,upperDoors} from '../app/annex.ts';
import {HIGH_STAIRS,SECOND_DECK,THIRD_DECK} from '../app/vertical-layout.ts';
import {seededRandom} from '../app/seeded-random.ts';
import type {StageId} from '../app/stage-profile.ts';

type Spot={x:number;z:number};
const FOG=110;
const place=(storey:number,x:number,z:number)=>storey+':'+x+','+z;
const seenBy=(sight:Sightlines)=>{const seen=new Set<string>();sight.each((_,storey,x,z)=>seen.add(place(storey,x,z)));assert.equal(seen.size,sight.count);return seen;};
/** What straight lines from an eye reach, by walking them cell by cell: one line through every gap between two
 * neighbouring corners of the grid, because only at a corner can the answer change. Slits under a millionth of a radian
 * are thinner than any pixel. A line starts in the cell it leads into, even from an eye exactly between two cells. */
function lines(storeys:readonly SightLayer[],links:readonly SightLink[]=[]){
 const id=(x:number,z:number)=>(x+4096)*8192+z+4096,ids=(list:readonly Spot[])=>new Set(list.map(p=>id(p.x,p.z)));
 const cells=storeys.map(s=>ids(s.cells)),walls=storeys.map(s=>ids(s.walls)),doors=storeys.map(s=>new Map(s.doors?.map(d=>[id(d.spec.x,d.spec.z),d]))),wells=links.map(l=>ids(l.cells));
 const all=storeys.flatMap(s=>s.cells),xs=all.map(c=>c.x),zs=all.map(c=>c.z),x1=Math.min(...xs),x2=Math.max(...xs),z1=Math.min(...zs),z2=Math.max(...zs);
 return (eye:Spot,storey:number,range:number)=>{
  const found=new Set<string>(),angles:number[]=[];
  for(let x=x1*4-2;x<=x2*4+2;x+=4)for(let z=z1*4-2;z<=z2*4+2;z+=4)if(Math.hypot(x-eye.x,z-eye.z)<range+8)angles.push(Math.atan2(z-eye.z,x-eye.x));
  angles.sort((a,b)=>a-b);angles.push(angles[0]+2*Math.PI);
  for(let i=1;i<angles.length;i++){
   if(angles[i]-angles[i-1]<1e-6)continue;
   const angle=(angles[i]+angles[i-1])/2,dx=Math.cos(angle),dz=Math.sin(angle),sx=Math.sign(dx),sz=Math.sign(dz),on=storeys.map((_,s)=>s===storey);let x=Math.round(eye.x/4+dx*1e-9),z=Math.round(eye.z/4+dz*1e-9);
   while(on.includes(true)&&x>=x1&&x<=x2&&z>=z1&&z<=z2){
    const here=id(x,z);for(let again=true;again;){again=false;links.forEach(({from,to},w)=>{if(on[from]&&!on[to]&&wells[w].has(here))on[to]=again=true;});}
    on.forEach((lit,s)=>{if(lit&&cells[s].has(here))found.add(place(s,x,z));});
    const alongX=dx?(x*4+2*sx-eye.x)/dx:Infinity,alongZ=dz?(z*4+2*sz-eye.z)/dz:Infinity,edge=alongX<alongZ?id(x*4+2*sx,z*4):id(x*4,z*4+2*sz);if(Math.min(alongX,alongZ)>range)break;
    if(alongX<alongZ)x+=sx;else z+=sz;
    on.forEach((lit,s)=>{if(lit&&(walls[s].has(edge)||doors[s].get(edge)?.progress===0||storeys[s].enclosed&&cells[s].has(here)!==cells[s].has(id(x,z))))on[s]=false;});
   }
  }
  return found;
 };
}

test('whatever a straight line from the eye reaches is shown in any maze of walls, doors and stair wells, and hardly anything else',()=>{
 const random=seededRandom(21),pick=<T>(list:readonly T[])=>list[Math.floor(random()*list.length)];
 // Anywhere in a cell, sometimes a millimetre from its edge or exactly in line with the grid.
 const within=()=>{const r=random();return r<.2?(r<.1?-1.999:1.999):r<.3?0:random()*3.99-1.995;};let real=0,shown=0;
 for(let round=0;round<240;round++){
  const size=4+Math.floor(random()*10),crowded=.1+random()*.5,range=round%3?112:10+random()*20;
  const storeys=Array.from({length:1+round%3},()=>{
   const left=Math.floor(random()*5)-9,top=Math.floor(random()*5)-9,cells=Array.from({length:size*size},(_,i)=>({x:left+i%size,z:top+Math.floor(i/size)})).filter(()=>random()<.93),edges=cells.flatMap(c=>[{x:c.x*4+2,z:c.z*4,alongX:false},{x:c.x*4,z:c.z*4+2,alongX:true}]).filter(()=>random()<crowded);
   const doors:SightDoor[]=edges.filter(()=>random()<.25).map(spec=>({spec,progress:0}));
   return {cells,walls:edges.filter(e=>!doors.some(d=>d.spec===e)),doors,enclosed:random()<.5};
  });
  const links=storeys.slice(1).flatMap((upper,s)=>{
   const wells=upper.cells.filter(c=>(c.x+c.z+s)%2===0&&random()<.15&&storeys[s].cells.some(d=>d.x===c.x&&d.z===c.z));return [{from:s,to:s+1,cells:wells},{from:s+1,to:s,cells:wells.filter(()=>random()<.8)}];
  });
  const sight=new Sightlines(storeys,links),reach=lines(storeys,links);
  for(let k=0;k<10;k++){
   for(const {doors} of storeys)for(const d of doors)if(random()<.4)d.progress=random()<.5?0:1-random();
   const storey=Math.floor(random()*storeys.length),cell=pick(storeys[storey].cells),eye={x:cell.x*4+within(),z:cell.z*4+within()};sight.look(eye.x,eye.z,storey,range);
   const seen=seenBy(sight),want=reach(eye,storey,range),where=` from ${eye.x},${eye.z} on storey ${storey} of maze ${round}`;
   for(const p of want)assert.ok(seen.has(p),p+' is missing'+where);
   storeys.forEach(({cells},s)=>{
    for(const c of cells){
     if(want.has(place(s,c.x,c.z)))real++;if(seen.has(place(s,c.x,c.z)))shown++;
     // Whoever stands beside a visible cell may lean into it, and its far wall may be counted to the next one.
     assert.equal(sight.sees(c.x*4+within(),c.z*4+within(),s),[-1,0,1].some(x=>[-1,0,1].some(z=>seen.has(place(s,c.x+x,c.z+z)))),place(s,c.x,c.z)+where);
    }
   });
  }
 }
 assert.ok(real>40000,String(real));assert.ok(shown<real*1.06,`${shown} cells shown for ${real} in view`);
});

/** The second storey goes on over the stair hall. */
const HALL:Spot[]=[];for(let x=Math.ceil(ANNEX.minX/4);x*4<=ANNEX.maxX;x++)for(let z=Math.ceil(ANNEX.minZ/4);z*4<=ANNEX.maxZ;z++)HALL.push({x,z});
const openSky=(stage:StageId,c:{x:number;z:number;kind:string})=>!['abyss','orchestra','ultrareal'].includes(stage)&&['field','yokocho'].includes(c.kind)&&!SECOND_DECK.grid.has(c.x+','+c.z);
const layouts=new Map<StageId,ReturnType<typeof createSectorLayout>>();
/** A stage with its sight grid, and the same stage for the lines, taken from the layout alone. */
function stageOf(stage:StageId){
 const layout=layouts.get(stage)??createSectorLayout(1,stage),doors=new Doors([...layout.doors,...upperDoors]);layouts.set(stage,layout);
 // A wall hides what is behind it if it reaches the lower ceiling beside it; one can look over the others. Under open sky a
 // room ends where its roofs begin, at 4.15 m, and a cave never does. The openings of a circus have no lintel.
 const rocky=['shrine','abyss','outer','error'].includes(stage),top=(c?:(typeof layout.cells)[number])=>!c||rocky&&c.kind==='cave'?Infinity:openSky(stage,c)?4.15:c.h;
 const walls=[...layout.walls.filter(w=>w.h>=2.6&&(rocky&&w.kind==='cave'&&!w.twoSided||w.h>=Math.min(...[-2,2].map(o=>top(layout.grid.get((w.alongX?[w.x,w.z+o]:[w.x+o,w.z]).map(v=>v/4).join()))))-.08)),...layout.backs.filter(b=>!b.open),...layout.structures.walls];
 // One looks over the rail into the gardens and as far as what closes them off.
 const gardens=layout.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>({x,z}))),storeys=[{cells:[...layout.walked,...gardens],walls,doors:stage==='circus'?[]:doors.states.filter(d=>!d.spec.floor),enclosed:false},...[[...SECOND_DECK.cells,...HALL],THIRD_DECK.cells].map(cells=>({cells,walls:[],enclosed:true}))];
 return {layout,doors,storeys,sight:createSight(stage,layout,doors.states)!};
}
test('in a real stage nothing within the fog is missing from any spot, and 96 of 100 cells are spared on average',()=>{
 for(const stage of ['shrine','outer','circus','ultrareal'] as const){
  const {layout,doors,storeys,sight}=stageOf(stage),reach=lines(storeys),random=seededRandom(4),shares:number[]=[];
  for(let k=0;k<60;k++){
   if(k===30)for(const d of doors.states)if(random()<.3)d.progress=1-random();
   const [storey,cells]=k%5?[0,layout.cells] as const:([[1,HALL],[0,HALL],[1,SECOND_DECK.cells],[2,THIRD_DECK.cells]] as const)[k/5%4],cell=cells[Math.floor(random()*cells.length)],eye={x:cell.x*4+random()*3.99-1.995,z:cell.z*4+random()*3.99-1.995},where=` from ${eye.x},${eye.z} on storey ${storey} of ${stage}`;
   sight.look(eye.x,eye.z,storey);const seen=seenBy(sight),want=reach(eye,storey,FOG);
   // The ground floor of the stair hall has no other ceiling than the storey above.
   for(const c of HALL)if(want.has(place(0,c.x,c.z)))want.add(place(1,c.x,c.z));
   for(const p of want)assert.ok(seen.has(p),p+' is missing'+where);
   let sky=false;sight.each(at=>{if(sight.isOpenAir(at))sky=true;});assert.equal(sight.openAir,sky,'roofs and towers stand against the sky and nowhere else'+where);
   const own=storeys[storey].cells,share=own.filter(c=>sight.sees(c.x*4,c.z*4,storey)).length/own.length;if(storey)assert.ok(share<.4,share+' of the storey is kept'+where);else shares.push(share);
  }
  const mean=shares.reduce((a,b)=>a+b)/shares.length,most=Math.max(...shares);assert.ok(mean<.04&&most<.15,`${stage}: ${mean} on average, ${most} at most`);
 }
});

const GRIDS=['shrine','abyss','outer','orchestra','circus','error','ultrareal'] as const;
test('who stands exactly between two cells, as at the start of every run, sees both ways',()=>{
 for(const stage of GRIDS){
  const {layout,storeys,sight}=stageOf(stage),reach=lines(storeys),shut=new Set([...layout.walls,...layout.doors].map(w=>w.x+','+w.z)),free=(x:number,z:number)=>!shut.has(x+','+z);
  const between=layout.cells.filter((_,i)=>i%90===0).flatMap(({x,z})=>[[x*4+2,z*4,2,.7],[x*4,z*4+2,.7,2]].filter(([a,b])=>free(a,b)).map(([a,b,dx])=>dx===2?{x:a,z:b+.7}:{x:a+.7,z:b}));
  for(const eye of [SPAWN,...between]){sight.look(eye.x,eye.z);const seen=seenBy(sight);for(const p of reach(eye,0,FOG))assert.ok(seen.has(p),`${stage}: ${p} is missing from ${eye.x},${eye.z}`);}
 }
});

test('every door hides the room behind it, shows it from the first crack and hides it again once shut, while the visitor stands still',()=>{
 for(const stage of ['shrine','circus'] as const){
  const {layout,doors,sight}=stageOf(stage);
  for(const d of doors.states)for(const side of [-1,1]){
   // Seen from the ground floor, where a door upstairs is no obstacle. Inside a high cave the vault of the room shows over its partition.
   const [x,z]=d.spec.alongX?[0,side]:[side,0],eye={x:d.spec.x+x,z:d.spec.z+z},room=place(0,(d.spec.x-2*x)/4,(d.spec.z-2*z)/4),none=stage==='circus'||!!d.spec.floor,cave=stage!=='circus'&&[-2,2].every(o=>layout.grid.get((d.spec.x+o*x)/4+','+(d.spec.z+o*z)/4)?.kind==='cave'),maybe=!none&&cave;let looks=0;
   const frame=(seconds:number)=>{doors.update(seconds,eye);if(sight.look(eye.x,eye.z))looks++;return seenBy(sight);};
   sight.look(eye.x,eye.z);const shut=seenBy(sight);if(!maybe)assert.equal(shut.has(room),none,d.spec.id+' is shut');
   d.open=true;for(const t of [1/60,.2,.4])assert.ok(frame(t).has(room),d.spec.id+' is open by '+d.progress);assert.equal(d.progress,1);
   d.open=false;assert.ok(frame(.45).has(room),d.spec.id+' is closing');frame(.1);assert.equal(d.progress,0);
   assert.deepEqual(seenBy(sight),shut,d.spec.id+' is shut again');assert.equal(looks,none?0:2,'worked out anew only when the door starts and when it has closed');
  }
 }
});

test('whichever doors have opened and shut since the last look, exactly the rooms behind the open ones are in view',()=>{
 const row=Array.from({length:14},(_,x)=>x),doors=row.map(x=>({spec:{x:x*4,z:2,alongX:true},progress:0})),corridor=new Sightlines([{cells:row.flatMap(x=>[{x,z:0},{x,z:1}]),walls:row.map(x=>({x:x*4+2,z:4,alongX:false})),doors,enclosed:true}]);
 for(const open of [[],[3],[7],[1,2],[12],[1,3],[2,4],[0,11],[1],[0,1,2,3],[]]){doors.forEach((d,x)=>d.progress=open.includes(x)?.5:0);corridor.look(21,-1);const seen=seenBy(corridor);assert.deepEqual(row.filter(x=>seen.has(place(0,x,1))),open);}
});

test('the answer is worked out again for a step, a stair or a door, and never for a visitor who stands still',()=>{
 const {doors,sight}=stageOf('shrine'),door=doors.states[0],still=(x:number,z:number,storey:number)=>{const before=seenBy(sight);for(let i=0;i<3;i++)assert.equal(sight.look(x,z,storey),false);assert.deepEqual(seenBy(sight),before);};
 for(const [x,z,storey] of [[.3,13,0],[.3,13.001,0],[.301,13.001,0],[.301,13.001,1],[.301,13.001,2],[.301,13.001,0]]){assert.equal(sight.look(x,z,storey),true,[x,z,storey].join());still(x,z,storey);}
 for(const [progress,anew] of [[.01,true],[.5,false],[1,false],[.2,false],[0,true]] as const){door.progress=progress;assert.equal(sight.look(.301,13.001),anew,'door at '+progress);still(.301,13.001,0);}
});

test('no staircase makes anything appear or vanish where the storey changes, and both storeys are in view from it',()=>{
 for(const stage of ['shrine','outer','circus'] as const){
  const {sight}=stageOf(stage);
  for(const [flights,below] of [[STAIRS,0],[HIGH_STAIRS,1]] as const)for(const s of flights)for(const x of [s.minX+.5,s.maxX-1.3])for(let z=s.minZ+.35;z<s.maxZ+1;z+=1.1){
   sight.look(x,z,below);const from=seenBy(sight);sight.look(x,z,below+1);assert.deepEqual(seenBy(sight),from,`${stage} ${x},${z}`);
   for(const storey of [below,below+1])assert.ok(from.has(place(storey,Math.round(x/4),Math.round(z/4))));
  }
 }
});

test('roofs and towers rise above the walls only while a piece of open sky is in view',()=>{
 const row=Array.from({length:6},(_,x)=>({x,z:0})),gate:SightDoor={spec:{x:10,z:0,alongX:false},progress:0},walls=row.flatMap(c=>[-2,2].map(z=>({x:c.x*4,z,alongX:true}))),ends=[-2,22].map(x=>({x,z:0,alongX:false}));
 const court=new Sightlines([{cells:row,walls:[...walls,...ends],doors:[gate],enclosed:false},{cells:row,walls:[],enclosed:true}],[],(c,storey)=>storey===0&&c.x>3);
 const sky=(x:number,storey=0)=>{court.look(x,.5,storey);return court.openAir;};
 assert.equal(sky(3),false);assert.equal(sky(13),true);gate.progress=.1;assert.equal(sky(3),true);assert.equal(sky(3,1),false,'a storey with its own roof');gate.progress=0;assert.equal(sky(3),false);
 // Where the outer wall is missing, the visitor looks out of the world.
 const ruin=new Sightlines([{cells:row,walls,enclosed:false}]);ruin.look(3,.5);assert.equal(ruin.openAir,true);
});

test('fields, lanes and the whole circus lie under open sky, but nothing below the second storey and nothing in a covered stage',()=>{
 for(const stage of ['shrine','abyss','outer','orchestra','circus','error','ultrareal'] as const){
  const {layout,sight}=stageOf(stage);
  for(const c of layout.cells){
   // A bridge or a covered way through a garden knows for itself whether it has a roof.
   assert.equal(sight.isOpenAir((c.z-sight.minZ)*sight.columns+c.x-sight.minX),stage==='circus'||!['abyss','orchestra','ultrareal'].includes(stage)&&(c.sky===true||openSky(stage,c)),`${stage} ${c.kind} ${c.x},${c.z}`);
  }
 }
});

test('beyond the edge of the map nothing is hidden, and a step back inside hides it again; a mountain side has no map at all',()=>{
 const {layout,sight}=stageOf('shrine'),far=layout.cells.filter(c=>Math.hypot(c.x*4,c.z*4-13)>FOG+15),hidden=()=>far.filter(c=>!sight.sees(c.x*4,c.z*4)).length;
 sight.look(.3,13);assert.equal(sight.lost,false);assert.equal(hidden(),far.length);assert.ok(sight.sees(1e4,0),'whatever stands beyond the edge is shown');
 for(const [x,z] of [[1e4,0],[0,-1e4],[-1e4,1e4]]){assert.equal(sight.look(x,z),true);assert.equal(sight.lost,true);assert.equal(hidden(),0);}
 sight.look(.3,13);assert.equal(sight.lost,false);assert.equal(hidden(),far.length);
 assert.equal(stageOf('mountain').sight,null);
});
test('upstairs in the stair hall its own high walls stay in view',()=>{
 for(const stage of GRIDS){
  const {layout,sight}=stageOf(stage);
  for(const c of layout.cells)if(c.h>5.8&&c.x>=12&&c.x<=23&&c.z>=0&&c.z<=8){sight.look(c.x*4+.5,c.z*4+.5,1);assert.ok(sight.sees(c.x*4,c.z*4,0),`${stage}: the ${c.h} m walls around ${c.x},${c.z} belong to the ground floor`);}
 }
});
