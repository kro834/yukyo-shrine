import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildChest,buildCrates,buildShroud,secondPiece,shroudGeometry,type Stored} from '../app/house/stores.ts';
import type {Kit} from '../app/build-kit.ts';

const PLACES:Stored[]=[[1.6,.8,1.9],[.9,1.8,2.1],[1.4,1.1,.7],[2.2,.7,1.2],[.75,.75,1.5]].map(([w,d,h],i)=>({x:3+i,z:-7-i*2,w,d,h,seed:41+i*17}));
/** Collects what a piece of furniture consists of. */
const bench=(mobile=false)=>{const parts:THREE.BufferGeometry[]=[],add=(g:THREE.BufferGeometry)=>{parts.push(g);};
 return {parts,kit:{mobile,add,box:(x:number,y:number,z:number,w:number,h:number,d:number)=>add(new THREE.BoxGeometry(w,h,d).translate(x,y,z))} as unknown as Kit};};
const extent=(parts:readonly THREE.BufferGeometry[])=>{const box=new THREE.Box3();for(const g of parts){g.computeBoundingBox();box.union(g.boundingBox!);}return box;};

void test('whatever is put away stays in the box that stops a body and a look',()=>{
 for(const build of [buildShroud,buildCrates,buildChest])for(const p of PLACES)for(const seed of [p.seed,p.seed+1,p.seed+2]){
  const {parts,kit}=bench();build(kit,{...p,seed});const b=extent(parts),slack=.012;
  assert.ok(b.min.x>=p.x-p.w/2-slack&&b.max.x<=p.x+p.w/2+slack&&b.min.z>=p.z-p.d/2-slack&&b.max.z<=p.z+p.d/2+slack,build.name+' leaves its place');
  assert.ok(b.min.y>=-.001&&b.min.y<.02&&b.max.y<=p.h+.02,build.name+' stands from '+b.min.y+' to '+b.max.y+' of '+p.h);
  // It must also hide what the box claims to hide.
  assert.ok(b.max.y>p.h*(build===buildCrates?.5:.88)&&b.max.x-b.min.x>p.w*.8&&b.max.z-b.min.z>p.d*.8,build.name+' is too small for its place');
 }
});
void test('a sheet is one closed cloth down to the floor, on a phone too, and its outer face looks outwards',()=>{
 for(const p of PLACES)for(const around of [36,60]){
  const g=shroudGeometry(p,around),q=g.getAttribute('position'),index=g.getIndex()!,edges=new Map<string,number>(),first=new Map<string,number>(),same:number[]=[];
  // Points on top of each other are one point: the crown of the cloth is a fan.
  for(let i=0;i<q.count;i++){assert.ok(Number.isFinite(q.getX(i)+q.getY(i)+q.getZ(i)));const key=[q.getX(i),q.getY(i),q.getZ(i)].map(v=>v.toFixed(5)).join();if(!first.has(key))first.set(key,i);same.push(first.get(key)!);}
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),heart=new THREE.Vector3(0,p.h*.3,0);let out=0,all=0;
  for(let i=0;i<index.count;i+=3){
   const t=[index.getX(i),index.getX(i+1),index.getX(i+2)];a.fromBufferAttribute(q,t[0]);b.fromBufferAttribute(q,t[1]);c.fromBufferAttribute(q,t[2]);
   n.copy(b).sub(a).cross(c.clone().sub(a));const area=n.length();if(area<1e-9)continue;
   all+=area;if(n.dot(a.clone().add(b).add(c).divideScalar(3).sub(heart))>0)out+=area;
   for(let k=0;k<3;k++){const e=[same[t[k]],same[t[(k+1)%3]]].sort((x,y)=>x-y).join();edges.set(e,(edges.get(e)??0)+1);}
  }
  assert.ok(out/all>.93,'faces outwards '+(out/all).toFixed(3));
  // Only the hem is an open edge, and it rests on the floor all round.
  const vertices=new Set<number>();for(const [e,count] of edges)if(count===1)for(const v of e.split(','))vertices.add(Number(v));
  assert.equal(vertices.size,around);for(const v of vertices)assert.ok(q.getY(v)<.06,'hem at '+q.getY(v));
 }
});
void test('the same night finds the same sheets, and two of them are not the same',()=>{
 const shape=(seed:number)=>Array.from(shroudGeometry({w:1.4,d:1,h:1.7,seed}).getAttribute('position').array);
 assert.deepEqual(shape(5),shape(5));const all=[1,2,3,4,5,6,7,8].map(shape);for(let i=0;i<all.length;i++)for(let k=i+1;k<all.length;k++)assert.notDeepEqual(all[i],all[k]);
});
void test('a pair of equal pieces survives in one room of four',()=>{
 const kept=Array.from({length:40},(_,i)=>secondPiece(i));assert.equal(kept.filter(k=>k===null).length,10);assert.equal(kept.filter(k=>k===buildShroud).length,20);assert.equal(kept.filter(k=>k===buildCrates).length,10);
});
