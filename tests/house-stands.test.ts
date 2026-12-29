import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildCell} from '../app/house/cells.ts';
import {buildRoom} from '../app/house/rooms.ts';
import type {Kit} from '../app/build-kit.ts';
import {createSectorLayout} from '../app/sector-layout.ts';

test('every arch of the concert hall stands on two walls',()=>{
 for(const seed of [17,4]){
  const layout=createSectorLayout(seed,'orchestra'),none=()=>{},floating:string[]=[];let arches=0;
  // A wall is as long as a cell; an arch stands on the border of two.
  const carried=(x:number,z:number)=>layout.walls.some(w=>Math.abs(w.alongX?w.z-z:w.x-x)<.3&&Math.abs(w.alongX?w.x-x:w.z-z)<2.05);
  const add=(g:THREE.BufferGeometry)=>{
   g.computeBoundingBox();const {min,max}=g.boundingBox!,wide=max.x-min.x>3,x=(min.x+max.x)/2,z=(min.z+max.z)/2;g.dispose();if(!wide&&max.z-min.z<=3)return;
   arches++;if(![-2,2].every(foot=>carried(x+(wide?foot:0),z+(wide?0:foot))))floating.push(x.toFixed(1)+','+z.toFixed(1));
  };
  const kit={stage:'orchestra',seed,layout,gothic:true,add,box:none,cylinder:none,rock:none,fixture:none,circusFixture:none,lantern:none,level:none,stand:none,site:{civic:[]}} as unknown as Kit;
  for(const c of layout.cells)buildCell(kit,c);
  assert.deepEqual(floating,[],'seed '+seed);assert.ok(arches>=20,`seed ${seed} has only ${arches}`);
 }
});
test('the boards of a shelf lie on posts that reach the floor',()=>{
 type Box=[number,number,number,number,number,number,string];const boxes:Box[]=[],none=()=>{},kit={seed:17,obstacles:[],add:none,box:(...b:Box)=>{boxes.push(b);},cylinder:none,jar:none,block:none,lantern:none} as unknown as Kit;
 buildRoom(kit,{id:'expansion-08',x1:0,x2:2,z1:0,z2:2,h:4,style:'store',name:''} as never,false,{scanned:[],beds:[]});
 const boards=boxes.filter(([,y,,w,h,d,m])=>m==='wood'&&w===1.7&&h===.1&&d===1&&y<2);assert.equal(boards.length,3);
 for(const [x,y,z,w,,d] of boards)assert.equal(boxes.filter(([a,b,c,,h])=>b-h/2<.01&&b+h/2>y&&Math.abs(a-x)<w/2&&Math.abs(c-z)<d/2).length,4,'the board at '+y);
});
