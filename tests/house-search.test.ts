import test from 'node:test';
import assert from 'node:assert/strict';
import {createMountainPlan} from '../app/mountain-plan.ts';
import {createCircusPlan} from '../app/circus-plan.ts';
import {createSketch} from '../app/map-sketch.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {lanternBlocker,lanternSites} from '../app/crossing-lanterns.ts';
import {key,stairSide} from '../app/corridor-plans.ts';
import {districts} from '../app/districts.ts';
import {buildHotelRoom} from '../app/hotel-scenery.ts';
import {gatedCells,shutSteps} from '../app/movers.ts';
import type {Obstacle,Position} from '../app/movement.ts';
import {SPAWN} from '../app/shrine-layout.ts';
import {pointHits,segmentHits} from '../app/spatial.ts';
import type {StageId} from '../app/stage-profile.ts';
import {evening,furnished,netOf,steps} from './corridor-bench.ts';
// What a visitor would curse: a bead he sees and cannot take, a pocket he slides into and never leaves, a mask in the first corner.
// The graph alone cannot answer that, so a body of 42 cm is poured through the house on a raster of 12.5 cm: walls, doors, structures and
// lanterns are in it, the furniture of the rooms is not.
const R=.42,G=8,N=3008,O=N/2,cellOf=(p:Position)=>Math.round(p.x/4)+','+Math.round(p.z/4),at=(k:string)=>{const [x,z]=k.split(',').map(Number);return {x:x*4,z:z*4};},pixel=(x:number,z:number)=>Math.round(x*G+O)*N+Math.round(z*G+O);
/** 0 free, 1 taken, 2 a body gets there. */
function pour(boxes:readonly Obstacle[],from:Position){
 const field=new Uint8Array(N*N),line=new Int32Array(N*N),span=(a:number,b:number)=>[Math.max(0,Math.ceil((a-R)*G+O+1e-6)),Math.min(N-1,Math.floor((b+R)*G+O-1e-6))];
 for(const o of boxes){const [x1,x2]=span(o.minX,o.maxX),[z1,z2]=span(o.minZ,o.maxZ);if(z2>=z1)for(let x=x1;x<=x2;x++)field.fill(1,x*N+z1,x*N+z2+1);}
 const start=pixel(from.x,from.z);assert.equal(field[start],0,'the night begins in a wall');let n=1;line[0]=start;field[start]=2;
 for(let i=0;i<n;i++)for(const d of [N,-N,1,-1]){const j=line[i]+d;if(j>=0&&j<field.length&&field[j]===0){field[j]=2;line[n++]=j;}}
 return {field,reached:line.subarray(0,n),near:(p:Position,r:number)=>{const a=Math.round(p.x*G+O),b=Math.round(p.z*G+O),m=Math.ceil(r*G);for(let x=-m;x<=m;x++)for(let z=-m;z<=m;z++)if(x*x+z*z<=m*m&&field[(a+x)*N+b+z]===2)return true;return false;}};
}
function raise(stage:StageId,seed:number){
 const e=furnished(evening(stage,seed)),{layout,enemies,obstacles}=e,circus=stage==='mountain'?createMountainPlan(layout):stage==='circus'?createCircusPlan(seed,layout):undefined;
 const indoors=(x:number,z:number)=>layout.structures.at(Math.round(x/4),Math.round(z/4))>=0||layout.rooms.some(r=>x>=r.x1*4-2&&x<=r.x2*4+2&&z>=r.z1*4-2&&z<=r.z2*4+2);
 const track=circus?.track.map(p=>({minX:p.x-.75,maxX:p.x+.75,minZ:p.z-.75,maxZ:p.z+.75}))??[],lanterns=lanternSites(districts(layout.sectors),layout.sectors,enemies.nodes,enemies.graph,indoors,[...obstacles,...track],new Set(layout.plan.lanterns.map(([x,z])=>key(x,z))));
 return {...e,circus,lanterns,id:stage+'/'+seed,gated:gatedCells(layout.movers,layout.plan),body:pour([...obstacles,...lanterns.map(lanternBlocker)],SPAWN)};
}
// Not the first numbers that come to hand: in each of these a red bead once lay behind a gate, and together they have the turning drum, the low house, the circus, the mountain railway and the wide doors of the hotel.
const HOUSES=([['outer',1],['circus',4],['mountain',8],['ultrareal',7]] as const).map(([stage,seed])=>raise(stage,seed));

