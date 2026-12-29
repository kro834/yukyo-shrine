import test from 'node:test';
import assert from 'node:assert/strict';
import {BLIND,GATE,LEAF,LeafPair,MoverRuntime,type Body,type NightState} from '../app/mover-motion.ts';
import {movePlayer,SPRINT_SPEED,type Obstacle} from '../app/movement.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {combineObstacles} from '../app/spatial.ts';
/** The movers by themselves, with the visitor's own steps and without rules, masks or picture: what they owe to a body in every step. */
const SEED=1,R=LEAF.radius,{movers,plan,obstacles}=createSectorLayout(SEED,'shrine'),hall=plan.buildings[7],lane=hall.cx*4,middle=hall.cz*4,PAIRS=movers.pairs.map((_,i)=>i),/** Metres round a hunted visitor in which nothing moves, how open a gate is that ways count on, seconds of the first evening without any movement: the promises themselves, not the constants of the module. */CALM=10,COUNTS=.9,EVENING=180;
const night=(o:Partial<NightState>={}):NightState=>({live:999,firstNight:false,tolls:0,phase:0,warning:false,origin:null,chased:false,finale:false,...o}),/** He stands where every run begins, at no leaf. */HIM:Body={x:0,z:14,vx:0,vz:0,visitor:true};
/** A visitor fits through what is left of the opening. */
const free=(p:number)=>LEAF.travel*p*2>=2*R+.1,inside=(b:Body,o:Obstacle)=>b.x>o.minX-R+1e-9&&b.x<o.maxX+R-1e-9&&b.z>o.minZ-R+1e-9&&b.z<o.maxZ+R-1e-9;
const open=(run:MoverRuntime,pair:number,colour:'white'|'black')=>run.gates.every(g=>g.gate.pair!==pair||g.gate.colour!==colour||free(g.pair.p));

