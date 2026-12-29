import test from 'node:test';
import assert from 'node:assert/strict';
import {Night,raise,type World} from '../scripts/night-log.ts';
import type {Character} from '../scripts/night-visitor.ts';
import {Enemies} from '../app/shrine-gameplay.ts';
const SECONDS=150;
const play=(world:World,who:Character,seconds=SECONDS)=>{world.begin('normal');const n=new Night(world,who),marks:number[]=[];while(n.t<seconds&&!n.step())if(Math.round(n.t*20)%200===0)marks.push(n.hash);return {marks,row:n.row(false)};};
/** Everything but the time it took to compute. */
const told=({ms,...row}:ReturnType<Night['row']>)=>row;
const first=raise('shrine',4);
test('the same seed has the same night, in a new house and in one that has been played in before',()=>{
 const a=play(first,'typical');assert.ok(a.marks.length>10&&new Set(a.marks).size===a.marks.length);
 // Somebody else leaves doors open, lanterns lit and masks awake.
 play(first,'runner',90);const again=play(first,'typical');assert.deepEqual(again.marks,a.marks);assert.deepEqual(told(again.row),told(a.row));
 const fresh=play(raise('shrine',4),'typical');assert.deepEqual(fresh.marks,a.marks);assert.deepEqual(told(fresh.row),told(a.row));
});
test('no visitor stands for fifteen seconds, and all of them get about',()=>{
 for(const [world,who] of [[first,'careful'],[raise('outer',2),'typical']] as const){
  const {row}=play(world,who,240);assert.deepEqual(row.stops,[],who);assert.ok(row.metres>240,who+' walked '+row.metres+' m');assert.ok(row.rooms+row.lanterns>0,who+' found nothing');
 }
});
test('a mask whose round leads into the shut gate has been there once it stands before it, and goes on',()=>{
 const cells=[];for(let x=-6;x<=6;x++)for(let z=-6;z<=6;z++)cells.push({x,z,kind:'hall' as const});
 const gate=[{minX:-1.8,maxX:1.8,minZ:-.2,maxZ:.2}],es=new Enemies(cells as never,[]),e=es.actors.find(a=>a.homeFloor===0&&!a.leash)!;es.actors=[e];es.addPatrolTargets([]);
 const stop={id:'gate',point:{x:0,z:0},floor:0,visits:0,lastVisited:0};es.patrolTargets.push(stop);e.position={x:0,z:-12};e.dormant=false;e.patrol=stop;e.destinationFloor=0;
 for(let t=0;t<12&&!stop.visits;t+=.05)es.update(.05,{x:-1000,z:-1000},gate);
 assert.equal(stop.visits,1);assert.notEqual(e.patrol,stop);
});
test('a mask that opens a door towards itself is not held behind the leaf',()=>{
 const {w,camera,place:{enemies,doors}}=raise('ultrareal',5);w.setMode('normal');camera.position.set(0,1.68,14);
 const e=enemies.actors.find(a=>a.homeFloor===0&&!a.leash)!;enemies.actors=[e];let tried=0;
 for(const {spec} of doors.states.filter(d=>d.spec.opening&&!d.spec.floor&&Math.hypot(d.spec.x-camera.position.x,d.spec.z-camera.position.z)>70)){
  if(tried===8)break;const n=spec.alongX?{x:0,z:1}:{x:1,z:0},beside={x:spec.x+n.x*.98-n.z*.41,z:spec.z+n.z*.98+n.x*.41},behind={x:spec.x-n.x*2,z:spec.z-n.z*2};
  if(enemies.nodesNear(behind,0,.1).length===0)continue;tried++;
  Object.assign(e,{position:{...beside},floor:0,dormant:false,facing:Math.atan2(-n.x,-n.z),stand:null,investigate:null,route:[],planIn:0,pin:null,order:null,destinationFloor:0,patrol:{id:'there',point:behind,floor:0,visits:0,lastVisited:0}});e.brain.mode='patrol';e.brain.reacquireDelay=60;
  const goal=e.patrol!;for(let t=0;t<12&&!goal.visits;t+=.05)w.step(.05);
  assert.equal(goal.visits,1,`${spec.id}: stands at ${e.position.x.toFixed(2)}, ${e.position.z.toFixed(2)}, the door at ${spec.x}, ${spec.z}`);
 }
 assert.equal(tried,8);
});
test('a mask that is called over a rail to where no way leads does not dance on the spot until it forgets',()=>{
 const cells=[{x:20,z:20,kind:'hall' as const},{x:20,z:21,kind:'hall' as const}];for(let x=-6;x<=6;x++)for(let z=-6;z<=6;z++)cells.push({x,z,kind:'hall' as const});
 const rail=[{minX:70,maxX:90,minZ:85.4,maxZ:85.6}],es=new Enemies(cells as never,rail),company=es.actors.filter(a=>a.homeFloor===0&&!a.leash);es.addPatrolTargets([]);let longest=0;
 for(const e of company)for(let k=0;k<4;k++){
  es.actors=[e];
  Object.assign(e,{position:{x:80,z:80+k*.7},floor:0,dormant:false,investigate:{x:80,z:94},destinationFloor:0,searchTime:60,searchBranches:0,planIn:0,route:[],waypoint:null,pin:null,stand:null});
  let from={...e.position},since=0;for(let t=0;t<14&&e.investigate;t+=.05){es.update(.05,{x:-1000,z:-1000},rail);since+=.05;if(Math.hypot(e.position.x-from.x,e.position.z-from.z)>.8){from={...e.position};since=0;}longest=Math.max(longest,since);}
 }
 assert.ok(longest<4,`on one spot for ${longest.toFixed(1)} s`);
});
