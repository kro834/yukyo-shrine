import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {cast,Figure,type Being} from '../app/figures/figure.ts';
import {bodyOf} from '../app/figures/company.ts';
import {freshManner} from '../app/enemy-manner.ts';
import {FINALE_BALANCE} from '../app/enemy-traits.ts';

function make(kind:'hatred'|'wrath',hotel=false){
 const design=bodyOf(hotel)(kind),shape=cast(kind+(hotel?'Hotel':''),design),figure=new Figure(kind,design,shape),v=new THREE.Vector3();
 const e={id:12,kind,position:{x:0,z:0},facing:0,floor:0,brain:{mode:'chase',lastSeen:{x:0,z:9},lostFor:0},alert:1,traitTime:0,searchTime:0,investigate:null,suspect:null,manner:freshManner()} as unknown as Being;let t=1000;
 /** Goes on for some seconds at a speed; the prey stays nine metres ahead. */
 const run=(seconds:number,speed:number)=>{for(let i=0;i<Math.round(seconds*60);i++){t+=1000/60;e.traitTime+=1/60;e.position.z+=speed/60;if(e.brain.lastSeen)e.brain.lastSeen={x:0,z:e.position.z+9};figure.animate(e,t);}};
 return {figure,e,run,at:(name:string)=>figure.rig.at(name,v).clone(),later:(ms:number)=>figure.animate(e,t+=ms),triangles:shape.geometry.index!.count/3};
}
const pose=(f:Figure)=>f.mesh.skeleton.bones.flatMap(b=>[...b.position.toArray(),...b.quaternion.toArray(),...b.scale.toArray()]);

test('憎悪 rears its many faces towards its prey while it hunts',()=>{
 const item=make('hatred'),faces=['f1','f2','f3','f4','f5','f6','f7'];item.e.brain.mode='patrol';item.e.alert=0;item.run(2,3);const calm=faces.map(item.at);
 item.e.brain.mode='chase';item.run(3,11);const hunt=faces.map(item.at);assert.ok(Math.max(...hunt.map((p,i)=>p.distanceTo(calm[i])))>.05,'the column changes when it hunts');
 const apart=Math.max(...hunt.flatMap((a,i)=>hunt.slice(i+1).map(b=>a.distanceTo(b))));assert.ok(apart>.3,'the faces are spread over the whole body');item.figure.dispose();
});
test('憤怒 has visibly distinct windup, rush and recovery poses',()=>{
 const item=make('wrath'),b=FINALE_BALANCE.wrath;item.run(b.windupSeconds-.05,b.windupSpeed);const windup={head:item.at('head'),hand:item.at('handR')};
 item.run(b.rushSeconds*.6,b.rushSpeed);const rush={head:item.at('head'),hand:item.at('handR')};item.run(b.rushSeconds*.4+.05+b.recoverySeconds*.7,b.recoverySpeed);const recover={head:item.at('head'),hand:item.at('handR')};
 assert.ok(rush.head.distanceTo(windup.head)>.15&&rush.head.z>windup.head.z+.05,'out of its crouch the head comes up and towards the visitor');assert.ok(rush.hand.z>windup.hand.z+.15,'and the arm with it');
 assert.ok(recover.head.y>rush.head.y+.2,'it rises again');assert.ok(recover.hand.y<rush.hand.y-.4,'with its arm hanging');item.figure.dispose();
});
test('struck, all four pursuers of the finale hold perfectly still, carry no lamp and keep to their budget',()=>{
 for(const kind of ['hatred','wrath'] as const)for(const hotel of [false,true]){
  const item=make(kind,hotel),{figure,e}=item;item.run(1.1,6);e.brain.mode='stunned';e.brain.lastSeen=null;item.run(1,0);const before=pose(figure);item.later(16);item.later(9000);assert.deepEqual(pose(figure),before,kind+' stays motionless during the stun');
  assert.equal(figure.root.getObjectsByProperty('isLight',true).length,0);assert.ok(item.triangles<=22000,`${kind}: ${item.triangles} triangles`);figure.dispose();
 }
});