test('through the hall of moons nobody loses a step: walking, in haste or running, both ways, on fast and slow machines',()=>{
 const walls=obstacles.filter(o=>o.maxX>lane-3&&o.minX<lane+3&&o.maxZ>middle-40&&o.minZ<middle+40),only={...movers,gates:[],blinds:[],pairs:[]};assert.equal(movers.moons.length,12);
 for(const steps of [144,60,30,20])for(const dir of [-1,1])for(const speed of [1.7,3.4,SPRINT_SPEED]){
  const run=new MoverRuntime(only),b:Body={x:lane,z:middle-dir*24,vx:0,vz:dir*speed,visitor:true},dt=1/steps,solid=combineObstacles(walls,run.walls);let t=0;
  while((middle+dir*24-b.z)*dir>0&&t<40){const n=movePlayer(b,0,dir,0,true,dt*speed/SPRINT_SPEED,solid);b.x=n.x;b.z=n.z;t+=dt;run.step(dt,dt,[b],night());}
  assert.ok(t-48/speed<=dt*2+.001,`${speed} m/s, ${steps} steps a second, ${dir<0?'north':'south'}: ${(t-48/speed).toFixed(2)} s lost`);
 }
});
test('one pair and up to four bodies that do what they like: none in a leaf, none held fast, none kept waiting',()=>{
 const random=seededRandom(99);let crossed=0,waited=0;
 for(let run=0;run<24;run++){
  const along=run%2===0,pair=new LeafPair({x:0,z:0,alongX:along}),room:Obstacle[]=[-1,1].flatMap(s=>along?[{minX:s*1.68-.32,maxX:s*1.68+.32,minZ:-6,maxZ:6},{minX:-2,maxX:2,minZ:s*6.15-.15,maxZ:s*6.15+.15}]:[{minX:-6,maxX:6,minZ:s*1.68-.32,maxZ:s*1.68+.32},{minX:s*6.15-.15,maxX:s*6.15+.15,minZ:-2,maxZ:2}]);
  const bodies:Body[]=Array.from({length:1+Math.floor(random()*4)},(_,i)=>{const t=(random()-.5)*1.4,u=(random()<.5?-1:1)*(1+random()*4);return {x:along?t:u,z:along?u:t,vx:0,vz:0,visitor:!i};}),aims=bodies.map(()=>({x:0,z:0,left:0,speed:3.4,held:0}));
  for(let f=0;f<60*12;f++){
   const dt=random()<.02?.05:1/60,solid=[...room,...pair.boxes()];
   bodies.forEach((b,i)=>{
    const w=aims[i];w.left-=dt;if(w.left<=0){const a=random()*Math.PI*2,go=random()<.6,s=(random()-.5)*.4,g=random()<.5?-1:1;w.x=go?(along?s:g):Math.cos(a);w.z=go?(along?g:s):Math.sin(a);w.left=.2+random()*1.8;w.speed=[1.7,3.4,8.1,9.2][Math.floor(random()*4)];}
    assert.ok(!solid.some(o=>inside(b,o)),`run ${run}, step ${f}: a body in a leaf`);
    const n=movePlayer(b,w.x,w.z,0,true,dt*w.speed/SPRINT_SPEED,solid),l=Math.max(1,Math.hypot(w.x,w.z)),u=along?b.z:b.x,to=along?n.z:n.x,across=along?b.x:b.z,push=along?w.z:w.x;if(Math.sign(u)!==Math.sign(to))crossed++;
    w.held=Math.abs(push)>.9&&Math.abs(u)<.62&&-Math.sign(u)*push>0&&Math.abs(across)<.8&&Math.abs(to-u)<1e-6?w.held+dt:0;waited=Math.max(waited,w.held);b.vx=w.x/l*w.speed;b.vz=w.z/l*w.speed;b.x=n.x;b.z=n.z;
   });
   pair.step(dt,bodies,{may:()=>true,ahead:run%3===0});const now=[...room,...pair.boxes()];
   for(const b of bodies)assert.ok([[1,0],[-1,0],[0,1],[0,-1]].some(([x,z])=>{const n=movePlayer(b,x,z,0,true,.01,now);return n.x!==b.x||n.z!==b.z;}),`run ${run}, step ${f}: held fast`);
  }
 }
 // A mask that is stunned between the leaves pushes nothing any more: only the leaves themselves can spare it. When it is gone they shut.
 const pair=new LeafPair({x:0,z:0,alongX:true}),b:Body={x:.3,z:1.4,vx:0,vz:-3.4,visitor:false};let stunned=0;
 for(let t=0;t<9;t+=1/60){
  if(b.z>.1||stunned>3){if(!pair.boxes().some(o=>inside({...b,z:b.z-3.4/60},o)))b.z-=3.4/60;b.still=false;}else{b.still=true;stunned+=1/60;}
  pair.step(1/60,[b],{may:()=>true,ahead:false});assert.ok(!pair.boxes().some(o=>inside(b,o)),`${t.toFixed(2)} s: a leaf shuts on somebody who is stunned`);
 }
 assert.ok(stunned>3&&b.z<-5);assert.equal(pair.p,0);
 assert.ok(crossed>80,'they do pass: '+crossed);assert.ok(waited<=.75,`pushed for ${waited.toFixed(2)} s`);
});
test('all night long one bridge of every pair can be entered from both banks, and the masks count on no gate that is not open',()=>{
 const BELL=50;assert.ok(PAIRS.length>=3);
 for(const firstNight of [false,true]){
  const run=new MoverRuntime(movers,firstNight),random=seededRandom(SEED*7+1);let live=0,tolls=0;const seen=new Set<string>();
  for(let t=0;t<295;t+=.05){
   // Now and then time is stopped; the bell rings every 50 s and announces itself 12 s before; the end comes in the middle of a night, and takes some 15 s to reach the farthest blind.
   const dt=random()<.1?0:.05;live+=dt;if(live/BELL>=tolls+1)tolls++;const finale=t>275,since=live%BELL;
   run.step(.05,dt,[HIM],night({live,firstNight,tolls,phase:Math.min(2,tolls) as 0|1|2,origin:{x:0,z:14},warning:since>BELL-GATE.warning,finale}));seen.add(run.open);const at=`${firstNight?'first night, ':''}${t.toFixed(1)} s: `;
   for(const p of PAIRS){const white=open(run,p,'white'),black=open(run,p,'black');assert.ok(white||black,at+'both bridges of pair '+p+' are shut');assert.ok((run.open==='black'||white)&&(run.open==='white'||black),at+run.open+' counts as open and is not, pair '+p);}
   assert.ok(run.gates.every(g=>run.open!=='both'&&g.gate.colour!==run.open||g.pair.p>=COUNTS),at+run.open+' counts as open before its leaves have parted');
   if(!finale&&since>8&&since<BELL-GATE.warning)assert.equal(run.open,(firstNight?Math.max(0,tolls-3):tolls)%2?'black':'white',at+'the colour follows the bell');
   if(firstNight&&live<EVENING)assert.ok(run.moons.every(m=>m.pair.p===1),at+'a moon door moves on the first evening');
  }
  assert.deepEqual([...seen].sort(),['black','both','white']);
  assert.ok([...run.moons,...run.gates].every(q=>q.pair.p===1)&&run.blinds.every(b=>b.roll===1),'the end leaves something shut');assert.equal(run.veils().length,0);
 }
});
test('beside a chased visitor nothing moves; when he is free the change is made up for',()=>{
 // Before two gates of every pair, one of each colour, and under the blinds that this bell would roll up.
 const places=[...movers.gates.filter((g,i,all)=>all.findIndex(o=>o.passage===g.passage)===i).map(g=>({at:g.id,x:g.x+g.out[0]*4,z:g.z+g.out[1]*4})),...movers.blinds.filter(b=>b.lot===0).map(b=>({at:'the blind of building '+b.building,x:b.x,z:b.z}))];let slats=0;
 for(const place of places){
  const run=new MoverRuntime(movers),b:Body={x:place.x,z:place.z,vx:0,vz:0,visitor:true},near=run.gates.filter(q=>Math.hypot(q.gate.x-b.x,q.gate.z-b.z)<CALM),was=near.map(q=>q.pair.p),above=run.blinds.filter(q=>q.blind.lot===0&&Math.hypot(q.blind.x-b.x,q.blind.z-b.z)<CALM);slats+=above.length;assert.ok(near.length+above.length);
  // The first slats would roll some five seconds after the bell: he is hunted for longer than that.
  for(let t=0;t<30;t+=.05){
   run.step(.05,.05,[b],night({live:300+t,tolls:t<1?0:1,origin:{x:b.x,z:b.z},chased:t<9}));
   if(t<9){assert.deepEqual(near.map(q=>q.pair.p),was,`${place.at} at ${t.toFixed(1)} s`);assert.ok(above.every(q=>q.roll===0),`a blind rolls up over the chase, ${place.at} at ${t.toFixed(1)} s`);}
   for(const p of PAIRS)assert.ok(open(run,p,'white')||open(run,p,'black'),'both shut beside a chase, pair '+p);
  }
  assert.equal(run.open,'black',place.at);for(const q of run.gates)assert.equal(q.pair.p,q.gate.colour==='black'?1:0,place.at+' leaves '+q.gate.id);assert.ok(above.every(q=>q.roll===1),place.at);
 }
 assert.ok(slats>1);
});
test('the bell warns before anything moves: the leaves only lean, and nobody is shut out by that',()=>{
 const run=new MoverRuntime(movers);for(let t=0;t<GATE.warning;t+=.05)run.step(.05,.05,[HIM],night({warning:true}));
 for(const {gate,pair} of run.gates)if(gate.colour==='white'){assert.ok(pair.p<1&&pair.p>=COUNTS,gate.id+' leans to '+pair.p);assert.ok(free(pair.p));}else assert.equal(pair.p,0);
 // The bell was a dream after all, or the gallery: they lean back.
 for(let t=0;t<4;t+=.05)run.step(.05,.05,[HIM],night());assert.ok(run.gates.every(q=>q.pair.p===(q.gate.colour==='white'?1:0)));
});
test('after the last hour the moons one has passed stay parted until one has left the lane, before it they shut behind him',()=>{
 for(const phase of [1,2] as const){
  const run=new MoverRuntime(movers),b:Body={x:lane,z:middle+24,vx:0,vz:-3.4,visitor:true};for(;b.z>middle;b.z-=3.4*.05)run.step(.05,.05,[b],night({phase,tolls:phase}));
  // Two pairs beside him are his own doing in any hour.
  const passed=()=>run.moons.filter(m=>m.door.z>middle+6);assert.ok(passed().length>=4);for(const m of passed())assert.equal(m.pair.p,phase===2?1:0,`hour ${phase}, moon ${m.door.index}`);
  b.vz=0;b.x=HIM.x;b.z=HIM.z;for(let t=0;t<9;t+=.05)run.step(.05,.05,[b],night({phase,tolls:phase}));assert.ok(run.moons.every(m=>m.pair.p===0),'a moon door forgets to shut');
 }
});
test('on the first evening the moons begin to shut only when nobody is near them',()=>{
 const run=new MoverRuntime(movers,true),b:Body={x:lane,z:middle+22+19,vx:0,vz:0,visitor:true},wait=(from:number)=>{for(let t=0;t<9;t+=.05)run.step(.05,.05,[b],night({live:from+t,firstNight:true}));};
 wait(EVENING+20);assert.ok(run.moons.every(m=>m.pair.p===1),'they shut before his eyes');b.z+=3;wait(EVENING+40);assert.ok(run.moons.every(m=>m.pair.p===0));
});
test('blinds hide a face and never the feet, and roll up in lots, one bell after another',()=>{
 const run=new MoverRuntime(movers);assert.ok(run.blinds.length>=6);assert.equal(run.veils().length,run.blinds.length);
 for(const v of run.veils()){assert.equal(v.minY,BLIND.minY);assert.ok(BLIND.minY>=1&&BLIND.minY<=1.1);}
 const up=()=>run.blinds.filter(b=>b.roll===1).map(b=>b.blind.lot),ring=(tolls:number)=>{for(let t=0;t<30;t+=.05)run.step(.05,.05,[HIM],night({tolls,origin:{x:0,z:0}}));};
 ring(1);assert.ok(up().length&&up().every(l=>l===0));ring(2);assert.equal(up().length,run.blinds.filter(b=>b.blind.lot<2).length);ring(3);assert.equal(up().length,run.blinds.filter(b=>b.blind.lot<2).length,'the last lot waits for the end');
 for(let t=0;t<30;t+=.05)run.step(.05,.05,[HIM],night({tolls:3,finale:true}));assert.equal(up().length,run.blinds.length);
});
test('a new run begins with the first evening: the same doors, everything as it was, and no bell of the last night left over',()=>{
 const look=(run:MoverRuntime)=>JSON.stringify([run.open,run.ended,run.moons.map(m=>m.pair.p),run.gates.map(g=>g.pair.p),run.blinds.map(b=>b.roll),run.walls,run.veils()]);
 const play=(run:MoverRuntime,first:boolean,finale:number)=>{for(let t=0;t<70;t+=.1)run.step(.1,.1,[HIM],night({live:150+t,firstNight:first,tolls:Math.floor(t/20),finale:t>finale}));return look(run);};
 for(const first of [false,true]){
  const run=new MoverRuntime(movers,first),fresh=look(run),{walls}=run,leaves=run.moons.map(m=>m.pair);assert.ok(play(run,first,60)!==fresh);run.reset(first);
  assert.ok(look(run)===fresh,'something stands otherwise');assert.ok(run.walls===walls&&run.moons.every((m,i)=>m.pair===leaves[i]),'sight, lamps and the list of walls hold on to them');
  assert.ok(play(run,first,Infinity)===play(new MoverRuntime(movers,first),first,Infinity),'the second night goes another way');
 }
});
