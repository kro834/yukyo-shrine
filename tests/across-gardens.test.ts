import test from 'node:test';
import assert from 'node:assert/strict';
import {DataUtils,PerspectiveCamera} from 'three';
import {upperDoors,stairRails,STAIRS} from '../app/annex.ts';
import {DIR,type GardenEdge} from '../app/corridor-plans.ts';
import {flashHits,lightBlocked} from '../app/flash-visibility.ts';
import {LampField} from '../app/lamp-field.ts';
import {RAIL} from '../app/layout-envelope.ts';
import {movePlayer,RADIUS,type Obstacle,type Position} from '../app/movement.ts';
import {railNear} from '../app/open-air.ts';
import {CROUCH_TARGET,STAND_EYE,STAND_TARGET} from '../app/posture.ts';
import {createMoment,type Place} from '../app/run-state.ts';
import {createTools,liftedWalls} from '../app/run-tools.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {Doors,Enemies,EnemyBrain,type HearOptions} from '../app/shrine-gameplay.ts';
import {rayHits} from '../app/spatial.ts';
import type {StageId} from '../app/stage-profile.ts';
import {createLampSight,createSight} from '../app/world-sight.ts';

const key=(x:number,z:number)=>x+','+z,seeded=(seed:number)=>()=>((seed=Math.imul(seed^seed>>>15,2246822507)+0x9e3779b9|0)>>>0)/2**32;
/** The house with its real walls and its real masks. */
function house(stage:StageId,seed=17){
 const layout=createSectorLayout(seed,stage),doors=new Doors([...layout.doors,...upperDoors]),walls:Obstacle[]=[...layout.obstacles,...doors.frames,...doors.blockers(),...stairRails],enemies=new Enemies(layout.walked,[...walls,...STAIRS]);
 enemies.hill=layout.hill;const mask=enemies.actors.find(e=>e.homeFloor===0)!;enemies.actors=[mask];mask.kind='danger';
 /** Whether a mask that looks his way sees the visitor, by its own rules. */
 const sees=(from:Position,to:Position,crouching=false)=>{
  Object.assign(mask,{position:{...from},floor:0,facing:Math.atan2(to.x-from.x,to.z-from.z),brain:new EnemyBrain(),dormant:false,investigate:null,wakeTurn:0,alert:0,route:[],waypoint:null,leash:null});
  enemies.playerCrouching=crouching;enemies.update(.001,to,walls);return mask.brain.mode==='chase';
 };
 return {layout,walls,enemies,sees};
}
const beside=(e:GardenEdge,off:number):Position=>({x:e.x*4+DIR[e.dir][0]*(2-off),z:e.z*4+DIR[e.dir][1]*(2-off)});
const shrine=house('shrine'),{layout,walls}=shrine,{plan}=layout;
/** Two open rails that face each other over one garden, `cells` of it between them. */
function* facing(bay:GardenEdge['bay']='rail'){
 const garden=new Map(plan.gardens.flatMap(g=>g.cells.map(([x,z])=>[key(x,z),g.id] as const))),at=new Map(plan.edges.map(e=>[e.x+','+e.z+','+e.dir,e]));
 for(const e of plan.edges){if(e.bay!==bay||e.dir%2||plan.grid.get(key(e.x,e.z))?.section==='structure')continue;const [dx,dz]=DIR[e.dir];let n=1;while(garden.get(key(e.x+dx*n,e.z+dz*n))===e.garden)n++;
  const over=at.get(e.x+dx*n+','+(e.z+dz*n)+','+(e.dir^1));if(over?.bay==='rail'&&n>1&&n<6)yield {near:e,over,cells:n-1};}
}

test('a mask on the other side of a garden sees whoever stands at the rail, and nobody who crouches behind it',()=>{
 let stood=0,hidden=0,hills=0;
 for(const {near,over,cells} of facing()){
  const me=beside(near,.6),it=beside(over,2);if(cells>3)continue;
  if(layout.hill?.(it.x,it.z,2.05,me.x,me.z,STAND_TARGET)){hills++;assert.equal(shrine.sees(it,me),false,'the hill hides him');continue;}
  if(rayHits(walls,it.x,2.05,it.z,me.x,STAND_TARGET,me.z))continue;
  assert.equal(shrine.sees(it,me),true,`${me.x},${me.z} from ${it.x},${it.z}`);stood++;
  assert.equal(shrine.sees(it,me,true),false,'crouching');hidden++;
 }
 assert.ok(stood>20&&hidden>20,`${stood} ${hidden} ${hills}`);
});

