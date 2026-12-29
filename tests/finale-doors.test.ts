import test from 'node:test';
import assert from 'node:assert/strict';
import {createFinale} from '../app/run-finale.ts';
import {createMoment} from '../app/run-state.ts';
import {Doors} from '../app/shrine-gameplay.ts';
import type {DoorSpec} from '../app/shrine-layout.ts';

const room=(x1:number,z1:number)=>({id:`room-${x1}`,x1,x2:x1+2,z1,z2:z1+2});
const door=(x:number,z:number,alongX:boolean,floor=0):DoorSpec=>({x,z,alongX,floor} as DoorSpec);
/** Three rooms in a row: the altar stands in the first, the second lies between, the visitor starts in the third. */
function lastNight(at={x:84,z:4},elevation=0,draws:number[]=[]){
 const doors=new Doors([door(4,10,true),door(10,4,false),door(44,10,true),door(84,10,true),door(84,10,true,4.8),door(100,10,true)]),cues:{kind:string;house?:{what:string;distance:number}}[]=[],now=createMoment();now.elevation=elevation;
 const enemies={finalKind:null as string|null,actors:[{wakeIn:0,position:{x:0,z:0},floor:0}],omen:0,beginFinale(_p:unknown,_f:unknown,roll:()=>number,omen:number){this.omen=omen;this.finalKind=roll()<.5?'hatred':'wrath';roll();return this.finalKind;},pathsTo:()=>(p:{x:number})=>p.x},nothing=()=>{};
 const place={camera:{position:{x:at.x,y:1.68,z:at.z},rotation:{y:0}},enemies,goal:{unlocked:false,altar:{x:4,z:4},blueOffered:0,redOffered:0,goldOffered:0},mirrors:{grant:nothing},random:()=>draws.length?draws.shift()!:0,cues:{push:(c:typeof cues[number])=>cues.push(c)},search:{finale:nothing},layout:{expansionAreas:[room(0,0),room(10,0),room(20,0)]},doors};
 const parts={run:{settle:nothing},ground:{},night:{finaleBegins:nothing},tools:{bag:{grant:()=>0}},finds:{inHand:()=>({blue:6,red:0,gold:0}),finaleBegan:nothing},altar:{sync:nothing}};
 const finale=createFinale(place as unknown as Parameters<typeof createFinale>[0],now,parts as unknown as Parameters<typeof createFinale>[2]);
 return {finale,enemies,now,doors,cues,open:()=>doors.states.map(d=>d.open)};
}
test('the last pursuer rises: the altar room and the room of the visitor open, no other door does',()=>{
 const n=lastNight();n.finale.stepOmen(.05);assert.deepEqual(n.open(),[true,true,false,true,false,false]);
 // Slower than a hand, and no body in a doorway shuts them again.
 n.doors.update(.5,{x:0,z:0});assert.ok(n.doors.states[0].progress>.3&&n.doors.states[0].progress<.4);for(let i=0;i<200;i++)n.doors.update(.05,{x:84,z:10});assert.ok([0,1,3].every(i=>n.doors.states[i].progress===1));
 // One sound, of the nearest leaf, and nothing that tells of the altar far away.
 const told=n.cues.filter(c=>c.kind==='mechanism');assert.equal(told.length,1);assert.equal(told[0].house!.what,'leaf');assert.ok(told[0].house!.distance<7);
});
test('from a corridor or from upstairs only the altar room opens, and it is not heard',()=>{
 for(const n of [lastNight({x:60,z:40}),lastNight({x:84,z:4},4.8)]){n.finale.stepOmen(.05);assert.deepEqual(n.open(),[true,true,false,false,false,false]);assert.equal(n.cues.filter(c=>c.kind==='mechanism').length,0);}
});
/** Seconds until it is back, and how long it stirs then. */
function until(n:ReturnType<typeof lastNight>){let t=0;while(!n.enemies.finalKind&&t<30){n.finale.stepOmen(.05);t+=.05;}return [Math.round(t*10)/10,n.enemies.omen];}
test('caught by the last pursuer: it is back soon, and what is left of the way home never grows',()=>{
 for(const [mode,wait] of [['normal',6],['hard',5],['nightmare',5]] as const){
  const n=lastNight();n.now.mode=mode;assert.equal(until(n)[1],6);
  n.enemies.finalKind=null;const first=n.finale.captured({x:200,z:0,floor:0})!;assert.deepEqual([first.left,first.times,first.mode,first.walk({x:7,z:0})],[200,1,mode,7]);
  const back=until(n);assert.ok(Math.abs(back[0]-wait)<.11,mode+' '+back[0]);assert.equal(back[1],4,'the short omen, also before the offering');
  n.enemies.finalKind=null;assert.equal(n.finale.captured({x:320,z:0,floor:0})!.left,200,'he had run the wrong way');n.enemies.finalKind=null;assert.deepEqual([n.finale.captured({x:9,z:0,floor:4.8})!.left,n.finale.captured({x:90,z:0,floor:0})!.times],[200,4],'another storey says nothing about the way');
  n.finale.reset();n.enemies.finalKind=null;assert.deepEqual([n.finale.captured({x:300,z:0,floor:0})!.left,n.finale.captured({x:300,z:0,floor:0})!.times],[300,2],'a new night');
 }
});
test('caught by anybody else: twelve seconds, and he may wake anywhere',()=>{const n=lastNight();n.now.mode='normal';assert.equal(n.finale.captured(),null);assert.ok(Math.abs(until(n)[0]-12)<.11);});
test('whoever rose first comes back, and every rising takes two numbers from the stream',()=>{
 const draws=[.2,.5,.9,.5,.9,.5,.9,.5],n=lastNight(undefined,0,draws);until(n);
 for(const left of [4,2]){assert.equal(n.enemies.finalKind,'hatred');n.enemies.finalKind=null;n.finale.captured({x:50,z:0,floor:0});until(n);assert.equal(draws.length,left);}
 n.finale.reset();n.enemies.finalKind=null;until(n);assert.equal(n.enemies.finalKind,'wrath','a new night draws anew');
});
test('in a nightmare it stays away longer with every capture in a row, but never as long as after a capture by anybody else',()=>{
 for(const [mode,waits] of [['nightmare',[5,7,9,11,11]],['hard',[5,5,5]],['normal',[6,6,6]]] as const){
  const n=lastNight();n.now.mode=mode;until(n);
  for(const wait of waits){n.enemies.finalKind=null;n.finale.captured({x:200,z:0,floor:0});const back=until(n);assert.ok(Math.abs(back[0]-wait)<.11,mode+' '+back[0]);}
 }
});
