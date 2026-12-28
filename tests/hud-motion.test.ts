import test from 'node:test';
import assert from 'node:assert/strict';
import {createMotionBus,slot,stepAngle,stepLevel,wrapAngle,HALF_DEGREE} from '../app/hud-motion.ts';

/** Counts what a browser would have to recalculate. */
const element=()=>{let writes=0;const style=new Proxy({} as Record<string,string>,{set(o,k,v){writes++;o[k as string]=v;return true;}}),node={get nodeValue(){return this.text;},set nodeValue(v:string){writes++;this.text=v;},text:''};return {el:{style,firstChild:node} as unknown as HTMLElement,style,node,writes:()=>writes};};
test('a slot writes a string once and stays quiet until it changes',()=>{
 for(const property of ['transform','opacity'] as const){const e=element(),put=slot(e.el,property);for(let i=0;i<500;i++)put('a');assert.equal(e.writes(),1);put('b');put('a');assert.equal(e.writes(),3);assert.equal(e.style[property],'a');}
 const e=element(),put=slot(e.el,'text');put('12');put('12');put('11');assert.equal(e.writes(),2);assert.equal(e.node.text,'11');
 const empty=element();slot(empty.el,'opacity')('');assert.equal(empty.writes(),1,'the first value always lands, an empty one too');
});
test('the bus hands out one frame for ever, greets late writers and forgets those who left',()=>{
 const bus=createMotionBus(),{frame}=bus,seen:number[]=[];frame.yaw=1;
 const off=bus.on(f=>{assert.equal(f,frame);seen.push(f.yaw);});assert.deepEqual(seen,[1],'told at once, not a frame later');
 frame.yaw=2;bus.emit();off();frame.yaw=3;bus.emit();assert.deepEqual(seen,[1,2]);
 for(const mark of ['torii','bundle','stairs','station','toll'] as const)assert.ok(Number.isNaN(frame[mark]),mark+' starts hidden');
 assert.equal(frame.blotCount,0);
});
test('angles and levels move in steps nobody can see',()=>{
 assert.equal(stepAngle(HALF_DEGREE*2.4),HALF_DEGREE*2);assert.ok(Number.isNaN(stepAngle(NaN)),'a hidden mark stays hidden');
 const seen=new Set<number>();for(let i=0;i<=1000;i++)seen.add(stepLevel(i/1000));assert.equal(seen.size,49);
 assert.equal(stepLevel(-1),0);assert.equal(stepLevel(NaN),0);assert.equal(stepLevel(7),1);
 for(const a of [0,3,-3,4,-4,10,-10])assert.ok(Math.abs(Math.sin(wrapAngle(a))-Math.sin(a))<1e-9&&Math.abs(wrapAngle(a))<=Math.PI);
});