test('how near a mask must come to look over the rail depends on how close to it one crouches',()=>{
 const reach=(off:number)=>{const rail:Obstacle={minX:-2,maxX:2,minZ:-RAIL.half,maxZ:RAIL.half,maxY:RAIL.height};let far=0;for(let d=.8;d<30;d+=.05)if(!rayHits([rail],0,2.05,-d+off,0,CROUCH_TARGET,off))far=d;return far;};
 // The ray grazes the edge of the rail that is nearer to the visitor. The rules aim at the chest, .95 m; at the height of the
 // eyes, 1.02 m, these would be 5.4, 10.6 and 17 m.
 const graze=(off:number)=>(off-RAIL.half)*(2.05-CROUCH_TARGET)/(RAIL.height-CROUCH_TARGET);
 for(const [off,metres] of [[.6,3.1],[1,6],[1.5,9.7]]){assert.ok(Math.abs(graze(off)-metres)<.05,`${graze(off)}`);assert.ok(Math.abs(reach(off)-graze(off))<.06,`${off}: ${reach(off)}`);}
});

test('lattices and the far walls of a garden stop eyes, torch and flash; an open rail stops none of them',()=>{
 let lattices=0,backs=0,rails=0;
 for(const {near,over} of facing('lattice')){const a=beside(near,1),b=beside(over,1);assert.equal(shrine.sees(b,a),false);assert.equal(lightBlocked({...a,y:STAND_EYE},{...b,y:1.5},walls),true);lattices++;}
 for(const w of layout.backs){if(w.open)continue;const inside={x:w.x+w.insideX*1.5,z:w.z+w.insideZ*1.5},behind={x:w.x-w.insideX*1.5,z:w.z-w.insideZ*1.5};assert.equal(rayHits(walls,inside.x,STAND_EYE,inside.z,behind.x,1.5,behind.z),true);backs++;}
 for(const {near,over,cells} of facing()){
  if(cells>1)continue;const me=beside(near,.6),it=beside(over,.6),yaw=Math.atan2(me.x-it.x,me.z-it.z),lift=(x:number,z:number)=>layout.ground(x,z,0),covered=rayHits(walls,me.x,STAND_EYE,me.z,it.x,1.5,it.z)||!!layout.hill?.(me.x,me.z,STAND_EYE,it.x,it.z,1.5);
  const rise=lift(it.x,it.z)-lift(me.x,me.z);if(Math.abs(rise)>1||covered)continue;
  assert.equal(flashHits({...me,y:STAND_EYE},it,0,0,yaw,0,walls,undefined,lift,layout.hill),true,`${me.x},${me.z}`);rails++;
 }
 assert.ok(lattices>3&&backs>100&&rails>3,`${lattices} ${backs} ${rails}`);
});

test('a lamp in a gallery lights the garden before it and the boards across, at their own heights, and nothing behind a far wall or a lattice',()=>{
 const lampSight=()=>createLampSight('shrine',layout,layout.doors.map(spec=>({spec,progress:0}))),over=[...facing()].filter(o=>o.cells===1&&!plan.grid.get(key(o.near.x,o.near.z))?.sky),pick=over.filter((_,i)=>i%Math.ceil(over.length/12)===0);assert.ok(pick.length>5);let sunk=0;
 for(const {near,over:far} of pick){
  const [dx,dz]=DIR[near.dir],at=beside(near,.8),field=new LampField(lampSight(),[{x:at.x,y:2.7,z:at.z,floor:0,color:[1,1,1],power:7}],[],4,0,undefined,layout.ground),mid={x:near.x*4+dx*4,z:near.z*4+dz*4},level=(p:Position)=>field.levelAt(p.x,p.z,0);
  assert.ok(level(mid)>.01,`the garden at ${mid.x},${mid.z}`);assert.ok(level(beside(far,1))>.001,'the boards across');
  // The map gives the height of the lamp over the ground it shines on: more over a sunken garden than over its own gallery.
  const p=(Math.floor(mid.z-field.minZ)*field.width+Math.floor(mid.x-field.minX))*4,h=DataUtils.fromHalfFloat(field.light[p+2])/DataUtils.fromHalfFloat(field.light[p+3]),drop=layout.ground(at.x,at.z)-layout.ground(mid.x,mid.z);if(drop>.4)sunk++;
  assert.ok(Math.abs(h-2.7-drop)<.15,`${h} m over the ground, ${drop} m below the gallery`);
 }
 assert.ok(sunk>1,`${sunk} sunken gardens`);let walls=0,lattices=0;
 const garden=new Set(plan.gardens.flatMap(g=>g.cells.map(([x,z])=>key(x,z)))),dark=(from:Position,to:Position)=>new LampField(lampSight(),[{x:from.x,y:2.7,z:from.z,floor:0,color:[1,1,1],power:7}],[],4,0,undefined,layout.ground).levelAt(to.x,to.z,0);
 for(const w of layout.backs.filter((_,i)=>i%Math.ceil(layout.backs.length/8)===0)){const from={x:w.x+w.insideX*1.2,z:w.z+w.insideZ*1.2},to={x:w.x-w.insideX*1.2,z:w.z-w.insideZ*1.2};if(!garden.has(key(Math.round(from.x/4),Math.round(from.z/4))))continue;assert.ok(dark(from,{x:w.x+w.insideX*.6,z:w.z+w.insideZ*.6})>.1,'the wall itself is lit');assert.equal(dark(from,to),0,'behind it is not');walls++;}
 for(const e of plan.edges.filter(e=>e.bay==='lattice').filter((_,i)=>i%9===0).slice(0,8)){const [dx,dz]=DIR[e.dir];assert.ok(dark(beside(e,1.2),{x:e.x*4+dx*2.6,z:e.z*4+dz*2.6})<dark(beside(e,1.2),beside(e,.6))*.25,`${e.x},${e.z}`);lattices++;}
 assert.ok(walls>4&&lattices>4);
});