test('nothing one looks for lies behind a gate that a bell shuts, and nobody lives there',()=>{
 for(const h of HOUSES){assert.ok(h.gated.size>0);
  for(const [what,list] of [['bead',h.beads],['mirror',h.mirrorPickups],['note',h.notes],['tool',h.itemPickups]] as const)for(const t of list)if(!t.floor&&h.gated.has(cellOf(t.position)))assert.fail(`${h.id}: ${what} ${'id' in t?t.id:''} on ${cellOf(t.position)}`);
  for(const e of h.enemies.actors)if(e.homeFloor<1&&h.gated.has(cellOf(e.home)))assert.fail(`${h.id}: ${e.kind} lives on ${cellOf(e.home)}`);
  assert.ok(!h.gated.has(cellOf(h.goal.altar)));for(const s of h.lanterns)assert.ok(!h.gated.has(s.cell),h.id+' lantern '+s.cell);
 }
});
test('nothing lies in water or in a low passage of a structure, and nobody lives there',()=>{
 // In 外縁/3 a mask and in サーカス/5 a mirror would, if the places where masks go were not told of the kept cells.
 for(const h of [...HOUSES,...([['outer',3],['circus',5]] as const).map(([stage,seed])=>({...furnished(evening(stage,seed)),id:stage+'/'+seed}))]){
  const {structures}=h.layout,x=(p:Position)=>Math.round(p.x/4),z=(p:Position)=>Math.round(p.z/4),kept=(p:Position)=>structures.reserved(x(p),z(p));assert.ok(h.layout.walked.some(c=>structures.reserved(c.x,c.z)),h.id);
  /** A blue bead keeps its room when a structure moves in: it may share a cell with a low place, never the spot. */
  const wet=(p:Position)=>{const own=structures.placed[structures.at(x(p),z(p))];if(!own)return false;const q=own.local(p.x,p.z);return own.plan.zones.some(o=>['low','wade','reserved'].includes(o.kind)&&o.rects.some(([a,b,c,d])=>q.x>a-.2&&q.x<c+.2&&q.z>b-.2&&q.z<d+.2));};
  for(const b of h.beads)if(!b.floor&&(b.color==='blue'?wet(b.position):kept(b.position)))assert.fail(`${h.id}: ${b.id} on ${cellOf(b.position)}`);
  for(const t of [...h.mirrorPickups,...h.notes,...h.itemPickups])if(!t.floor&&kept(t.position))assert.fail(`${h.id}: a find on ${cellOf(t.position)}`);
  for(const e of h.enemies.actors)if(e.homeFloor<1&&kept(e.home))assert.fail(`${h.id}: ${e.kind} lives on ${cellOf(e.home)}`);
 }
});
test('a body gets into every cell of the house and out of it nowhere',()=>{
 for(const {id,layout,body} of HOUSES){
  for(const c of layout.walked)if(!stairSide(c.x,c.z)&&!body.near({x:c.x*4,z:c.z*4},1.9))assert.fail(`${id}: nobody gets into ${key(c.x,c.z)}`);
  for(const i of body.reached){const x=((i/N|0)-O)/G/4,z=(i%N-O)/G/4,a=Math.round(x),b=Math.round(z);if(Math.abs(x-a)<.49&&Math.abs(z-b)<.49&&!layout.grid.has(key(a,b)))assert.fail(`${id}: a body leaves the house at ${key(a,b)}`);}
 }
});
test('whatever lies, burns or is worked on the ground floor is within reach of a hand',()=>{
 for(const {id,body,beads,mirrorPickups,notes,itemPickups,goal,lanterns,layout,circus} of HOUSES){
  for(const t of [...beads,...mirrorPickups,...notes,...itemPickups])if(!t.floor&&!body.near(t.position,.7))assert.fail(`${id}: ${cellOf(t.position)}`);
  assert.equal(beads.filter(b=>b.color==='red').length,6);assert.ok(mirrorPickups.some(m=>!m.floor));assert.ok(body.near(goal.altar,2.4),id+' altar');assert.equal(lanterns.length,25);for(const s of lanterns)assert.ok(body.near(s.corner,1.4),id+' lantern '+s.cell);
  for(const s of circus?.stations??[])assert.ok(body.near(s.exit,.6),id+' station');
  for(const p of layout.structures.placed){for(const z of p.plan.zones)if(z.kind==='lookout')for(const [a,b,c,d] of z.rects)assert.ok(body.near(p.point((a+c)/2,(b+d)/2),1.5),id+' lookout of '+p.kind);if(p.plan.drop)assert.ok(body.near(p.point(...p.plan.drop.to),.3),id+' drop of '+p.kind);}
 }
});
test('with the gates of either colour shut there is a way to everything and back to the start',()=>{
 for(const {id,layout,enemies,gated} of HOUSES)for(const open of ['white','black'] as const){
  const shut=shutSteps(layout.movers,open);assert.ok(shut.size>0);
  for(const back of [false,true]){const net=netOf([...enemies.graph].map(([k,to]):[string,string[]]=>[k,to.filter(n=>!shut.has(back?n+'>'+k:k+'>'+n))])),far=steps(net,[cellOf({x:0,z:12})]);net.names.forEach((k,i)=>{if(far[i]<0&&(back||!gated.has(k)))assert.fail(`${id}, ${open} open: no way ${back?'back from':'to'} ${k}`);});}
 }
});
test('no position of a structure cuts anything off, only the middle of a turning drum is shut in',()=>{
 let asked=0;
 for(const {id,layout,enemies} of HOUSES)for(const p of layout.structures.placed)p.plan.gates.forEach((gate,i)=>{
  if(!gate.length)return;asked++;const boxes=gate.map(o=>p.box(o)),far=(q:Position)=>Math.abs(q.x-p.centre.x)>40||Math.abs(q.z-p.centre.z)>40;
  const net=netOf([...enemies.graph].map(([k,to]):[string,string[]]=>{const a=at(k);return [k,far(a)?to:to.filter(n=>{const b=at(n);return !segmentHits(boxes,a.x,a.z,b.x,b.z);})];})),d=steps(net,[cellOf({x:0,z:12})]),lost=net.names.filter((_,j)=>d[j]<0);
  if(lost.length>(p.kind==='rinzo'?1:0))assert.fail(`${id}: ${p.kind} at ${p.x},${p.z}, position ${i}: ${lost.slice(0,4)}`);
 });
 assert.ok(asked>=3);
});
test('a body goes wherever a mask goes, in a way of 1.2 m at least, and through every doorway',()=>{
 for(const {id,layout,enemies,body} of HOUSES){
  /** The widest free run across a line, in metres of body: along it from −n to n, and `deep` pixels before and behind. */
  const widest=(x:number,z:number,ax:boolean,n:number,deep:number)=>{let best=0,run=0;for(let t=-n;t<=n;t++){let ok=true;for(let s=-deep;s<=deep&&ok;s++)ok=body.field[pixel(x+(ax?t:s)/G,z+(ax?s:t)/G)]===2;run=ok?run+1:0;best=Math.max(best,run);}return best?(best-1)/G+2*R:0;};
  for(const [k,to] of enemies.graph){const p=at(k);for(const n of to){const q=at(n);if(q.x<p.x||q.z<p.z)continue;const w=widest((p.x+q.x)/2,(p.z+q.z)/2,p.x===q.x,16,0);if(w<1.2)assert.fail(`${id}: ${k} to ${n} is ${w} m wide`);}}
  for(const d of layout.doors)if(widest(d.x,d.z,d.alongX,12,8)<.96)assert.fail(`${id}: something stands in the doorway ${d.x},${d.z}`);
 }
});
test('wherever a body fits the eye keeps out of the walls',()=>{
 // The picture begins 14 cm before the eye: whatever is nearer than that is looked through.
 const EYE=.16,HALF=.18;for(const {id,layout,body} of HOUSES){let asked=0;
  for(const w of [...layout.walls,...layout.backs])if(!w.open&&w.h>1.6){const u=(w.alongX?2:HALF)+EYE,v=(w.alongX?HALF:2)+EYE;
   for(let x=Math.ceil((w.x-u)*G);x<=(w.x+u)*G;x++)for(let z=Math.ceil((w.z-v)*G);z<=(w.z+v)*G;z++){asked++;if(body.field[(x+O)*N+z+O]===2)assert.fail(`${id}: an eye in the wall at ${x/G},${z/G}`);}}
  assert.ok(asked>1e5,id+': no wall was asked');}
});
test('nobody starts inside something, shut in, or beside the visitor',()=>{
 for(const {id,enemies,enemyWalls,body} of HOUSES)for(const e of enemies.actors){if(e.homeFloor>=1)continue;const k=cellOf(e.home),who=`${id}: ${e.kind} at ${k}`;
  assert.ok(enemies.nodes.has(k),who);assert.ok(!pointHits(enemyWalls,e.home.x,e.home.z,R),who+' stands in something');assert.ok(body.near(e.home,.3),who+' is shut in');assert.ok(Math.hypot(e.home.x-SPAWN.x,e.home.z-SPAWN.z)>=18,who+' beside the start');}
});
test('no bed and no table of the hotel stands right behind a door',()=>{
 const {id,layout}=HOUSES.find(h=>h.stage==='ultrareal')!;let asked=0;
 for(const room of layout.rooms){
  const things:Obstacle[]=[];buildHotelRoom(room,g=>g.dispose(),()=>{},(x,z,w,d)=>things.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2}),[],false);
  // From the threshold a body walks a metre and a half straight on; the frame lets it aside no sooner.
  for(const d of layout.doors)if(d.rooms?.includes(room.id)){asked++;const [x,z]=d.alongX?[0,Math.sign((room.z1+room.z2)*2-d.z)]:[Math.sign((room.x1+room.x2)*2-d.x),0];for(let t=0;t<=1.5;t+=.1)if(pointHits(things,d.x+x*t,d.z+z*t,R))assert.fail(`${id}: ${room.themeId} behind ${d.id}`);}
 }
 assert.ok(asked>170);
});
test('a court that a building has swallowed whole keeps nobody from entering the house',()=>{
 // 深淵/3: every cell of a well lies under a structure, and the map asked for the middle of nothing.
 const layout=createSectorLayout(3,'abyss');assert.ok(layout.plan.gardens.some(g=>!g.cells.length&&g.motif==='well'),'the example has moved');assert.ok(createSketch(layout).marks.length);
});
