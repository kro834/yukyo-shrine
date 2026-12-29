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