test('nobody is caught across a rail, and nobody walks in a garden',()=>{
 const wet=new Set(plan.gardens.flatMap(g=>g.cells.map(([x,z])=>key(x,z)))),built=new Set(layout.walked.filter(c=>c.section==='structure').map(c=>key(c.x,c.z)));
 for(const k of shrine.enemies.graph.keys())assert.ok(!wet.has(k)||built.has(k)||plan.grid.get(k)?.sky,k);
 // Both lean on it as hard as they can: a capture needs .8 m.
 for(const {near} of facing()){const [dx,dz]=DIR[near.dir],line=dx?near.x*4+dx*2:near.z*4+dz*2,at=beside(near,1.2);let pressed=at;for(let i=0;i<40;i++)pressed=movePlayer(pressed,dx,dz,0,false,.05,walls);const gap=Math.abs((dx?pressed.x:pressed.z)-line);assert.ok(gap>=RAIL.half+RADIUS-1e-6);assert.ok(gap*2>=1.19);}
});

/** Hands over the real house, with nothing in them but bells. */
function hands(){
 const camera=new PerspectiveCamera();camera.rotation.order='YXZ';const now=createMoment(),heard:{at:Position;floor:number}[]=[];now.walls=walls;now.awake=true;
 const enemies={difficulty:{search:1},hear(at:Position,floor:number,_:HearOptions){heard.push({at:{...at},floor});return 1;}};
 const tools=createTools({camera,enemies,layout,goal:{completed:false},mirrors:{step(){},reset(){}},cues:{push(){}},signals:{}} as unknown as Place,now,{storey:0} as never,{} as never,()=>'blue');return {camera,now,tools,heard};
}
test('a bell flies over the rail, lies on the ground of the garden, and calls to the rail from which one sees it',()=>{
 const {camera,now,tools,heard}=hands(),grounds=new Map(plan.gardens.flatMap(g=>g.cells.map(([x,z])=>[key(x,z),g.id] as const)));let fallen=0,high=0,deep=0;
 for(const {near,cells} of facing()){
  if(cells<2)continue;const [dx,dz]=DIR[near.dir],me=beside(near,.7),up=layout.ground(me.x,me.z,0);tools.reset();now.awake=true;camera.position.set(me.x,STAND_EYE,me.z);camera.rotation.set(-.1,Math.atan2(-dx,-dz),0);
  assert.equal(tools.use('bell'),'thrown');const [bell]=tools.bells.items,last=bell.path.points.at(-1)!,cell=key(Math.round(last.x/4),Math.round(last.z/4)),id=grounds.get(cell);
  heard.length=0;for(let t=0;t<3;t+=.05)tools.step(.05);
  assert.equal(heard.length,1);if(id===undefined||layout.structures.at(Math.round(last.x/4),Math.round(last.z/4))>=0)continue;
  fallen++;if(up>.4)high++;if(up<-.4)deep++;
  assert.ok(Math.abs(last.y-layout.relief.gardens[id].ground)<.02,`it lies at ${last.y}, the garden at ${layout.relief.gardens[id].ground}`);
  const rail=railNear(plan,last.x,last.z)!;assert.deepEqual(heard[0].at,{x:rail[0]*4,z:rail[1]*4});assert.ok(shrine.enemies.graph.has(key(rail[0],rail[1])),'one can get there');
 }
 assert.ok(fallen>10&&high>2&&deep>2,`${fallen} of them, ${high} from above, ${deep} from below`);
});

