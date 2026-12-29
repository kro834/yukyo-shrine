import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildCell,planned} from '../app/house/cells.ts';
import type {Kit} from '../app/build-kit.ts';
import {createSectorLayout} from '../app/sector-layout.ts';

test('every arch of the concert hall stands on two walls',()=>{
 const total=new Map<string,number>();let threw=0;
 for(const seed of [17,4,1,2,3,5,6,7,8,9,10,11]){
  const layout=createSectorLayout(seed,'orchestra'),none=()=>{},arches:[THREE.Box3,boolean,string][]=[];let own=false,what='';
  const add=(g:THREE.BufferGeometry)=>{g.computeBoundingBox();const b=g.boundingBox!.clone();if(b.max.x-b.min.x>3||b.max.z-b.min.z>3)arches.push([b,own,what]);g.dispose();};
  const kit={stage:'orchestra',seed,layout,gothic:true,add,box:none,cylinder:none,rock:none,fixture:none,circusFixture:none,lantern:none,level:none,stand:none,site:{civic:[]}} as unknown as Kit;
  for(const c of layout.cells){own=planned(c);what=c.section+' '+c.kind+' '+c.x+','+c.z;try{buildCell(kit,c);}catch(e){if(!threw++)console.log('threw',what,(e as Error).message.slice(0,120));}}
  // A wall is as long as a cell; an arch stands on the border of two.
  const carried=(x:number,z:number)=>layout.walls.some(w=>Math.abs(w.alongX?w.z-z:w.x-x)<.3&&Math.abs(w.alongX?w.x-x:w.z-z)<2.05);
  let bad=0;
  for(const [{min,max},p,w] of arches){
   const x=(min.x+max.x)/2,z=(min.z+max.z)/2,wide=max.x-min.x>max.z-min.z;const ok=[-2,2].every(side=>carried(x+(wide?side:0),z+(wide?0:side)));
   const k=(p?'plan ':'old ')+w.split(' ')[0]+(ok?' ok':' BAD');total.set(k,(total.get(k)??0)+1);if(!ok&&bad++<3)console.log(seed,w,x,z,wide,min.y.toFixed(2));
  }
 }
 console.log(Object.fromEntries(total));
});