test('a throw meets walls and rails where the picture shows them',()=>{
 const rail:Obstacle={minX:-2,maxX:2,minZ:-.18,maxZ:.18,maxY:1.1},beam:Obstacle={minX:-1,maxX:1,minZ:3,maxZ:3.2,minY:2,maxY:2.4},wall:Obstacle={minX:4,maxX:4.2,minZ:-2,maxZ:2};
 const [a,b,c]=liftedWalls([rail,beam,wall],{x:0,z:0},(_x,z)=>z<0?-3.45:-3);assert.ok(Math.abs(a.maxY!+1.9)<1e-9);assert.deepEqual([b.minY,b.maxY!.toFixed(1)],[-1,'-0.6']);assert.equal(c,wall);assert.equal(rail.maxY,1.1,'the house itself stays as it is');
});

test('no ray that passes over rails and through open gates reaches a cell that is not drawn',()=>{
 for(const [stage,seed] of [['shrine',17],['abyss',17],['outer',17],['error',2]] as const){
  const l=stage==='shrine'?layout:createSectorLayout(seed,stage),doors=[...l.doors,...upperDoors].map(spec=>({spec,progress:0})),sight=createSight(stage,l,doors)!,random=seeded(seed+stage.length),tops=new Map<string,number>(),roofed=stage==='abyss',gardens=new Map(l.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>[key(x,z),g] as const)));
  const top=(x:number,z:number,y:number)=>tops.set(key(x,z),Math.max(tops.get(key(x,z))??-Infinity,y)),open=(c:{kind:string;sky?:boolean})=>c.sky===true||!roofed&&(c.kind==='field'||c.kind==='yokocho');
  for(const w of l.walls)top(w.x,w.z,l.ground(w.x+w.insideX*1.9,w.z+w.insideZ*1.9)+w.h);
  // The far walls carry a roof, half a metre of it at the least.
  for(const w of l.backs)if(!w.open)top(w.x,w.z,(w.garden!<0?0:l.relief.gardens[w.garden!].eaves)+3.5);for(const w of l.structures.walls)top(w.x,w.z,99);
  const shut=new Map(doors.filter(d=>!('floor' in d.spec&&d.spec.floor)).map(d=>[key(d.spec.x,d.spec.z),d])),places=l.walked.filter(c=>c.section!=='room'&&c.section!=='structure');let entered=0,behind=0;
  for(let n=0;n<16;n++){
   const c=places[Math.floor(random()*places.length)],x=c.x*4+random()*3-1.5,z=c.z*4+random()*3-1.5,eye=l.ground(x,z)+STAND_EYE;for(const d of doors)d.progress=random()<.4?.5:0;sight.look(x,z,0,72);
   for(let k=0;k<900;k++){
    const a=random()*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a),slope=(random()-.6)*.4;let i=Math.round(x/4),j=Math.round(z/4),over=false;
    for(;;){
     const tx=((i+Math.sign(dx)*.5)*4-x)/dx,tz=((j+Math.sign(dz)*.5)*4-z)/dz,t=Math.min(tx,tz),y=eye+slope*t;if(!(t<70)||Math.abs(tx-tz)<1e-6)break;
     const k=tx<tz?key(i*4+Math.sign(dx)*2,j*4):key(i*4,j*4+Math.sign(dz)*2),wall=tops.get(k);if(wall!==undefined){if(y<wall)break;over=true;}if(shut.get(k)?.progress===0)break;
     const here=l.grid.get(key(i,j));if(here&&!open(here)&&y>l.ground(i*4,j*4)+here.h||y<l.ground(x+dx*(t-.01),z+dz*(t-.01)))break;
     if(tx<tz)i+=Math.sign(dx);else j+=Math.sign(dz);
     const cell=l.grid.get(key(i,j)),garden=gardens.get(key(i,j)),ground=l.ground(i*4,j*4);if(!cell&&!garden||y>ground+7||cell&&!open(cell)&&y>ground+cell.h+.3)break;
     // Higher than the walls of a lane only what is tall is to be seen, and that is drawn wherever the sky is.
     if(y>ground+4.15)continue;entered++;if(over)behind++;assert.ok(sight.sees(i*4,j*4),`${stage}: ${i},${j} from ${x.toFixed(1)},${z.toFixed(1)}`);
    }
   }
  }
  assert.ok(entered>5000&&behind>300,`${stage} ${entered} ${behind}`);
 }
});
